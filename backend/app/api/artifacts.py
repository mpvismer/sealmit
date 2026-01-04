import os
import logging
from fastapi import APIRouter, HTTPException, Body
from typing import List, Union, Dict
from app.core.models import ProjectState, GenericArtifact, Trace, ProjectConfig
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
            raise HTTPException(status_code=404, detail=f"Project '{project_name}' not found")
        return GitStorage(project_path)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error accessing project {project_name}: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error accessing project")

def validate_artifact_against_config(artifact: GenericArtifact, config: ProjectConfig, state: ProjectState) -> None:
    """Validate artifact against generic project configuration."""
    
    # 1. Validate Type
    if artifact.type not in config.definitions:
        # Check standard types fallback if definitions empty? No, completely dynamic now.
        if artifact.type not in ["requirement", "risk_hazard", "risk_cause", "risk_harm", "risk_matrix", "verification_activity", "verification_result"]:
             # If definitions are loaded, strict check
            if config.definitions:
                 raise HTTPException(status_code=400, detail=f"Unknown artifact type: {artifact.type}")
    
    definition = config.definitions.get(artifact.type, {})
    
    # 2. Check Required Fields (Basic check if defined in config)
    # definition might start with "fields": [...]
    # fields = definition.get("fields", [])
    # for field in fields:
    #     if field.get("required") and field["id"] not in artifact.attributes:
    #         raise HTTPException(status_code=400, detail=f"Missing required field: {field['id']}")
    
    # 3. Hierarchy Validation (Parents)
    # The new config uses "parents": { "target": "user_needs" } or similar structure
    # This is complex to validate generically without strict schema knowledge.
    # For now, we will trust the frontend/config to some degree but check basic existence
    
    parent_ids = artifact.attributes.get("parent_ids", [])
    # Supports single parent_id attribute too
    if "parent_id" in artifact.attributes and artifact.attributes["parent_id"]:
         if artifact.attributes["parent_id"] not in parent_ids:
             parent_ids.append(artifact.attributes["parent_id"])
    
    for pid in parent_ids:
        if pid not in state.artifacts:
            raise HTTPException(status_code=400, detail=f"Parent artifact {pid} not found")

    # 4. Validate Trace Fields
    definition = config.definitions.get(artifact.type, {})
    for field_key, field_def in definition.get("fields", {}).items():
        if field_def.get("type") in ["trace_outgoing", "trace_incoming"]:
            # Basic validation that value is list or string
            val = artifact.attributes.get(field_key)
            if val is not None and not isinstance(val, (str, list)):
                 raise HTTPException(status_code=400, detail=f"Invalid format for trace field {field_key}")

@router.post("/{project_name}/artifacts", response_model=GenericArtifact)
def create_artifact(project_name: str, artifact: GenericArtifact = Body(...)):
    """Create a new artifact in the project."""
    try:
        logger.info(f"Creating artifact in project {project_name}: {artifact.type}")
        with get_storage(project_name) as storage:
            state = storage.load_project()
            
            if artifact.id in state.artifacts:
                raise HTTPException(status_code=400, detail="Artifact with this ID already exists")
            
            validate_artifact_against_config(artifact, state.config, state)

            # Auto-create traces from attributes based on config
            definition = state.config.definitions.get(artifact.type, {})
            fields = definition.get("fields", {})
            
            for field_key, field_def in fields.items():
                field_type = field_def.get("type")
                if field_type in ["trace_outgoing", "trace_incoming"] and field_key in artifact.attributes:
                    edge_type = field_def.get("edge_type")
                    if not edge_type: continue
                    
                    values = artifact.attributes[field_key]
                    if not isinstance(values, list):
                        values = [values] if values else []
                    
                    for val in values:
                        if not val: continue
                        
                        src = artifact.id if field_type == "trace_outgoing" else val
                        tgt = val if field_type == "trace_outgoing" else artifact.id
                        
                        # Check if trace exists
                        exists = any(t for t in state.traces if t.source_id == src and t.target_id == tgt and t.type == edge_type)
                        if not exists:
                            new_trace = Trace(source_id=src, target_id=tgt, type=edge_type)
                            state.traces.append(new_trace)
                            logger.info(f"Auto-created trace: {src} -> {tgt} ({edge_type})")

            state.artifacts[artifact.id] = artifact
            storage.save_draft(state)
        
        return artifact
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating artifact: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create artifact")

