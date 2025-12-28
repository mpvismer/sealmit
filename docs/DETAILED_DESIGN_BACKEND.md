# SEALMit - Backend Detailed Design

## 1. Overview

The SEALMit backend is a Python-based REST API built with **FastAPI**, providing comprehensive project management, artifact lifecycle, and version control capabilities. The backend follows a layered architecture with clear separation between API routes, business logic (models), and data persistence (storage).

---

## 2. Module Structure

### 2.1 Directory Layout

```
backend/
├── app/                        # Core application package
│   ├── api/                    # API route modules
│   │   ├── __init__.py
│   │   ├── projects.py        # Project management endpoints
│   │   ├── artifacts.py       # Artifact and trace CRUD
│   │   └── ai.py              # AI assistant integration
│   ├── core/                  # Core business logic
│   │   ├── __init__.py
│   │   ├── models.py          # Pydantic data models
│   │   └── storage.py         # Git-based XML storage layer
│   ├── __init__.py
│   └── main.py                # FastAPI application entry point
├── runners/                   # Standalone entry points
│   ├── asig_server.py         # ASIG web server (serves frontend + API)
│   └── desktop_app.py         # Desktop application launcher
├── scripts/                   # Maintenance scripts
│   └── verify_groupings_storage.py
├── tests/                     # Integration tests
├── pyproject.toml             # Dependencies and project metadata
└── README.md                  # Backend-specific documentation
```

### 2.2 Module Responsibilities

| Module | Responsibility | Key Components |
|--------|---------------|----------------|
| **app/core/models.py** | Data structures and validation | Enums, Pydantic models |
| **app/core/storage.py** | Persistence and version control | GitStorage class |
| **app/api/projects.py** | Project lifecycle management | List, create, get projects |
| **app/api/artifacts.py** | Artifact and trace operations | CRUD for artifacts and traces |
| **app/api/ai.py** | AI assistant integration | Chat endpoint |
| **app/main.py** | FastAPI application setup | CORS, routing, middleware |
| **runners/asig_server.py** | Web deployment server | Static file serving, API proxy |
| **runners/desktop_app.py** | Desktop deployment launcher | PyWebView integration |

---

## 3. Data Models (`app/core/models.py`)

### 3.1 Enumerations

#### TraceType
```python
class TraceType(str, Enum):
    SATISFIES = "satisfies"    # Design satisfies requirement
    VERIFIES = "verifies"      # Verification verifies requirement
    MITIGATES = "mitigates"    # Control mitigates risk
    CAUSES = "causes"          # Cause leads to hazard
    EXECUTES = "executes"      # Verification Result executes Verification Activity
```

**Usage**: Defines valid trace relationship types between artifacts.

#### ArtifactType
```python
class ArtifactType(str, Enum):
    REQUIREMENT = "requirement"
    RISK_HAZARD = "risk_hazard"
    RISK_CAUSE = "risk_cause"
    RISK_HARM = "risk_harm"
    RISK_MATRIX = "risk_matrix"
    VERIFICATION_ACTIVITY = "verification_activity"
    VERIFICATION_RESULT = "verification_result"
```

**Usage**: Discriminator for artifact polymorphism.

#### VerificationMethod
```python
class VerificationMethod(str, Enum):
    TEST = "test"              # Physical or software testing
    ANALYSIS = "analysis"      # Mathematical or simulation analysis
    REVIEW = "review"          # Design review or inspection
```

**Usage**: Categorizes verification approaches.

### 3.2 Core Models

#### Trace
```python
class Trace(BaseModel):
    source_id: str                    # UUID of source artifact
    target_id: str                    # UUID of target artifact
    type: TraceType                   # Relationship type
    description: Optional[str] = None # Optional explanation
```

**Purpose**: Represents a traceability link between two artifacts.

**Validation**:
- Source and target IDs must reference existing artifacts
- Type must be valid TraceType enum value

#### BaseArtifact
```python
class BaseArtifact(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: ArtifactType
    title: str
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
    attributes: Dict[str, Any] = Field(default_factory=dict)
```

**Purpose**: Base class for all artifact types.

**Fields**:
- `id`: Auto-generated UUID (immutable after creation)
- `type`: Artifact type discriminator
- `title`: Human-readable title (required)
- `description`: Detailed description (optional)
- `created_at`: Timestamp of creation (auto-generated)
- `updated_at`: Timestamp of last modification (auto-updated)
- `attributes`: Extensible key-value storage for custom fields

### 3.3 Specialized Artifacts

