# Frontend Components

## Layout
`App` (Router) -> `Layout` -> `Header` + `Main Content` (Outlet).

## Main Views
- **ProjectList** (`/`): Home, list projects, create new.
- **ProjectDashboard** (`/project/:name`): Wrapper for project views.
  - **GenericArtifactView**: Reusable view for artifact lists/tables.
    - Configurable view modes: List (default) or Table.
    - **List View**: Cards with left-sidebar actions (Edit/Delete) and combined ID/Title header.
  - **RequirementsView**: Hierarchical tree, crud requirements.
  - **RiskView**: Matrix, hazards, causes.
  - **VerificationView**: Activities, results.
- **Assistant**: AI chat interface.

## Key Components
- **Layout**: Shell with nav & AI assistant.
- **Assistant**: Floating chat interface.
