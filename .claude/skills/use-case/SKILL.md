---
name: use-case
description: How the layer between controllers, jobs and aggregates of the core-pos backend is built – use cases in `use_case/` (one class per change, one `process(…)` with `@Command`, existence → cross-aggregate rules → service calls, batches, state-based lookup and orchestration), jobs in `job/` (a schedule that calls a use case), read facades in `read_facade/` (one per controller, `@Query`, views combining aggregates), their tests and ArchUnit rules. Use when adding, changing or reviewing a use case, a job or a read facade, when a change or check needs a second aggregate, when scheduling work, when deciding where logic belongs, or when a controller needs a new query.
---

Read and follow the complete shared skill at `.agents/skills/use-case/SKILL.md` (relative to the repository root).
