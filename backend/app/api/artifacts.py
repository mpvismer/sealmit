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
            raise HTTPException(
                status_code=404, detail=f"Project '{project_name}' not found"
            )
        return GitStorage(project_path)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error accessing project {project_name}: {str(e)}")
        raise HTTPException(
            status_code=500, detail="Internal server error accessing project"
        )


def find_nav_item(nav: Dict, target_key: str) -> Dict:
    """Recursively find a navigation item by key."""
    if target_key in nav:
        return nav[target_key]
    for key, item in nav.items():
        if isinstance(item, dict) and item.get("children"):
            found = find_nav_item(item["children"], target_key)
            if found:
                return found
    return None


def deep_merge_fields(base_fields: Dict, override_fields: Dict) -> Dict:
    """Deep merge field definitions, with overrides taking precedence."""
    merged = {}
    for key, base_attribs in base_fields.items():
        if key in override_fields:
            # If override explicitly sets type to null, it means "remove this field"
            if "type" in override_fields[key] and override_fields[key]["type"] is None:
                continue

            # Merge individual field attributes
            merged[key] = {**base_attribs, **override_fields[key]}
        else:
            merged[key] = base_attribs.copy()

    # Add any new fields from overrides not in base
    for key, override_attribs in override_fields.items():
        if key not in merged:
            # Don't add if type is null (trying to remove non-existent field, or just bad config)
            if "type" in override_attribs and override_attribs["type"] is None:
                continue
            merged[key] = override_attribs.copy()
    return merged


def resolve_type_definition(artifact_type: str, config: ProjectConfig) -> Dict:
    """
    Resolve complete type definition by merging base type with navigation item overrides.

    Navigation items reference base types via 'type' field and can override fields.
    Example: user_needs has type='requirement_base' but overrides id.prefix='USR'
    """
    # 1. First check if artifact_type is a navigation item key
    nav_item = find_nav_item(config.project_navigation, artifact_type)

    if nav_item and nav_item.get("type") and nav_item.get("type") != "group":
        # This is a navigation item that references a base type
        base_type_key = nav_item.get("type")

        # Get base type definition
        base_def = config.definitions.get(base_type_key, {})
        if not base_def:
            raise HTTPException(
                status_code=500,
                detail=f"Base type '{base_type_key}' not found for '{artifact_type}'",
            )

        # Merge base definition with nav_item overrides
        merged_def = base_def.copy()

        # Merge fields
        base_fields = base_def.get("fields", {})
        override_fields = nav_item.get("fields", {})
        merged_def["fields"] = deep_merge_fields(base_fields, override_fields)

        # Copy other nav_item properties (title, primary, etc.)
        for key in ["title", "primary"]:
            if key in nav_item:
                merged_def[key] = nav_item[key]

        return merged_def

    # 2. Fall back to direct definition lookup
    if artifact_type in config.definitions:
        return config.definitions[artifact_type]

    raise HTTPException(
        status_code=400, detail=f"Unknown artifact type: {artifact_type}"
    )


def validate_artifact_against_config(
    artifact: GenericArtifact, config: ProjectConfig, state: ProjectState
) -> None:
    """Validate artifact against generic project configuration."""

    # 1. Resolve complete type definition (base + overrides)
    definition = resolve_type_definition(artifact.type, config)

    fields_def = definition.get("fields", {})
    primary_key = definition.get("primary", "id")
    primary_attribs = fields_def.get(primary_key)
    if not primary_attribs or not primary_attribs.get("unique"):
        raise HTTPException(
            status_code=500,
            detail=f"Invalid primary key configuration. `{primary_key}` must be unique.",
        )

    # 2. Check Required Fields and Validate Values
    for name, attribs in fields_def.items():
        # Field is required if NOT optional OR if unique
        # Default for optional is False (Required by default)
        is_required = (not attribs.get("optional", False)) or attribs.get(
            "unique", False
        )
        if is_required:
            if name not in artifact.fields or artifact.fields.get(name) in [None, ""]:
                raise HTTPException(
                    status_code=400, detail=f"Missing required field: {name}"
                )

        if name in artifact.fields:
            # Validate field value against definition
            value = artifact.fields[name]

            # Validate unique constraint
            if attribs.get("unique") and value:
                type_artifacts = state.artifacts.get(artifact.type, {})
                for existing in type_artifacts.values():
                    if value == existing.fields.get(name):
                        # Allow same PK (editing same artifact)
                        if artifact.fields.get(primary_key) != existing.fields.get(
                            primary_key
                        ):
                            raise HTTPException(
                                status_code=400,
                                detail=f"Duplicate value for unique field {name}: {value}",
                            )

            # Validate select options
            attrib_type = attribs.get("type", "text")
            if attrib_type == "select" and attribs.get("options"):
                if value and value not in attribs["options"]:
                    raise HTTPException(
                        status_code=400, detail=f"Invalid option for {name}: {value}"
                    )
            elif attrib_type == "trace_outgoing":
                if isinstance(value, str):
                    value = [value]
                if value and not isinstance(value, list):
                    raise HTTPException(
                        status_code=400, detail=f"Invalid format for trace field {name}"
                    )

                for val in value:
                    targets = attribs["target"]
                    if isinstance(targets, str):
                        targets = [targets]
                    for target in targets:
                        possible_artifact_targets = state.artifacts.get(target, {})
                        if val not in possible_artifact_targets:
                            raise HTTPException(
                                status_code=400,
                                detail=f"Trace {val}` does not exist in target trace type `{attribs.target}`",
                            )


