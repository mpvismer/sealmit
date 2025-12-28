# Frontend Components

## Layout
`App` (Router) -> `Layout` -> `Header` + `Main Content` (Outlet).

## Main Views
- **ProjectList** (`/`): Home, list projects, create new.
- **ProjectDashboard** (`/project/:name`): Wrapper for project views.
  - **RequirementsView**: Hierarchical tree, crud requirements.
  - **RiskView**: Matrix, hazards, causes.
  - **VerificationView**: Activities, results.
- **Assistant**: AI chat interface.

## Key Components
- **Layout**: Shell with nav & AI assistant.
- **Assistant**: Floating chat interface.