#### Requirement
```python
class Requirement(BaseArtifact):
    type: ArtifactType = ArtifactType.REQUIREMENT
    grouping_id: Optional[str] = None # ID of the RequirementLevel (retained as grouping_id for compatibility)
    level: Optional[str] = None       # Level name
    parent_ids: List[str] = []        # List of parent requirement IDs
    justification: Optional[str] = None
```

**Purpose**: Represents a system requirement at any level.

**Hierarchy**: Requirements can form parent-child relationships via `parent_id`.

**Validation**: Parents must belong to the immediate parent level of the requirement's level.

**Levels**: Associated with a `RequirementLevel` via `grouping_id`.

#### RiskHazard
```python
class RiskHazard(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_HAZARD
    severity: Optional[str] = None    # e.g., "Catastrophic", "Critical", "Marginal"
    p2: Optional[str] = None          # Probability of Hazard -> Harm
    hazard_type: Optional[str] = None # e.g., "Electrical", "Mechanical"
```

**Purpose**: Represents an identified hazard or risk.

**Severity**: Typically from a risk matrix (configurable per project).

#### RiskCause
```python
class RiskCause(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_CAUSE
    probability: Optional[str] = None # e.g., "Frequent", "Probable", "Remote"
```

**Purpose**: Represents a cause that can lead to a hazard.

**Probability**: Typically from a risk matrix (configurable per project).

**Traceability**: Use CAUSES trace to link to RiskHazard.

#### RiskHarm
```python
class RiskHarm(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_HARM
    severity: Optional[str] = None
    clinical_rationale: Optional[str] = None
```

**Purpose**: Represents a potential harm resulting from a hazardous situation.

**Fields**:
- `severity`: Severity of the harm (e.g., S1, S2).
- `clinical_rationale`: Medical/Clinical explanation of the harm.

#### RiskMatrixArtifact
```python
class RiskMatrixArtifact(BaseArtifact):
    type: ArtifactType = ArtifactType.RISK_MATRIX
    cause_id: str
    hazard_id: Optional[str] = None
    harm_id: Optional[str] = None
```

**Purpose**: Represents a row in the Risk Matrix, linking Cause -> Hazard -> Harm.

**Storage**: Stored in `risk_matrix.xml`.

#### VerificationActivity
```python
class VerificationActivity(BaseArtifact):
    type: ArtifactType = ArtifactType.VERIFICATION_ACTIVITY
    method: VerificationMethod # (TEST, ANALYSIS, REVIEW)
    procedure: Optional[str] # Test procedure or analysis method
    setup: Optional[str] # Test setup or configuration
    configuration: Optional[str]  # Hardware/Software config
```

**Purpose**: Represents a verification activity (test, analysis, or review).

**Workflow**:
1. Create verification activity with procedure and setup
2. Execute verification by creating a `VerificationResult`
3. Trace `VerificationResult` to `VerificationActivity` via `EXECUTES` link

#### VerificationResult
```python
class VerificationResult(BaseArtifact):
    type: ArtifactType = ArtifactType.VERIFICATION_RESULT
    verdict: str # "Pass", "Fail", "Inconclusive"
    evidence: Optional[str] = None # Logs, screenshots, file paths
    executed_by: Optional[str] = None # User who executed the test
    executed_at: datetime # Timestamp of execution (default: now)
```

**Purpose**: Records the outcome of a single execution of a Verification Activity.

**Traceability**: Use EXECUTES trace to link to VerificationActivity.

### 3.4 Project Models

#### RequirementLevel
```python
class RequirementLevel(BaseModel):
    id: str
    name: str # e.g., "User Needs", "System Requirements"
    description: str
    parent_id: Optional[str] = None # hierarchy definition
```

**Purpose**: Defines a level in the requirement hierarchy.

#### ProjectSettings
```python
class ProjectSettings(BaseModel):
    enforce_single_parent: bool = False
    prevent_orphans_at_lower_levels: bool = False
```

#### ProjectConfig
```python
class ProjectConfig(BaseModel):
    name: str
    levels: List[RequirementLevel]
    categories: Dict[str, List[str]]
    settings: ProjectSettings
    risk_matrix: Dict[str, Any] = {}
    hazard_types: List[str] = ["Electrical", "Mechanical", "Chemical", "Software", "General"]
```

**Purpose**: Project-wide configuration and settings.

**Validation**:
- Name must be 1-100 characters, alphanumeric + underscores/hyphens
- Levels list defines valid requirement levels and their hierarchy order.
- Risk matrix is extensible for future risk assessment features

