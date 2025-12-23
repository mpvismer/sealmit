---
description: Start development environment (Backend API + Frontend Dev Server)
---

1. Start backend API
2. Start frontend dev server

> [!NOTE]
> You will need to run these in separate terminals or background processes.

```bash
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

```bash
cd frontend
npm run dev
```
