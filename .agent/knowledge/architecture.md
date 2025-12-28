# Architecture

## System Architecture
- **Client Layer**: Browser or Desktop App (PyWebView)
- **Application Layer**: ASIG Server (`asig_server.py`), API (`main.py`), Frontend (Vite Build)
- **Business Logic**: Projects API, Artifacts API, AI API, Data Models
- **Data Layer**: Git Storage (`storage.py`), Git Repository, XML Files

## Trace Types
| Trace Type | Description |
|------------|-------------|
| **SATISFIES** | A design/implementation satisfies a requirement |
| **VERIFIES** | A verification activity verifies a requirement/design |
| **MITIGATES** | A requirement mitigates a risk (Hazard or Cause) |
| **CAUSES** | A cause leads to a hazard |
| **EXECUTES** | A verification result executes a verification activity |

## Artifact Types
| Artifact Type | Description | Key Fields |
|---------------|-------------|------------|
| **REQUIREMENT** | System requirement at any level | level, parent_id |
| **RISK_HAZARD** | Identified hazardous situation | severity, hazard_type, notes |
| **RISK_CAUSE** | Cause of a risk/hazard | probability, notes |
| **VERIFICATION_ACTIVITY** | Test, analysis, or review | method, procedure, setup, configuration |
| **VERIFICATION_RESULT** | Execution result of an activity | verdict, evidence, executed_at |
