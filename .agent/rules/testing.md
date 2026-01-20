---
trigger: always_on
description: Enforce testing strategy
---

# Testing Strategy (CRITICAL)

- Always update or add integrations tests where possible.
- **NO Unit Tests**: Explicitly exclude unit testing.
- **Backend Integration**: Use `uv run pytest tests/integration/`. Focus on API contract, data persistence, and error handling.
- **Frontend Integration**: Use `npx vitest run`. Focus on design compliance, routing, and data flow.
- **E2E Testing**: Dynamic, on-demand testing only (AI-driven or manual).
- **Execution**: Always use non-interactive commands (e.g., `npx vitest run` instead of `npm test`).