from typing import List, Optional, Dict, Any, Union
from enum import Enum
from pydantic import BaseModel, Field
import uuid
from datetime import datetime

class Trace(BaseModel):
    source_id: str
    target_id: str
    type: str  # Dynamic trace type
    description: Optional[str] = None

class GenericArtifact(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str
    title: str
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
    attributes: Dict[str, Any] = Field(default_factory=dict)

    class Config:
        extra = "allow" # Allow extra fields if needed, or strictly use attributes

class ProjectConfig(BaseModel):
    name: str
    definitions: Dict[str, Any] = Field(default_factory=dict)
    trace_types: Dict[str, Any] = Field(default_factory=dict)
    project_navigation: Dict[str, Any] = Field(default_factory=dict)
    settings: Dict[str, Any] = Field(default_factory=dict)

class ProjectState(BaseModel):
    config: ProjectConfig
    artifacts: Dict[str, GenericArtifact]
    traces: List[Trace]

# Legacy/Helper aliases if needed for migration scripts (optional)
# But for major refactor, we usually want to break usage of old models.
