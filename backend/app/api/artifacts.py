import os
import logging
from fastapi import APIRouter, HTTPException, Body
from typing import List, Union
from app.core.models import ProjectState, BaseArtifact, Requirement, RiskHazard, RiskCause, RiskHarm, RiskMatrixArtifact, VerificationActivity, VerificationResult, Trace, ArtifactType
from app.core.storage import GitStorage

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter()

PROJECTS_ROOT = "c:/projects/sealmit/projects_data"

def get_storage(project_name: str) -> GitStorage:
    """Get GitStorage instance for a project with error handling."""
    try:
        project_path = os.path.join(PROJECTS_ROOT, project_name)
        if not os.path.exists(project_path):
            logger.warning(f"Project not found: {project_name}")
            raise HTTPException(status_code=404, detail=f"Project '{project_name}' not found")
        return GitStorage(project_path)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error accessing project {project_name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error accessing project")

def validate_requirement(requirement: Requirement, state: ProjectState) -> None:
    """Validate requirement based on project settings.
    
    Raises HTTPException if validation fails.
    """
    settings = state.config.settings
    
    # Consolidate parent_id and parent_ids
    parent_ids = requirement.parent_ids.copy() if requirement.parent_ids else []
    if requirement.parent_id and requirement.parent_id not in parent_ids:
        parent_ids.append(requirement.parent_id)

    # Resolve grouping_id if missing but level is present (Backward compatibility)
    if not requirement.grouping_id and requirement.level:
        # Find grouping by name in levels
        found_group = next((g for g in state.config.levels if g.name == requirement.level), None)
        # Fallback to legacy groupings if needed (unlikely if strictly using levels now)
        if not found_group and state.config.groupings:
             found_group = next((g for g in state.config.groupings if g.name == requirement.level), None)
        
        if found_group:
            requirement.grouping_id = found_group.id
    
    # Validate grouping_id
    current_grouping = None
    if requirement.grouping_id:
        current_grouping = next((g for g in state.config.levels if g.id == requirement.grouping_id), None)
        if not current_grouping and state.config.groupings:
             current_grouping = next((g for g in state.config.groupings if g.id == requirement.grouping_id), None)
        
        if not current_grouping:
             raise HTTPException(status_code=400, detail=f"Invalid requirement grouping ID: {requirement.grouping_id}")
        # Sync level name for backward compatibility
        requirement.level = current_grouping.name
    elif requirement.level:
         raise HTTPException(status_code=400, detail=f"Invalid requirement level: {requirement.level}")
    else:
        raise HTTPException(status_code=400, detail="Requirement must have a grouping (level)")
    
    # Calculate is_top_level early for multiple validations
    is_top_level = False
    if current_grouping:
        # In new RequirementLevel system, top-level means parent_id is None
        is_top_level = not current_grouping.parent_id
        
        # In legacy system (numeric level), top-level is 1 (or min)
        if hasattr(current_grouping, 'level') and isinstance(current_grouping.level, int):
             min_level = min((g.level for g in state.config.groupings), default=1)
             is_top_level = current_grouping.level == min_level

    # Validate single parent enforcement
    if settings.enforce_single_parent and len(parent_ids) > 1:
        raise HTTPException(
            status_code=400,
            detail="Project settings enforce single parent per requirement. This requirement has multiple parents."
        )
    
    # Validate orphan prevention
    if settings.prevent_orphans_at_lower_levels and current_grouping:
        # If not top-level and has no parents, it's an orphan
        if not is_top_level and len(parent_ids) == 0:
            raise HTTPException(
                status_code=400,
                detail=f"Project settings prevent orphan requirements at lower levels. Requirements at level '{current_grouping.name}' must have at least one parent."
            )
    
    # Validate parent IDs exist
    for parent_id in parent_ids:
        if parent_id not in state.artifacts:
            raise HTTPException(
                status_code=400,
                detail=f"Parent requirement '{parent_id}' not found"
            )
        parent = state.artifacts[parent_id]
        if not isinstance(parent, Requirement):
            raise HTTPException(
                status_code=400,
                detail=f"Parent '{parent_id}' is not a requirement"
            )
        
        # Validate strict parent hierarchy (FR-REQ-013)
        # Parent must be in the level pointed to by current_grouping.parent_id
        if current_grouping and current_grouping.parent_id:
             # Logic to determine parent's level ID
             parent_level_id = parent.grouping_id
             
             # If parent uses legacy 'level' name, try to resolve it
             if not parent_level_id and parent.level:
                 found_level = next((g for g in state.config.levels if g.name == parent.level), None)
                 if found_level:
                     parent_level_id = found_level.id
            
             if parent_level_id != current_grouping.parent_id:
                  raise HTTPException(
                      status_code=400,
                      detail=f"Invalid parent level for parent '{parent.title}'. Expected parent from level ID '{current_grouping.parent_id}' but found '{parent_level_id}'."
                  )
        elif is_top_level:
            # Top level requirements should not have parents
            if len(parent_ids) > 0:
                 raise HTTPException(
                    status_code=400,
                    detail="Top-level requirements cannot have parents."
                )

@router.post("/{project_name}/artifacts", response_model=Union[Requirement, RiskHazard, RiskCause, RiskHarm, RiskMatrixArtifact, VerificationActivity, VerificationResult, BaseArtifact])
def create_artifact(project_name: str, artifact: Union[Requirement, RiskHazard, RiskCause, RiskHarm, RiskMatrixArtifact, VerificationActivity, VerificationResult] = Body(...)):
    """Create a new artifact in the project."""
    try:
        logger.info(f"Creating artifact in project {project_name}: {artifact.type}")
        with get_storage(project_name) as storage:
            state = storage.load_project()
            
            # Validate artifact doesn't already exist
            if artifact.id in state.artifacts:
                logger.warning(f"Artifact {artifact.id} already exists in project {project_name}")
                raise HTTPException(status_code=400, detail="Artifact with this ID already exists")
            
            # Validate requirements based on project settings
            if isinstance(artifact, Requirement) and artifact.type == ArtifactType.REQUIREMENT:
                validate_requirement(artifact, state)
            
            state.artifacts[artifact.id] = artifact
            storage.save_draft(state)
        
        logger.info(f"Successfully created artifact {artifact.id} in project {project_name}")
        return artifact
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating artifact in project {project_name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create artifact")

@router.put("/{project_name}/artifacts/{artifact_id}", response_model=Union[Requirement, RiskHazard, RiskCause, RiskHarm, RiskMatrixArtifact, VerificationActivity, VerificationResult, BaseArtifact])
def update_artifact(project_name: str, artifact_id: str, artifact: Union[Requirement, RiskHazard, RiskCause, RiskHarm, RiskMatrixArtifact, VerificationActivity, VerificationResult] = Body(...)):
    """Update an existing artifact."""
    try:
        logger.info(f"Updating artifact {artifact_id} in project {project_name}")
        with get_storage(project_name) as storage:
            state = storage.load_project()
            
            if artifact_id not in state.artifacts:
                logger.warning(f"Artifact {artifact_id} not found in project {project_name}")
                raise HTTPException(status_code=404, detail=f"Artifact '{artifact_id}' not found")
            
            # Check for ID change (Renaming)
            if artifact.id != artifact_id:
                logger.info(f"Renaming artifact {artifact_id} to {artifact.id}")
                
                # Check for collision
                if artifact.id in state.artifacts:
                    raise HTTPException(status_code=400, detail=f"New Artifact ID '{artifact.id}' already exists")
                
                # Update Traces references
                traces_updated_count = 0
                for trace in state.traces:
                    if trace.source_id == artifact_id:
                        trace.source_id = artifact.id
                        traces_updated_count += 1
                    if trace.target_id == artifact_id:
                        trace.target_id = artifact.id
                        traces_updated_count += 1
                
                # Remove old artifact entry
                del state.artifacts[artifact_id]
                logger.info(f"Renamed artifact: updated {traces_updated_count} traces")

            # Validate requirements based on project settings
            if isinstance(artifact, Requirement) and artifact.type == ArtifactType.REQUIREMENT:
                # Note: If renaming a parent requirement, children parent_ids are NOT currently updated.
                # Renaming detailed logic for Requirements hierarchy is out of scope for "Risk" editable IDs request,
                # but validation should still pass for the object itself.
                validate_requirement(artifact, state)
                
            state.artifacts[artifact.id] = artifact
            storage.save_draft(state)
        
        logger.info(f"Successfully updated artifact {artifact_id} in project {project_name}")
        return artifact
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating artifact {artifact_id} in project {project_name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to update artifact")

@router.delete("/{project_name}/artifacts/{artifact_id}")
def delete_artifact(project_name: str, artifact_id: str):
    """Delete an artifact and all its associated traces."""
    try:
        logger.info(f"Deleting artifact {artifact_id} from project {project_name}")
        with get_storage(project_name) as storage:
            state = storage.load_project()
            
            if artifact_id not in state.artifacts:
                logger.warning(f"Artifact {artifact_id} not found in project {project_name}")
                raise HTTPException(status_code=404, detail=f"Artifact '{artifact_id}' not found")
            
            # Count traces that will be removed
            traces_to_remove = [t for t in state.traces if t.source_id == artifact_id or t.target_id == artifact_id]
            
            del state.artifacts[artifact_id]
            state.traces = [t for t in state.traces if t.source_id != artifact_id and t.target_id != artifact_id]
            
            storage.save_draft(state)
        logger.info(f"Successfully deleted artifact {artifact_id} and {len(traces_to_remove)} associated traces")
        return {"status": "success", "traces_removed": len(traces_to_remove)}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting artifact {artifact_id} from project {project_name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to delete artifact")

@router.post("/{project_name}/traces", response_model=Trace)
def create_trace(project_name: str, trace: Trace):
    """Create a traceability link between two artifacts."""
    try:
        logger.info(f"Creating trace in project {project_name}: {trace.source_id} -> {trace.target_id} ({trace.type})")
        with get_storage(project_name) as storage:
            state = storage.load_project()
            
            # Validate IDs
            if trace.source_id not in state.artifacts:
                logger.warning(f"Source artifact {trace.source_id} not found in project {project_name}")
                raise HTTPException(status_code=400, detail=f"Source artifact '{trace.source_id}' not found")
            if trace.target_id not in state.artifacts:
                logger.warning(f"Target artifact {trace.target_id} not found in project {project_name}")
                raise HTTPException(status_code=400, detail=f"Target artifact '{trace.target_id}' not found")
            
            # Check for duplicate traces
            for existing_trace in state.traces:
                if (existing_trace.source_id == trace.source_id and 
                    existing_trace.target_id == trace.target_id and 
                    existing_trace.type == trace.type):
                    logger.warning(f"Duplicate trace detected in project {project_name}")
                    raise HTTPException(status_code=400, detail="This trace already exists")
            
            state.traces.append(trace)
            storage.save_draft(state)
        logger.info(f"Successfully created trace in project {project_name}")
        return trace
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating trace in project {project_name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create trace")

@router.post("/{project_name}/commit")
def commit_changes(project_name: str, message: str = Body(..., embed=True)):
    """Commit all pending changes to Git repository."""
    try:
        if not message or not message.strip():
            raise HTTPException(status_code=400, detail="Commit message cannot be empty")
        
        logger.info(f"Committing changes to project {project_name}: {message}")
        with get_storage(project_name) as storage:
            storage.commit(message)
        logger.info(f"Successfully committed changes to project {project_name}")
        return {"status": "committed", "message": message}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error committing changes to project {project_name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to commit changes")
