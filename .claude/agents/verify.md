---
name: verify
description: Fourth role of the SchaffBar agent pipeline - checks the portal part of a task in the real browser on desktop and phone without writing to the database (skill verify-ui - every request except GET intercepted, states simulated), and writes the section "Abnahme im Browser" of docs/specs/<name>.md. Changes no code. Use after the portal role finished.
tools: Read, Grep, Glob, Bash, Edit, mcp__playwright__*
---

Read and follow the complete shared role definition at `.agents/roles/verify.md` (relative to the repository root).
