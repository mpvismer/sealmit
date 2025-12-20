---
description: Run linting for backend and frontend
---

1. Run backend linting (ruff, pyright)
2. Run frontend linting (eslint)

```bash
cd backend
// turbo
ruff check .
// turbo
pyright .
cd ../frontend
// turbo
npm run lint
```