@router.post("/{project_name}/artifacts", response_model=GenericArtifact)
def create_artifact(project_name: str, artifact: GenericArtifact = Body(...)):
    """Create a new artifact in the project."""
    try:
        logger.info(f"Creating artifact in project {project_name}: {artifact.type}")
        with get_storage(project_name) as storage:
            state = storage.load_project()

            # Get resolved definition (base + overrides) and primary key
            definition = resolve_type_definition(artifact.type, state.config)
            primary_key = definition.get("primary", "id")
            artifact_pk = artifact.fields.get(primary_key)

            # Auto-generate ID if missing
            if not artifact_pk:
                prefix = definition.get("fields", {}).get(primary_key, {}).get("prefix")
                if prefix:
                    # Determine effective prefix (add dash if missing)
                    effective_prefix = prefix
                    if not prefix.endswith("-"):
                        effective_prefix = f"{prefix}-"

                    # Find max existing ID with this prefix
                    import re

                    max_id = 0
                    escaped_prefix = re.escape(effective_prefix)
                    pattern = re.compile(f"^{escaped_prefix}(\\d+)$")

                    # Scan all artifacts for collision avoidance
                    for type_arts in state.artifacts.values():
                        for art in type_arts.values():
                            art_id = art.fields.get(primary_key)
                            if art_id:
                                match = pattern.match(art_id)
                                if match:
                                    try:
                                        num = int(match.group(1))
                                        if num > max_id:
                                            max_id = num
                                    except ValueError:
                                        continue

                    artifact_pk = f"{effective_prefix}{max_id + 1}"
                    artifact.fields[primary_key] = artifact_pk
                    logger.info(f"Auto-generated ID: {artifact_pk}")
                else:
                    # Fallback to UUID if no prefix configured
                    import uuid

                    artifact_pk = str(uuid.uuid4())
                    artifact.fields[primary_key] = artifact_pk

            # Initialize type dict if needed
            if artifact.type not in state.artifacts:
                state.artifacts[artifact.type] = {}

            # Check if artifact already exists (should happen only if ID was manually provided)
            if artifact_pk and artifact_pk in state.artifacts[artifact.type]:
                raise HTTPException(
                    status_code=400, detail="Artifact with this ID already exists"
                )

            validate_artifact_against_config(artifact, state.config, state)

            # Auto-create traces from attributes based on config
            fields = definition.get("fields", {})

            for field_key, field_def in fields.items():
                field_type = field_def.get("type")
                if (
                    field_type in ["trace_outgoing", "trace_incoming"]
                    and field_key in artifact.fields
                ):
                    edge_type = field_def.get("edge_type")
                    if not edge_type:
                        continue

                    values = artifact.fields[field_key]
                    if not isinstance(values, list):
                        values = [values] if values else []

                    for val in values:
                        if not val:
                            continue

                        src = (
                            artifact.fields.get("id")
                            if field_type == "trace_outgoing"
                            else val
                        )
                        tgt = (
                            val
                            if field_type == "trace_outgoing"
                            else artifact.fields.get("id")
                        )

                        # Check if trace exists
                        exists = any(
                            t
                            for t in state.traces
                            if t.source_id == src
                            and t.target_id == tgt
                            and t.type == edge_type
                        )
                        if not exists:
                            new_trace = Trace(
                                source_id=src, target_id=tgt, type=edge_type
                            )
                            state.traces.append(new_trace)
                            logger.info(
                                f"Auto-created trace: {src} -> {tgt} ({edge_type})"
                            )

            state.artifacts[artifact.type][artifact.fields.get(primary_key)] = artifact
            storage.save_draft(state)

        return artifact
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating artifact: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create artifact")


