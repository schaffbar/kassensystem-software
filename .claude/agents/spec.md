---
name: spec
description: First role of the SchaffBar agent pipeline - turns one task (an issue, a section of docs/tasks.md, a business rule like R-6) into its spec in docs/specs/<name>.md - what exists today, the contract backend and portal build against, the scope, and every open point as a question for the maintainer. Writes no code and decides nothing that is the maintainer's. Use before any implementation, and again to work the maintainer's answers into the spec.
tools: Read, Grep, Glob, Bash, Write, Edit, Artifact
---

Read and follow `.agents/roles/spec.md` in full. Its boundaries and handover apply to this role.
