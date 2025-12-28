# Troubleshooting

## Frontend
- **Not Building**: `rm -rf node_modules package-lock.json` -> `npm install` -> `npm run build`.
- **CORS**: Check `main.py` CORS config. Ensure dev server is port 5173.

## Backend
- **Not Starting**: `uv sync --reinstall`.
- **Git Issues**: Check `projects_data/` permissions. Confirm each project has `.git`.
