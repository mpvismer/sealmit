# API Documentation

## Base URL
- **Development**: `http://localhost:8000`
- **ASIG Server**: `http://localhost:8080`

## Projects API (`/api/projects`)
- `GET /`: List project names
- `POST /`: Create project (Input: `name`, `levels`, `risk_matrix` -> Output: `ProjectConfig`)
- `GET /{name}`: Get complete `ProjectState`

## Artifacts API (`/api/artifacts`)
- `POST /{project}/artifacts`: Create artifact (Input: params -> Output: `BaseArtifact`)
- `PUT /{project}/artifacts/{id}`: Update artifact
- `DELETE /{project}/artifacts/{id}`: Delete artifact
- `POST /{project}/traces`: Create trace (Input: `source_id`, `target_id`, `type`)
- `POST /{project}/commit`: Commit changes (Input: `message`)

## AI API (`/api/ai`)
- `POST /chat`: Chat with AI Assistant
