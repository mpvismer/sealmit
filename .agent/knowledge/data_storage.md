# Data Storage Details

## XML Schema
- **Project Config** (`project.xml`): Stores name, levels, risk matrix.
- **Traces** (`traces.xml`): List of trace links (SourceID, TargetID, Type).
- **Artifacts** (`artifacts/[uuid].xml`): Individual artifact data (Type, Title, Description, Level, Attributes).

## Git Structure
Each project is a distinct Git repository in `projects_data/[project_name]/`.
- `.git/`
- `project.xml`
- `traces.xml`
- `artifacts/*.xml`

## Storage Layer (`storage.py`)
Handles Git init, reading/writing XMLs, committing changes, and retrieving history/checkouts.
