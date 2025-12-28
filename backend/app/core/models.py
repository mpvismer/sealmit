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
    EXECUTES = "executes"

class ArtifactType(str, Enum):
    REQUIREMENT = "requirement"
    RISK_HAZARD = "risk_hazard"
    RISK_CAUSE = "risk_cause"
    RISK_HARM = "risk_harm"
    RISK_MATRIX = "risk_matrix"
    VERIFICATION_ACTIVITY = "verification_activity"
    VERIFICATION_RESULT = "verification_result"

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
    grouping_id: Optional[str] = None  # ID of the RequirementLevel (for backward compatibility, historically grouping_id)
    level: Optional[str] = None  # The name of the level
    parent_id: Optional[str] = None  # Deprecated, kept for backward compatibility
    parent_ids: List[str] = Field(default_factory=list)  # Multiple parents support
    justification: Optional[str] = None  # Rationale for the requirement

class RiskHazard(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_HAZARD
    severity: Optional[str] = None
    hazard_type: Optional[str] = None
    p2: Optional[str] = None  # Probability of Hazard leading to Harm
    # description is inherited from BaseArtifact but we might want to hide it in UI or keeping it as "Description" matches BaseArtifact.

class RiskCause(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_CAUSE
    probability: Optional[str] = None

class RiskHarm(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_HARM
    severity: Optional[str] = None
    clinical_rationale: Optional[str] = None

class RiskMatrixArtifact(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_MATRIX
    cause_id: str
    hazard_id: Optional[str] = None
    harm_id: Optional[str] = None

class VerificationMethod(str, Enum):
    TEST = "test"
    ANALYSIS = "analysis"
    REVIEW = "review"

class VerificationActivity(BaseArtifact):
    type: ArtifactType = ArtifactType.VERIFICATION_ACTIVITY
    method: VerificationMethod
    procedure: Optional[str] = None
    setup: Optional[str] = None
    configuration: Optional[str] = None

class VerificationResult(BaseArtifact):
    type: ArtifactType = ArtifactType.VERIFICATION_RESULT
    verdict: str  # PASS, FAIL, INCONCLUSIVE
    evidence: Optional[str] = None
    executed_by: Optional[str] = None
    executed_at: datetime = Field(default_factory=datetime.now)

class RequirementLevel(BaseModel):
    """Requirement level with name, description, and optional parent level for hierarchy."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    name: str
    description: str = ""
    parent_id: Optional[str] = None # ID of the parent RequirementLevel, None for top level

class ProjectSettings(BaseModel):
    """Project-wide settings for validation and behavior."""
    enforce_single_parent: bool = False  # If True, requirements can only have one parent
    prevent_orphans_at_lower_levels: bool = False  # If True, non-top-level requirements must have parents

class ProjectConfig(BaseModel):
    name: str
    levels: List[RequirementLevel] = Field(default_factory=lambda: [
        RequirementLevel(id="lvl_user", name="User", description="User-facing requirements", parent_id=None),
        RequirementLevel(id="lvl_sys", name="System", description="System-level requirements", parent_id="lvl_user")
    ])
    groupings: List[RequirementLevel] = Field(default_factory=list) # Deprecated alias for backward compatibility
    categories: Dict[str, List[str]] = Field(default_factory=dict)  # Mapping of artifact type/level key to list of categories
    risk_matrix: Dict[str, Any] = {}
    hazard_types: List[str] = Field(default_factory=lambda: ["Electrical", "Mechanical", "Chemical", "Software", "General"])
    settings: ProjectSettings = Field(default_factory=ProjectSettings)
    
    def get_level_names(self) -> List[str]:
        """Get list of level names."""
        return [l.name for l in self.levels]

    def get_grouping_names(self) -> List[str]:
        return self.get_level_names()
    
    def get_top_level_name(self) -> Optional[str]:
        """Get the name of the top-level grouping (no parent)."""
        # Find level with no parent
        if self.levels:
            top_levels = [l for l in self.levels if l.parent_id is None]
            if top_levels:
                return top_levels[0].name
            # Fallback if circular or broken
            return self.levels[0].name
        return None

class ProjectState(BaseModel):
    config: ProjectConfig
    artifacts: Dict[str, Union[Requirement, RiskHazard, RiskCause, RiskHarm, RiskMatrixArtifact, VerificationActivity, VerificationResult, BaseArtifact]]
    traces: List[Trace]
