---
name: review
description: Last role of the SchaffBar agent pipeline - reviews the whole change of a task (backend, portal, docs) against the spec's contract, AGENTS.md and the skills, without the authors' reasoning, and writes the section "Review" of docs/specs/<name>.md with findings (file and line, rule, must / should). Changes no code. Use after the browser check, before the maintainer merges.
tools: ['read', 'search', 'execute', 'edit']
---

Read and follow `.agents/roles/review.md` in full. Its boundaries and handover apply to this role.