@router.put("/{project_name}/artifacts/{artifact_id}", response_model=GenericArtifact)
def update_artifact(
    project_name: str, artifact_id: str, artifact: GenericArtifact = Body(...)
):
    """Update an existing artifact."""
    try:
        logger.info(f"Updating artifact {artifact_id}")
        with get_storage(project_name) as storage:
            state = storage.load_project()

            # Get resolved definition (base + overrides) and primary key
            definition = resolve_type_definition(artifact.type, state.config)
            primary_key = definition.get("primary", "id")

            # Find artifact by ID across types
            old_artifact = None
            old_type = None
            for art_type, type_artifacts in state.artifacts.items():
                if artifact_id in type_artifacts:
                    old_artifact = type_artifacts[artifact_id]
                    old_type = art_type
                    break

            if not old_artifact:
                raise HTTPException(
                    status_code=404, detail=f"Artifact '{artifact_id}' not found"
                )

            # Check for PK change (Renaming)
            new_artifact_pk = artifact.fields.get(primary_key)
            if new_artifact_pk != artifact_id:
                # Check if new PK exists
                if (
                    artifact.type in state.artifacts
                    and new_artifact_pk in state.artifacts[artifact.type]
                ):
                    raise HTTPException(
                        status_code=400,
                        detail=f"New Artifact ID '{new_artifact_pk}' already exists",
                    )

                # Update traces
                for trace in state.traces:
                    if trace.source_id == artifact_id:
                        trace.source_id = new_artifact_pk
                    if trace.target_id == artifact_id:
                        trace.target_id = new_artifact_pk

                # Remove from old location
                del state.artifacts[old_type][artifact_id]

            validate_artifact_against_config(artifact, state.config, state)

            # Update Traces based on Config (Atomic Update per Field)
            fields = definition.get("fields", {})

            for field_key, field_def in fields.items():
                field_type = field_def.get("type")
                if (
                    field_type in ["trace_outgoing", "trace_incoming"]
                    and field_key in artifact.fields
                ):
                    edge_type = field_def.get("edge_type")
                    if not edge_type:
                        continue

                    # Get new desired values
                    new_values = artifact.fields[field_key]
                    if not isinstance(new_values, list):
                        new_values = [new_values] if new_values else []
                    new_values_set = set(v for v in new_values if v)  # Filter empty

                    # Identify existing traces managed by this field
                    # If outgoing: source=self, type=edge_type
                    # If incoming: target=self, type=edge_type
                    current_id = artifact.fields.get("id")
                    existing_traces = []
                    for t in state.traces:
                        if t.type == edge_type:
                            if (
                                field_type == "trace_outgoing"
                                and t.source_id == current_id
                            ):
                                existing_traces.append(t)
                            elif (
                                field_type == "trace_incoming"
                                and t.target_id == current_id
                            ):
                                existing_traces.append(t)

                    # 1. Remove traces that are no longer in new_values
                    for t in existing_traces:
                        other_id = (
                            t.target_id
                            if field_type == "trace_outgoing"
                            else t.source_id
                        )
                        if other_id not in new_values_set:
                            state.traces.remove(t)
                            logger.info(
                                f"Removed stale trace: {t.source_id} -> {t.target_id} ({edge_type})"
                            )

                    # 2. Add new traces
                    existing_other_ids = {
                        t.target_id if field_type == "trace_outgoing" else t.source_id
                        for t in existing_traces
                    }

                    for val in new_values_set:
                        if val not in existing_other_ids:
                            src = current_id if field_type == "trace_outgoing" else val
                            tgt = val if field_type == "trace_outgoing" else current_id

                            new_trace = Trace(
                                source_id=src, target_id=tgt, type=edge_type
                            )
                            state.traces.append(new_trace)
                            logger.info(
                                f"Auto-created trace (update): {src} -> {tgt} ({edge_type})"
                            )

            # Initialize type dict if needed
            if artifact.type not in state.artifacts:
                state.artifacts[artifact.type] = {}

            state.artifacts[artifact.type][artifact.fields.get(primary_key)] = artifact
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

            # Find artifact by ID across types
            found_type = None
            for art_type, type_artifacts in state.artifacts.items():
                if artifact_id in type_artifacts:
                    found_type = art_type
                    break

            if not found_type:
                raise HTTPException(status_code=404, detail="Artifact not found")

            traces_before = len(state.traces)
            state.traces = [
                t
                for t in state.traces
                if t.source_id != artifact_id and t.target_id != artifact_id
            ]
            del state.artifacts[found_type][artifact_id]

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

            # Helper to find artifact by ID across all types
            def find_artifact(pk):
                for type_artifacts in state.artifacts.values():
                    if pk in type_artifacts:
                        return type_artifacts[pk]
                return None

            if not find_artifact(trace.source_id):
                raise HTTPException(status_code=400, detail="Source artifact not found")
            if not find_artifact(trace.target_id):
                raise HTTPException(status_code=400, detail="Target artifact not found")

            # Check duplicates
            for t in state.traces:
                if (
                    t.source_id == trace.source_id
                    and t.target_id == trace.target_id
                    and t.type == trace.type
                ):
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