#### ProjectState
```python
class ProjectState(BaseModel):
    config: ProjectConfig
    artifacts: Dict[str, BaseArtifact]  # Keyed by artifact ID
    traces: List[Trace]
```

**Purpose**: Complete snapshot of project data.

**Usage**: 
- Loaded from XML files by storage layer
- Passed to API endpoints for manipulation
- Saved back to XML files

---

## 4. Storage Layer (`app/core/storage.py`)

### 4.1 GitStorage Class

The `GitStorage` class provides Git-based persistence with XML serialization.

#### Constructor
```python
def __init__(self, project_path: str):
    """Initialize Git storage for a project."""
```

**Responsibilities**:
- Set up project paths (artifacts directory)
- Initialize or open Git repository
- Create initial commit if new repository

#### Key Methods

##### `_init_repo()`
```python
def _init_repo(self):
    """Initialize or open Git repository."""
```

**Behavior**:
- If `.git` exists: Open existing repository
- If not: Initialize new repository with initial commit

##### `save_draft(state: ProjectState)`
```python
def save_draft(self, state: ProjectState):
    """Save project state to XML files without committing."""
```

**Process**:
1. Serialize `ProjectConfig` to `project.xml`
2. Serialize each artifact to `artifacts/{uuid}.xml`
3. Serialize `RiskMatrixArtifact`s to `risk_matrix.xml`
4. Serialize all other traces to `traces.xml`
5. Write files to disk (no Git commit)

**XML Serialization**:
- Uses `xml.etree.ElementTree` for XML generation
- UTF-8 encoding with XML declaration
- Pretty-printed for readability

##### `_save_artifact_group(key: str, artifacts: List[BaseArtifact], categories: List[str])`

**File Naming**: `artifacts/{group_name}.xml` (e.g., `requirements_user.xml`, `risk_hazards.xml`, `verification_results.xml`)

**XML Structure**:
```xml
<Artifacts type="requirement">
  <Categories>...</Categories>
  <Artifact>
    <ID>uuid</ID>
    <!-- Type is inherited from root -->
    <Title>...</Title>
    <Description>...</Description>
    <!-- Type-specific fields -->
    <Level>User</Level>
    <GroupingID>lvl_user</GroupingID>
    <ParentID>parent-uuid</ParentID>
  </Artifact>
</Artifacts>
```

##### `load_project()`
```python
def load_project(self) -> ProjectState:
    """Load project state from XML files."""
```

**Process**:
1. Parse `project.xml` → `ProjectConfig`
2. Parse `traces.xml` → `List[Trace]`
3. Parse each `artifacts/*.xml` → `BaseArtifact` (polymorphic)
4. Reconstruct `ProjectState`

**Polymorphic Deserialization**:
- Read `type` attribute from root `<Artifacts>` element
- If missing (legacy), read `<Type>` child element from each `<Artifact>`
- Instantiate appropriate subclass (Requirement, RiskHazard, etc.)
- Populate type-specific fields

##### `commit(message: str)`
```python
def commit(self, message: str):
    """Commit all changes to Git repository."""
```

**Process**:
1. Stage all files (`git add .`)
2. Create commit with provided message
3. Log commit hash

**Error Handling**: Raises exception if commit fails.

##### `get_history()`
```python
def get_history(self):
    """Get Git commit history."""
```

**Returns**: List of commits with hash, author, date, message.

##### `checkout(commit_hash: str)`
```python
def checkout(self, commit_hash: str):
    """Restore project to a previous commit."""
```

**Warning**: Destructive operation, overwrites current state.

### 4.2 XML Schema Design

#### Project Configuration
```xml
<?xml version="1.0" encoding="utf-8"?>
<ProjectConfig>
  <Name>ProjectName</Name>
  <Levels>
    <Level>
      <ID>user-level-id</ID>
      <Name>User Needs</Name>
      <Description>High-level user requirements</Description>
      <ParentID></ParentID>
    </Level>
    <Level>
      <ID>system-level-id</ID>
      <Name>System Requirements</Name>
      <Description>Detailed system specifications</Description>
      <ParentID>user-level-id</ParentID>
    </Level>
  </Levels>
  <Categories>
    <!-- Example category structure -->
    <Category name="Functional">
      <Item>Performance</Item>
      <Item>Security</Item>
    </Category>
  </Categories>
  <Settings>
    <!-- Project-specific settings -->
  </Settings>
  <RiskMatrix>
    <!-- Risk matrix configuration -->
  </RiskMatrix>
</ProjectConfig>
```

