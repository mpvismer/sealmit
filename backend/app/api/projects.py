import os
import re
import logging
from fastapi import APIRouter, HTTPException, Body
from typing import List, Dict, Any
from app.core.models import ProjectConfig, ProjectState
from app.core.storage import GitStorage

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter()

PROJECTS_ROOT = "c:/projects/sealmit/projects_data"
os.makedirs(PROJECTS_ROOT, exist_ok=True)

def validate_project_name(name: str) -> bool:
    """Validate project name - alphanumeric, underscores, hyphens only."""
    if not name or len(name) < 1 or len(name) > 100:
        return False
    return bool(re.match(r'^[a-zA-Z0-9_-]+$', name))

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
def create_project(config: ProjectConfig):
    """Create a new project with Git repository."""
    try:
        if not validate_project_name(config.name):
            raise HTTPException(status_code=400, detail="Invalid project name")
        
        project_path = os.path.join(PROJECTS_ROOT, config.name)
        if os.path.exists(project_path):
            raise HTTPException(status_code=400, detail=f"Project '{config.name}' already exists")
        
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
