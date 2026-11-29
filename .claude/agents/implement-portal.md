---
name: implement-portal
description: Third role of the SchaffBar agent pipeline - implements the portal part of a released spec in docs/specs/<name>.md after the backend (API layer, feature model and store, pages and dialogs, translations de/en, specs) following the portal skills, runs npm run check and writes the section "Bericht Portal". Changes nothing in the backend. Use after the backend role finished, or for a spec without a backend part.
tools: Read, Grep, Glob, Bash, Write, Edit
---

Read and follow the complete shared role definition at `.agents/roles/implement-portal.md` (relative to the repository root).
