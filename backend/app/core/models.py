from typing import List, Optional, Dict, Any, Union
from enum import Enum
from pydantic import BaseModel, Field
import uuid
from datetime import datetime

class TraceType(str, Enum):
    SATISFIES = "satisfies"
    VERIFIES = "verifies"
    MITIGATES = "mitigates"
    CAUSES = "causes"

class ArtifactType(str, Enum):
    REQUIREMENT = "requirement"
    RISK_HAZARD = "risk_hazard"
    RISK_CAUSE = "risk_cause"
    VERIFICATION_ACTIVITY = "verification_activity"

class Trace(BaseModel):
    source_id: str
    target_id: str
    type: TraceType
    description: Optional[str] = None

class BaseArtifact(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: ArtifactType
    title: str
    description: Optional[str] = None
    category: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
    attributes: Dict[str, Any] = Field(default_factory=dict)

class Requirement(BaseArtifact):
    type: ArtifactType = ArtifactType.REQUIREMENT
    grouping_id: Optional[str] = None  # ID of the RequirementGrouping
    level: Optional[str] = None  # Deprecated in favor of grouping_id, kept for backward compatibility
    parent_id: Optional[str] = None  # Deprecated, kept for backward compatibility
    parent_ids: List[str] = Field(default_factory=list)  # Multiple parents support
    justification: Optional[str] = None  # Rationale for the requirement

class RiskHazard(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_HAZARD
    severity: Optional[str] = None

class RiskCause(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_CAUSE
    probability: Optional[str] = None

class VerificationMethod(str, Enum):
    TEST = "test"
    ANALYSIS = "analysis"
    REVIEW = "review"

class VerificationActivity(BaseArtifact):
    type: ArtifactType = ArtifactType.VERIFICATION_ACTIVITY
    method: VerificationMethod
    procedure: Optional[str] = None
    setup: Optional[str] = None
    passed: bool = False

class RequirementGrouping(BaseModel):
    """Requirement grouping with name, description, and hierarchical level."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    name: str
    description: str = ""
    level: int = 1

class ProjectSettings(BaseModel):
    """Project-wide settings for validation and behavior."""
    enforce_single_parent: bool = False  # If True, requirements can only have one parent
    prevent_orphans_at_lower_levels: bool = False  # If True, non-top-level requirements must have parents

class ProjectConfig(BaseModel):
    name: str
    groupings: List[RequirementGrouping] = Field(default_factory=lambda: [
        RequirementGrouping(id="grp_user", name="User", description="User-facing requirements", level=1),
        RequirementGrouping(id="grp_sys", name="System", description="System-level requirements", level=2)
    ])
    categories: Dict[str, List[str]] = Field(default_factory=dict)  # Mapping of artifact type/level key to list of categories
    risk_matrix: Dict[str, Any] = {}
    settings: ProjectSettings = Field(default_factory=ProjectSettings)
    
    def get_grouping_names(self) -> List[str]:
        """Get list of grouping names."""
        return [g.name for g in self.groupings]
    
    # Deprecated/Alias for backward compatibility if needed, or remove if safe
    def get_level_names(self) -> List[str]:
        return self.get_grouping_names()
    
    def get_top_level_name(self) -> Optional[str]:
        """Get the name of the top-level grouping (level 1)."""
        # Find grouping with lowest level number (should be 1)
        if self.groupings:
            sorted_groups = sorted(self.groupings, key=lambda g: g.level)
            return sorted_groups[0].name
        return None

class ProjectState(BaseModel):
    config: ProjectConfig
    artifacts: Dict[str, Union[Requirement, RiskHazard, RiskCause, VerificationActivity, BaseArtifact]]
    traces: List[Trace]
