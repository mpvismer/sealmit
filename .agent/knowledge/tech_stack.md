# Technology Stack

## Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| **Python** | ≥3.11 | Primary backend language |
| **FastAPI** | ≥0.122.0 | Web framework and API server |
| **Pydantic** | ≥2.12.5 | Data validation and models |
| **GitPython** | ≥3.1.45 | Git repository management |
| **Uvicorn** | ≥0.38.0 | ASGI server |
| **PyWebView** | ≥6.1 | Desktop application wrapper |
| **Strands Agents** | ≥1.18.0 | AI assistant integration |
| **uv** | - | Python package manager |
| **Ruff** | - | Linter and formatter |
| **Pyright** | - | Static type checking |

### Planned Backend Additions
- **Qdrant/Chroma**: Vector database for RAG
- **Celery/RQ**: Background task queue
- **Authlib**: OAuth authentication
- **Jinja2**: Template engine for exports
- **WeasyPrint**: PDF generation

## Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| **React** | ^19.2.0 | UI framework |
| **React Router** | ^7.9.6 | Client-side routing |
| **Vite** | ^7.2.4 | Build tool and dev server |
| **ESLint** | ^9.39.1 | Code linting |

## Storage
- **Format**: XML files for all project data
- **Version Control**: Git repository per project
- **Structure**: 
  - `project.xml` - Project configuration
  - `traces.xml` - Traceability links
  - `artifacts/*.xml` - Individual artifact files
