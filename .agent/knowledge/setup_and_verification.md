# Setup & Verification

## Prerequisites
- **Python** 3.11+
- **Node.js** 18+
- **uv** (Install via `pip install uv` or `curl -LsSf https://astral.sh/uv/install.sh | sh`)
- **Git**

## Backend Setup
1.  `cd backend`
2.  `uv sync`
3.  Run Dev Server: `uv run uvicorn main:app --reload --port 8000`
    *   OR run ASIG: `uv run python asig_server.py`
    *   OR run Desktop: `uv run python desktop_app.py`

## Frontend Setup
1.  `cd frontend`
2.  `npm install`
3.  `npm run dev` (Available at localhost:5173)
4.  Build: `npm run build`

## Verification Scripts
Run from project root:
- `python verify_backend.py` (API Smoke Test)
- `python verify_asig.py` (ASIG Server Test)
- `python verify_ai.py` (AI Integration Test)
