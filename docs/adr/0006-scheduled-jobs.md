# 0006 – Jobs for scheduled changes

- **Status:** accepted
- **Date:** 28.11.2026

## Context

A waiting tag request that nobody completes blocks all others (TA-3). It is meant to cancel itself after a deadline
(TA-13) – the first change in the backend that neither a human nor a device triggers. Until then there was neither
`@Scheduled` nor a place for it.

## Decision

- **A scheduled change is started by a job** in the package `job/`: a `@Component` with a `@Scheduled` method,
  `@EnableScheduling` in `SchedulingConfiguration`.
- **A job is an entry point like a controller:** it calls only use cases (ArchUnit `jobsKnowOnlyUseCases`), the logic
  and the event live there (ADR 0001, 0002).
- **The job computes the cutoff once from `Instant.now()`** and passes it to the use case – tests use a fixed cutoff,
  not the clock.
- **No ShedLock:** one backend container runs; with a second one the run would have to be locked.
- Settings of a job (the deadline) come from a record with `@ConfigurationProperties` next to the job.

## Consequences

- First job: `RfidTagAssignmentCancelExpiredJob` (TA-13).
- Tests of a job need neither waiting nor a fixed clock.
- Running at the same time as a human or a device, whoever writes first wins (`@Version`); a failed run is logged as
  an error.
- The rules in detail: `schaffbar-backend/CLAUDE.md`, skills `backend-use-case` and `backend-testing`.
