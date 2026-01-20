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

### 3.2 Core Models

#### GenericArtifact
```python
class GenericArtifact(BaseModel):
    type: str  # References a defined ArtifactType in ProjectConfig
    fields: Dict[str, Any] = Field(default_factory=dict)  # All artifact data
    model_config = ConfigDict(extra="allow")
```

**Purpose**: A universal wrapper for all project artifacts. All artifact data including `id`, `title`, `description` are stored in the `fields` dictionary.

**Validation**: Validation is deferred to runtime checks against the `ProjectConfig`:
- Required fields are determined by field definitions (required unless `optional: true`)
- `unique: true` fields must have unique values across artifacts of the same type
- `select` type fields must have valid options

**XML Storage Format**:
```xml
<Artifact>
  <id>artifact-uuid</id>
  <title>Artifact Title</title>
  <description>Description text</description>
  <!-- Additional fields from definition -->
  <level>User</level>
</Artifact>
```

#### Field Definition Schema

Field definitions in `ProjectConfig.definitions` now use separate attributes:

| Attribute | Type | Description |
|-----------|------|-------------|
| `type` | string | UI control type: `text`, `multiline_text`, `select`, `trace_outgoing`, `trace_incoming` |
| `unique` | boolean | If `true`, field value must be unique across artifacts of same type. Forces required. |
| `optional` | boolean | If `true`, field is not required. UI shows expandable button. |
| `title` | string | Display label for the field |
| `options` | array | For `select` type: list of valid options |
| `prefix` | string | For unique ID fields: auto-generated ID prefix |
| `target` | string | For `trace_outgoing`: artifact type to link to |
| `source` | string | For `trace_incoming`: artifact type that links to this |
| `edge_type` | string | For trace fields: the trace relationship type |

**Example**:
```json
{
  "id": { "unique": true, "title": "ID", "prefix": "REQ" },
  "title": { "type": "text", "title": "Title" },
  "notes": { "type": "multiline_text", "optional": true, "title": "Notes" },
  "severity": { "type": "select", "options": ["Low", "Medium", "High"] }
}
```

#### ProjectConfig
```python
class ProjectConfig(BaseModel):
    name: str
    definitions: Dict[str, Dict]  # Schema definitions for artifacts
    project_navigation: Dict[str, Any]  # Menu structure
    settings: Dict[str, Any]  # Global settings
```

**Purpose**: Represents the loaded state of `project.json`. See [PROJECT_CONFIGURATION.md](PROJECT_CONFIGURATION.md) for full schema details.

**Project Navigation**:
- Items can specify a `view` property: `"table"` or `"list"` (default: "list").
- This allows flexible presentation of artifact collections.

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
1. Serialize `ProjectConfig` to `project.json`
2. Serialize traces to `traces.xml`
3. For each artifact type in `state.artifacts`:
   - Save to `artifacts/{type}.xml`
4. Write files to disk (no Git commit)

**XML Serialization**:
- Uses `xml.etree.ElementTree` for XML generation
- UTF-8 encoding with XML declaration
- Pretty-printed for readability

##### `_save_artifact_group(artifact_type: str, artifacts: List[GenericArtifact])`

**File Naming**: `artifacts/{artifact_type}.xml` (e.g., `requirement_user.xml`, `risk_hazard.xml`)

**XML Structure**:
```xml
<Artifacts type="requirement_user">
  <Artifact>
    <id>REQ-001</id>
    <title>User Login</title>
    <description>User shall be able to log in</description>
    <!-- All fields from artifact.fields dict -->
  </Artifact>
</Artifacts>
```

##### `load_project()`
```python
def load_project(self) -> ProjectState:
    """Load project state from XML files."""
```

**Process**:
1. Parse `project.json` → `ProjectConfig`
2. Parse `traces.xml` → `List[Trace]`
3. For each `artifacts/*.xml`:
   - Read `type` attribute from root element
   - Initialize `artifacts[type] = {}` dict
   - Parse each artifact using primary key from config
4. Return `ProjectState(config, artifacts, traces)`

**Primary Key Resolution**:
- Gets `primary` field from artifact definition (defaults to "id")
- Uses primary key as dict key: `artifacts[type][primary_key_value] = artifact`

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

#### List Templates
```http
GET /api/projects/templates
```

**Response**: `List[str]` - Array of template filenames (e.g., "sample_sealm.json")

**Implementation**:
```python
@router.get("/templates", response_model=List[str])
def list_templates():
    # List .json files in TEMPLATES_ROOT
    # Return filenames
```

**Error Handling**:
- Returns empty list if templates directory doesn't exist

#### Create Project
```http
POST /api/projects/
Content-Type: application/json

{
  "name": "MyProject",
  "template": "sample_sealm.json", 
  "definitions": { ... }, // Optional override
  "settings": { ... } // Optional override
}
```

**Response**: `ProjectConfig` - Created project configuration

**Validation**:
- Name: 1-100 characters, alphanumeric + underscores/hyphens
- Name must be unique (no existing project with same name)
- If `template` provided, it must exist in `TEMPLATES_ROOT`

**Implementation**:
```python
@router.post("/", response_model=ProjectConfig)
def create_project(request: CreateProjectRequest):
    # Validate project name
    # If template provided, load and merge with overrides
    # Else use request body as config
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
    # Process Trace Fields:
        # For each field of type 'trace_outgoing':
            # Create/Update Trace(source=self, target=value, type=edge_type)
        # For each field of type 'trace_incoming':
            # Create/Update Trace(source=value, target=self, type=edge_type)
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
    # Process Trace Fields (Atomic Update):
        # Remove existing traces of specific edge_types originating from/to this artifact
        # Re-create traces based on new field values (trace_outgoing/trace_incoming)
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
