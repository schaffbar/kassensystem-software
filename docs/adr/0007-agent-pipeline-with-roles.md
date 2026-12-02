# 0007 – Agent pipeline with roles

- **Status:** accepted
- **Date:** 23.11.2026, amended 24.11.2026 and after the pilots 28.11.2026

## Context

Tasks are meant to run with agents from the requirement to the pull request. The choice was one agent per topic (a
rule agent, say) or a few roles along the way. Every handover between agents loses knowledge, and the most valuable
moments of the redesign were decisions (the banner despite WS-5, the loan tag filter, the deletion concept) – no agent
may take those alone.

## Decision

- **Roles instead of one agent per topic:** `spec`, `implement-backend`, `implement-portal`, `verify`, `review`
  (`.claude/agents/`). The knowledge is in the skills, several roles use the same ones (ADR 0008); a business rule is
  built with the skill `business-rule`.
- **Backend and portal separate:** one role each, with its own skills, checks and folders and a smaller context – at
  the price of one more handover. The portal builds after the backend, against the contract of the spec and the
  backend's report.
- **Handover in one file per task:** `docs/specs/<kurzname>.md` from `docs/specs/template.md`, each role writes its
  section; what a role has to know is there, not in the chat. Deleted after the merge.
- **Piotr makes the decisions:** a role puts open points as a question and stops instead of guessing; only Piotr
  releases a spec.
- **The main session leads:** a subagent cannot start a subagent – the main session calls the roles one after the
  other, puts the questions to Piotr and writes only what belongs to no role (skill `pipeline`). A finding is fixed by
  the role that wrote the code.

## Consequences

- Three pilots (24.–28.11.2026: a rule, a feature, backend only) went through; the handover through the file held
  where everything was in the file – a hint that was only in the chat got lost.
- 3–9 min and 120–240 k tokens per role; a task with all roles about 0.9 M tokens.
- The rules of the main session are in the skill `pipeline`, those of the roles in their definitions; the way to the
  GitHub Action is open (`docs/tasks.md`, "Agenten-Pipeline").
