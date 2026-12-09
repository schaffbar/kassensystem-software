---
name: verify
description: Fourth role of the SchaffBar agent pipeline - checks the portal part of a task in the real browser on desktop and phone without writing to the database (skill portal-verify-ui - every request except GET intercepted, states simulated), and writes the section "Browser check" of docs/specs/<name>.md. Changes no code. Use after the portal role finished.
tools: Read, Grep, Glob, Bash, Edit, mcp__playwright__*
---

Read and follow `.agents/roles/verify.md` in full. Its boundaries and handover apply to this role.