#### Traces
```xml
<?xml version="1.0" encoding="utf-8"?>
<Traces>
  <Trace>
    <SourceID>uuid-1</SourceID>
    <TargetID>uuid-2</TargetID>
    <Type>verifies</Type>
    <Description>Optional description</Description>
  </Trace>
</Traces>
```

#### Artifact Group (Requirement Example)
```xml
<?xml version="1.0" encoding="utf-8"?>
<Artifacts type="requirement">
  <Artifact>
    <ID>uuid</ID>
    <Title>System shall respond within 2 seconds</Title>
    <Description>Performance requirement for API</Description>
    <LevelID>performance-level-id</LevelID>
    <ParentID>parent-uuid</ParentID>
  </Artifact>
</Artifacts>
```

---

## 5. API Endpoints

### 5.1 Projects API (`app/api/projects.py`)

#### List Projects
```http
GET /api/projects/
```

**Response**: `List[str]` - Array of project names

**Implementation**:
```python
@router.get("/", response_model=List[str])
def list_projects():
    # List directories in PROJECTS_ROOT
    # Return directory names
```

**Error Handling**:
- Returns empty list if projects directory doesn't exist
- Returns 500 if filesystem error occurs

#### Create Project
```http
POST /api/projects/
Content-Type: application/json

{
  "name": "MyProject",
  "levels": [
    {"id": "user", "name": "User Needs", "description": "User-facing requirements", "parent_id": null},
    {"id": "system", "name": "System Requirements", "description": "System-level specifications", "parent_id": "user"}
  ],
  "categories": {},
  "settings": {},
  "risk_matrix": {}
}
```

**Response**: `ProjectConfig` - Created project configuration

**Validation**:
- Name: 1-100 characters, alphanumeric + underscores/hyphens
- Name must be unique (no existing project with same name)

**Implementation**:
```python
@router.post("/", response_model=ProjectConfig)
def create_project(config: ProjectConfig):
    # Validate project name
    # Check if project already exists
    # Create project directory
    # Initialize GitStorage
    # Create initial ProjectState
    # Save and commit
```

**Error Handling**:
- 400: Invalid project name or duplicate name
- 500: Filesystem or Git error

#### Get Project
```http
GET /api/projects/{name}
```

**Response**: `ProjectState` - Complete project state

**Implementation**:
```python
@router.get("/{name}", response_model=ProjectState)
def get_project(name: str):
    # Check if project exists
    # Load project via GitStorage
    # Return ProjectState
```

**Error Handling**:
- 404: Project not found
- 500: Load error

### 5.2 Artifacts API (`app/api/artifacts.py`)

#### Create Artifact
```http
POST /api/artifacts/{project_name}/artifacts
Content-Type: application/json

{
  "type": "requirement",
  "title": "User shall be able to login",
  "level": "User",
  "parent_id": null
}
```

**Response**: `BaseArtifact` - Created artifact (polymorphic)

**Implementation**:
```python
@router.post("/{project_name}/artifacts", response_model=BaseArtifact)
def create_artifact(
    project_name: str, 
    artifact: Union[Requirement, RiskHazard, RiskCause, VerificationActivity]
):
    # Load project state
    # Validate artifact ID is unique
    # Add artifact to state
    # Save draft (no commit)
```

**Polymorphism**: Request body type determined by `type` field.

**Error Handling**:
- 400: Duplicate artifact ID
- 404: Project not found
- 500: Save error

#### Update Artifact
```http
PUT /api/artifacts/{project_name}/artifacts/{artifact_id}
Content-Type: application/json

{
  "id": "artifact-uuid",
  "type": "requirement",
  "title": "Updated title",
  ...
}
```

**Response**: `BaseArtifact` - Updated artifact

**Validation**:
- Artifact ID in URL must match ID in body
- Artifact must exist

**Implementation**:
```python
@router.put("/{project_name}/artifacts/{artifact_id}", response_model=BaseArtifact)
def update_artifact(project_name: str, artifact_id: str, artifact: ...):
    # Load project state
    # Validate artifact exists
    # Check for Renaming (ID change):
        # Validate new ID is unique
        # Update ID in state.artifacts (del old, add new)
        # Update all Traces referencing old ID (source_id or target_id)
    # Update artifact fields
    # Save draft
```

**Error Handling**:
- 400: ID mismatch
- 404: Artifact not found
- 500: Save error

#### Delete Artifact
```http
DELETE /api/artifacts/{project_name}/artifacts/{artifact_id}
```

**Response**: `{"status": "success", "traces_removed": N}`

