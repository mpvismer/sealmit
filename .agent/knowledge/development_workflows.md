# Development Workflows

## Creating a New Project
1.  **Via API**: POST to `/api/projects/` with `name` and `levels`.
2.  **Via UI**: Navigate to project list -> "Create Project".

## Managing Artifacts
1.  Create Artifact via API/UI.
2.  Modifications are saved as **Drafts** in XML (`projects_data/`).
3.  **Commit**: Use `/api/artifacts/{project}/commit` to save state to Git.

## Traceability
1.  Create Source and Target artifacts.
2.  POST to `/api/artifacts/{project}/traces` with `type` (satisfies, verifies, etc.).

## Deployment
1.  **ASIG Web**: Build frontend (`npm run build`), then run `uv run python asig_server.py`. Access at port 8080.
2.  **Desktop**: Build frontend, then run `uv run python desktop_app.py`.
