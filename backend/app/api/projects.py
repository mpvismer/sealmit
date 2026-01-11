import os
import re
import logging
from fastapi import APIRouter, HTTPException, Body
from typing import List, Dict, Any, Optional
from pydantic import BaseModel
from app.core.models import ProjectConfig, ProjectState
from app.core.storage import GitStorage

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter()

PROJECTS_ROOT = "c:/projects/sealmit/projects_data"
TEMPLATES_ROOT = "c:/projects/sealmit/project_templates"
os.makedirs(PROJECTS_ROOT, exist_ok=True)
os.makedirs(TEMPLATES_ROOT, exist_ok=True)

class CreateProjectRequest(BaseModel):
    name: str
    template: Optional[str] = None
    # Allow overriding specific parts if needed, but template is primary source for structure
    definitions: Optional[Dict[str, Any]] = None
    trace_types: Optional[Dict[str, Any]] = None
    project_navigation: Optional[Dict[str, Any]] = None
    settings: Optional[Dict[str, Any]] = None

    @property
    def as_project_config(self) -> ProjectConfig:
        return ProjectConfig(
            name=self.name,
            definitions=self.definitions or {},
            trace_types=self.trace_types or {},
            project_navigation=self.project_navigation or {},
            settings=self.settings or {}
        )

def validate_project_name(name: str) -> bool:
    """Validate project name - alphanumeric, underscores, hyphens only."""
    if not name or len(name) < 1 or len(name) > 100:
        return False
    return bool(re.match(r'^[a-zA-Z0-9_-]+$', name))

@router.get("/templates", response_model=List[str])
def list_templates():
    """List available project templates."""
    try:
        if not os.path.exists(TEMPLATES_ROOT):
            return []
        
        # List valid json files, stripping extension for the ID/name
        templates = []
        for f in os.listdir(TEMPLATES_ROOT):
            if f.endswith('.json'):
                templates.append(f)
        return templates
    except Exception as e:
        logger.error(f"Error listing templates: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to list templates")

@router.get("/", response_model=List[str])
def list_projects():
    """List all available projects."""
    try:
        if not os.path.exists(PROJECTS_ROOT):
            return []
        projects = [d for d in os.listdir(PROJECTS_ROOT) if os.path.isdir(os.path.join(PROJECTS_ROOT, d))]
        return projects
    except Exception as e:
        logger.error(f"Error listing projects: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to list projects")

@router.post("/", response_model=ProjectConfig)
def create_project(request: CreateProjectRequest):
    """Create a new project with Git repository, optionally from a template."""
    try:
        if not validate_project_name(request.name):
            raise HTTPException(status_code=400, detail="Invalid project name")
        
        project_path = os.path.join(PROJECTS_ROOT, request.name)
        if os.path.exists(project_path):
            raise HTTPException(status_code=400, detail=f"Project '{request.name}' already exists")
            
        # Determine base config
        if request.template:
            template_path = os.path.join(TEMPLATES_ROOT, request.template)
            if not os.path.exists(template_path):
                # Try adding .json if missing
                if os.path.exists(template_path + ".json"):
                    template_path += ".json"
                else:
                    raise HTTPException(status_code=400, detail=f"Template '{request.template}' not found")
            
            try:
                import json
                with open(template_path, 'r', encoding='utf-8') as f:
                    template_data = json.load(f)
                
                # Create config from template data
                # We trust the template structure matches ProjectConfig fields roughly
                # but we should ensure 'name' is the new project name, not the template's
                
                # Allow overrides from request if provided, otherwise use template
                definitions = request.definitions or template_data.get("definitions", {})
                trace_types = request.trace_types or template_data.get("trace_types", {})
                project_navigation = request.project_navigation or template_data.get("project_navigation", {})
                settings = request.settings or template_data.get("settings", {})
                
                config = ProjectConfig(
                    name=request.name,
                    definitions=definitions,
                    trace_types=trace_types,
                    project_navigation=project_navigation,
                    settings=settings
                )
            except Exception as e:
                logger.error(f"Error loading template {request.template}: {e}")
                raise HTTPException(status_code=500, detail=f"Failed to load template: {str(e)}")
        else:
            # No template, use provided definitions or empty
            config = request.as_project_config
        
        os.makedirs(project_path)
        state = ProjectState(config=config, artifacts={}, traces=[])
        
        with GitStorage(project_path) as storage:
            storage.save_draft(state)
            storage.commit("Initial project creation")
        
        return config
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating project: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create project")

@router.get("/{name}", response_model=ProjectState)
def get_project(name: str):
    """Get complete project state."""
    try:
        project_path = os.path.join(PROJECTS_ROOT, name)
        if not os.path.exists(project_path):
            raise HTTPException(status_code=404, detail=f"Project '{name}' not found")
        
        with GitStorage(project_path) as storage:
            state = storage.load_project()
        return state
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading project {name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to load project")

@router.put("/{name}/config", response_model=ProjectConfig)
def update_project_config(name: str, config: ProjectConfig):
    """Update entire project configuration."""
    try:
        project_path = os.path.join(PROJECTS_ROOT, name)
        if not os.path.exists(project_path):
            raise HTTPException(status_code=404, detail=f"Project '{name}' not found")
        
        if config.name != name:
             raise HTTPException(status_code=400, detail="Cannot rename project via config update")

        with GitStorage(project_path) as storage:
            state = storage.load_project()
            state.config = config
            storage.save_draft(state)
            storage.commit("Updated project configuration")
        return config
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating config for {name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to update configuration")