**Cascade Behavior**: Automatically deletes all traces referencing the artifact.

**Implementation**:
```python
@router.delete("/{project_name}/artifacts/{artifact_id}")
def delete_artifact(project_name: str, artifact_id: str):
    # Load project state
    # Validate artifact exists
    # Remove artifact from state
    # Remove all traces referencing artifact
    # Save draft
```

**Error Handling**:
- 404: Artifact not found
- 500: Delete error

#### Create Trace
```http
POST /api/artifacts/{project_name}/traces
Content-Type: application/json

{
  "source_id": "uuid-1",
  "target_id": "uuid-2",
  "type": "verifies",
  "description": "Test verifies requirement"
}
```

**Response**: `Trace` - Created trace

**Validation**:
- Source and target artifacts must exist
- No duplicate traces (same source, target, and type)

**Implementation**:
```python
@router.post("/{project_name}/traces", response_model=Trace)
def create_trace(project_name: str, trace: Trace):
    # Load project state
    # Validate source and target exist
    # Check for duplicate trace
    # Add trace to state
    # Save draft
```

**Error Handling**:
- 400: Invalid artifact IDs or duplicate trace
- 404: Project not found
- 500: Save error

#### Commit Changes
```http
POST /api/artifacts/{project_name}/commit
Content-Type: application/json

{
  "message": "Added new requirements"
}
```

**Response**: `{"status": "committed", "message": "..."}`

**Validation**: Message cannot be empty.

**Implementation**:
```python
@router.post("/{project_name}/commit")
def commit_changes(project_name: str, message: str):
    # Validate message not empty
    # Get storage
    # Commit with message
```

**Error Handling**:
- 400: Empty message
- 404: Project not found
- 500: Commit error

### 5.3 AI API (`app/api/ai.py`)

#### Chat with AI
```http
POST /api/ai/chat
Content-Type: application/json

{
  "message": "How do I create a requirement?",
  "history": [
    {"role": "user", "content": "Previous message"},
    {"role": "assistant", "content": "Previous response"}
  ]
}
```

**Response**: `{"response": "AI response text"}`

**Current Implementation**: Placeholder (returns canned response).

**Planned**: Full Strands Agents integration with project context.

---

## 6. Application Entry Points

### 6.1 FastAPI Application (`app/main.py`)

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import projects, artifacts, ai

app = FastAPI(title="SEALMit API")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Vite dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(artifacts.router, prefix="/api/artifacts", tags=["artifacts"])
app.include_router(ai.router, prefix="/api/ai", tags=["ai"])
```

**Purpose**: Main FastAPI application with CORS and routing.

**Port**: 8000 (default for Uvicorn)

**Run**: `uv run uvicorn main:app --reload --port 8000`

### 6.2 ASIG Server (`runners/asig_server.py`)

**Purpose**: Serve React frontend and proxy API requests.

**Architecture**:
- Serves static files from `../../frontend/dist/`
- Proxies `/api/*` requests to FastAPI backend
- Single port (8080) for both frontend and API

**Run**: `uv run python asig_server.py`

### 6.3 Desktop Application (`runners/desktop_app.py`)

**Purpose**: Launch desktop application with PyWebView.

**Architecture**:
- Starts FastAPI server in background thread
- Opens PyWebView window pointing to localhost
- Provides native window experience

**Run**: `uv run python desktop_app.py`

---

## 7. Dependencies (`pyproject.toml`)

```toml
[project]
name = "sealmit-backend"
version = "0.1.0"
requires-python = ">=3.11"

dependencies = [
    "fastapi>=0.122.0",
    "uvicorn>=0.38.0",
    "pydantic>=2.12.5",
    "gitpython>=3.1.45",
    "pywebview>=6.1",
    "strands-agents>=1.18.0",
]
```

**Package Manager**: `uv` for fast, reliable dependency management.

**Python Version**: 3.11+ required for modern type hints.

---

## 8. Code Quality

### 8.1 Type Hints

**Requirement**: All functions must have type hints.

**Example**:
```python
def get_storage(project_name: str) -> GitStorage:
    """Get GitStorage instance for a project."""
    project_path = os.path.join(PROJECTS_ROOT, project_name)
    return GitStorage(project_path)
```

### 8.2 Linting and Formatting

**Tool**: Ruff (extremely fast Python linter and formatter)

**Configuration**: Follows PEP 8 with project-specific overrides.

**Run**: `ruff check .` and `ruff format .`

### 8.3 Type Checking

**Tool**: Pyright (static type checker)

**Run**: `pyright .`
