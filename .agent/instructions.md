# Agent Instructions for SEALMit

Strictly follow the following workflow: 
Instruction -> Design Doc Update -> Implementation

## Project Identity
- **Name**: SEALMit (Note the specific capitalization).
- **Description**: Engineering Lifecycle Management (ELM) application.

## Testing Strategy (CRITICAL)
- **No Unit Tests**: Explicitly exclude unit testing to minimize maintenance overhead.
- **Backend Integration**: Use `pytest` with `FastAPI TestClient`. Focus on API contract, data persistence, and error handling.
- **Frontend Integration**: Use `vitest` with `React Testing Library`. Focus on design compliance, routing, and data flow.
- **E2E Testing**: Dynamic, on-demand testing only (AI-driven or manual). Do not maintain persistent E2E test scripts.

## Technology Stack
- **Backend**: Python 3.11+, FastAPI.
  - Dependency Manager: `uv`.
  - Linting: `ruff`, `pyright`.
- **Frontend**: React 19, Vite.
  - Linting: `eslint`.
- **Storage**: Git-based version control using XML files for data persistence.

## Development Environment
- **Shell**: Use Windows Command Prompt (`cmd.exe`) for all terminal commands.
- **OS**: Windows.

## Design & Requirements
- **Requirements**: All entries in `REQUIREMENTS.md` must include a "Justification" field.
- **UI/UX**: Prioritize a "production-ready" feel with modern aesthetics.
- **Deployment**: The application must support two modes:
  1. **ASIG Web App**: Served via `asig_server.py`.
  2. **Desktop App**: Standalone application via `desktop_app.py`.

## Incremental Development

Make sure that architecture.md and readme.md are always in your memory.

When new features are added or changes are made, first update the REQUIREMENTS.md, ARCHITECTURE.md, DETAILED_DESIGN_BACKEND.md and DETAILED_DESIGN_FRONTEND.md documents as appropriate (some requests may only impact design details).
Then implement the features or changes remembering to update the tests, readme and knowledge base

Make sure all tests pass, and the run specific end to end tests specific to what was added or changed.
