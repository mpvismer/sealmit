import os
import re
import logging
from fastapi import APIRouter, HTTPException
from typing import List, Dict
from app.core.models import ProjectConfig, ProjectState, ProjectSettings, RequirementGrouping
from app.core.storage import GitStorage

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter()

PROJECTS_ROOT = "c:/projects/sealmit/projects_data"
os.makedirs(PROJECTS_ROOT, exist_ok=True)

def get_storage(project_name: str) -> GitStorage:
    """Get GitStorage instance for a project."""
    project_path = os.path.join(PROJECTS_ROOT, project_name)
    return GitStorage(project_path)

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
            logger.info("Projects root directory doesn't exist yet")
            return []
        projects = [d for d in os.listdir(PROJECTS_ROOT) if os.path.isdir(os.path.join(PROJECTS_ROOT, d))]
        logger.info(f"Listed {len(projects)} projects")
        return projects
    except Exception as e:
        logger.error(f"Error listing projects: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to list projects")

@router.post("/", response_model=ProjectConfig)
def create_project(config: ProjectConfig):
    """Create a new project with Git repository."""
    try:
        # Validate project name
        if not validate_project_name(config.name):
            logger.warning(f"Invalid project name: {config.name}")
            raise HTTPException(
                status_code=400, 
                detail="Project name must be 1-100 characters and contain only letters, numbers, underscores, and hyphens"
            )
        
        project_path = os.path.join(PROJECTS_ROOT, config.name)
        if os.path.exists(project_path):
            logger.warning(f"Project already exists: {config.name}")
            raise HTTPException(status_code=400, detail=f"Project '{config.name}' already exists")
        
        logger.info(f"Creating new project: {config.name}")
        os.makedirs(project_path)
        # Create initial state
        state = ProjectState(config=config, artifacts={}, traces=[])
        
        with GitStorage(project_path) as storage:
            storage.save_draft(state)
            storage.commit("Initial project creation")
        
        logger.info(f"Successfully created project: {config.name}")
        return config
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating project {config.name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create project")

@router.get("/{name}", response_model=ProjectState)
def get_project(name: str):
    """Get complete project state including config, artifacts, and traces."""
    try:
        project_path = os.path.join(PROJECTS_ROOT, name)
        if not os.path.exists(project_path):
            logger.warning(f"Project not found: {name}")
            raise HTTPException(status_code=404, detail=f"Project '{name}' not found")
        
        logger.info(f"Loading project: {name}")
        logger.info(f"Loading project: {name}")
        with GitStorage(project_path) as storage:
            state = storage.load_project()
        logger.info(f"Successfully loaded project {name} with {len(state.artifacts)} artifacts and {len(state.traces)} traces")
        return state
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading project {name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to load project")

@router.get("/{name}/settings", response_model=ProjectSettings)
def get_project_settings(name: str):
    """Get project settings."""
    try:
        project_path = os.path.join(PROJECTS_ROOT, name)
        if not os.path.exists(project_path):
            logger.warning(f"Project not found: {name}")
            raise HTTPException(status_code=404, detail=f"Project '{name}' not found")
        
        logger.info(f"Loading settings for project: {name}")
        logger.info(f"Loading settings for project: {name}")
        with GitStorage(project_path) as storage:
            state = storage.load_project()
        return state.config.settings
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading settings for project {name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to load project settings")

@router.put("/{name}/settings", response_model=ProjectSettings)
def update_project_settings(name: str, settings: ProjectSettings):
    """Update project settings."""
    try:
        project_path = os.path.join(PROJECTS_ROOT, name)
        if not os.path.exists(project_path):
            logger.warning(f"Project not found: {name}")
            raise HTTPException(status_code=404, detail=f"Project '{name}' not found")
        
        logger.info(f"Updating settings for project: {name}")
        logger.info(f"Updating settings for project: {name}")
        with GitStorage(project_path) as storage:
            state = storage.load_project()
            
            # Update settings
            state.config.settings = settings
            
            # Save and commit
            storage.save_draft(state)
            storage.commit(f"Updated project settings")
        
        logger.info(f"Successfully updated settings for project: {name}")
        return settings
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating settings for project {name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to update project settings")

@router.put("/{name}/groupings", response_model=List[RequirementGrouping])
def update_project_groupings(name: str, groupings: List[RequirementGrouping]):
    """Update requirement groupings for a project."""
    try:
        project_path = os.path.join(PROJECTS_ROOT, name)
        if not os.path.exists(project_path):
            logger.warning(f"Project not found: {name}")
            raise HTTPException(status_code=404, detail=f"Project '{name}' not found")
        
        # Validate groupings
        if not groupings:
            raise HTTPException(status_code=400, detail="At least one requirement grouping is required")
        
        # Check for duplicate grouping names
        group_names = [g.name for g in groupings]
        if len(group_names) != len(set(group_names)):
            raise HTTPException(status_code=400, detail="Duplicate grouping names are not allowed")
        
        logger.info(f"Updating requirement groupings for project: {name}")
        with GitStorage(project_path) as storage:
            state = storage.load_project()
            
            # Update groupings
            state.config.groupings = groupings
            
            # Save and commit
            storage.save_draft(state)
            storage.commit(f"Updated requirement groupings")
        
        logger.info(f"Successfully updated {len(groupings)} requirement groupings for project: {name}")
        return groupings
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating groupings for project {name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to update requirement groupings")

@router.put("/{name}/categories", response_model=Dict[str, List[str]])
def update_project_categories(name: str, categories: Dict[str, List[str]]):
    """Update project categories."""
    try:
        project_path = os.path.join(PROJECTS_ROOT, name)
        if not os.path.exists(project_path):
            logger.warning(f"Project not found: {name}")
            raise HTTPException(status_code=404, detail=f"Project '{name}' not found")
        
        logger.info(f"Updating categories for project: {name}")
        logger.info(f"Updating categories for project: {name}")
        with GitStorage(project_path) as storage:
            state = storage.load_project()
            
            # Update categories
            state.config.categories = categories
            
            # Save and commit
            storage.save_draft(state)
            storage.commit(f"Updated project categories")
        
        logger.info(f"Successfully updated categories for project: {name}")
        return categories
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating categories for project {name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to update project categories")
