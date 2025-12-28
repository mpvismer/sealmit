---
description: Start ASIG server (Combined Backend + Frontend)
---

1. Build frontend
2. Start ASIG server

```bash
cd frontend
npm run build
cd ../backend
uv run python runners/asig_server.py
```