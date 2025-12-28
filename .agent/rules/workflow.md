---
trigger: always_on
description: Enforce the Golden Workflow
---

# The Golden Workflow

**Strictly** follow this sequence for every task:

1.  **Analyze**: 
    - Review `REQUIREMENTS.md` and `ARCHITECTURE.md`.
    - **Update** these documents immediately if the user request implies changes to requirements or architecture. Do not proceed until these are aligned.

2.  **Design**: 
    - Update `DETAILED_DESIGN_BACKEND.md` or `DETAILED_DESIGN_FRONTEND.md`.
    - These updates must reflect planned changes **before** you write any code.
    - Treat these as "living" documents that reflect the *current state*.

3.  **Implement**: 
    - Write code that exactly matches your updated design documents.
    - If you find the design needs to change during implementation, go back to step 2 and update the design doc first.

4.  **Verify**: 
    - Review all test coverage, updating existing tests as needed (based on the design), and add any new testing coverage for the design updates. 
    - Run integration tests immediately after implementation.
    - Fix failures immediately.
    - Update `docs/KNOWLEDGE_BASE.md` if key concepts or patterns have changed.