@router.put("/{project_name}/artifacts/{artifact_id}", response_model=GenericArtifact)
def update_artifact(project_name: str, artifact_id: str, artifact: GenericArtifact = Body(...)):
    """Update an existing artifact."""
    try:
        logger.info(f"Updating artifact {artifact_id}")
        with get_storage(project_name) as storage:
            state = storage.load_project()
            
            if artifact_id not in state.artifacts:
                raise HTTPException(status_code=404, detail=f"Artifact '{artifact_id}' not found")
            
            # Check for ID change (Renaming)
            if artifact.id != artifact_id:
                if artifact.id in state.artifacts:
                     raise HTTPException(status_code=400, detail=f"New Artifact ID '{artifact.id}' already exists")
                
                # Update traces
                for trace in state.traces:
                    if trace.source_id == artifact_id: trace.source_id = artifact.id
                    if trace.target_id == artifact_id: trace.target_id = artifact.id
                
                del state.artifacts[artifact_id]

            validate_artifact_against_config(artifact, state.config, state)

            # Update Traces based on Config (Atomic Update per Field)
            definition = state.config.definitions.get(artifact.type, {})
            fields = definition.get("fields", {})
            
            for field_key, field_def in fields.items():
                field_type = field_def.get("type")
                if field_type in ["trace_outgoing", "trace_incoming"] and field_key in artifact.attributes:
                    edge_type = field_def.get("edge_type")
                    if not edge_type: continue
                    
                    # Get new desired values
                    new_values = artifact.attributes[field_key]
                    if not isinstance(new_values, list):
                        new_values = [new_values] if new_values else []
                    new_values_set = set(v for v in new_values if v) # Filter empty
                    
                    # Identify existing traces managed by this field
                    # If outgoing: source=self, type=edge_type
                    # If incoming: target=self, type=edge_type
                    existing_traces = []
                    for t in state.traces:
                        if t.type == edge_type:
                            if field_type == "trace_outgoing" and t.source_id == artifact.id:
                                existing_traces.append(t)
                            elif field_type == "trace_incoming" and t.target_id == artifact.id:
                                existing_traces.append(t)
                    
                    # 1. Remove traces that are no longer in new_values
                    for t in existing_traces:
                        other_id = t.target_id if field_type == "trace_outgoing" else t.source_id
                        if other_id not in new_values_set:
                            state.traces.remove(t)
                            logger.info(f"Removed stale trace: {t.source_id} -> {t.target_id} ({edge_type})")
                    
                    # 2. Add new traces
                    existing_other_ids = {t.target_id if field_type == "trace_outgoing" else t.source_id for t in existing_traces}
                    
                    for val in new_values_set:
                        if val not in existing_other_ids:
                             src = artifact.id if field_type == "trace_outgoing" else val
                             tgt = val if field_type == "trace_outgoing" else artifact.id
                             
                             new_trace = Trace(source_id=src, target_id=tgt, type=edge_type)
                             state.traces.append(new_trace)
                             logger.info(f"Auto-created trace (update): {src} -> {tgt} ({edge_type})")

            state.artifacts[artifact.id] = artifact
            storage.save_draft(state)
        
        return artifact
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating artifact: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to update artifact")

@router.delete("/{project_name}/artifacts/{artifact_id}")
def delete_artifact(project_name: str, artifact_id: str):
    """Delete an artifact and associated traces."""
    try:
        with get_storage(project_name) as storage:
            state = storage.load_project()
            
            if artifact_id not in state.artifacts:
                raise HTTPException(status_code=404, detail="Artifact not found")
            
            traces_before = len(state.traces)
            state.traces = [t for t in state.traces if t.source_id != artifact_id and t.target_id != artifact_id]
            del state.artifacts[artifact_id]
            
            storage.save_draft(state)
            
        removed_count = traces_before - len(state.traces)
        return {"status": "success", "traces_removed": removed_count}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting artifact: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to delete artifact")

@router.post("/{project_name}/traces", response_model=Trace)
def create_trace(project_name: str, trace: Trace):
    """Create a traceability link."""
    try:
        with get_storage(project_name) as storage:
            state = storage.load_project()
            
            if trace.source_id not in state.artifacts:
                 raise HTTPException(status_code=400, detail="Source artifact not found")
            if trace.target_id not in state.artifacts:
                 raise HTTPException(status_code=400, detail="Target artifact not found")
            
            # Check duplicates
            for t in state.traces:
                if t.source_id == trace.source_id and t.target_id == trace.target_id and t.type == trace.type:
                     raise HTTPException(status_code=400, detail="Trace already exists")

            # Validate Trace Type against Config Rules (optional but good)
            # if trace.type not in state.config.trace_types: ... warn?
            
            state.traces.append(trace)
            storage.save_draft(state)
        return trace
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating trace: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create trace")

@router.post("/{project_name}/commit")
def commit_changes(project_name: str, message: str = Body(..., embed=True)):
    """Commit changes."""
    try:
        if not message or not message.strip():
            raise HTTPException(status_code=400, detail="Message empty")
        with get_storage(project_name) as storage:
            storage.commit(message)
        return {"status": "committed", "message": message}
    except Exception as e:
        logger.error(f"Error committing: {str(e)}")
        raise HTTPException(status_code=500, detail="Commit failed")
