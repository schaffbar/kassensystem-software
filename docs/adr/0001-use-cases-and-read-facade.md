# 0001 – Changes through use cases, queries through the read facade

- **Status:** accepted
- **Date:** 13.11.2026, amended 15.11.2026

## Context

A rule that needs a second aggregate ("a reader with a tool cannot be deleted") needs a place between controller and
service. If a controller calls a service one time and a use case the next, the controller has to be rebuilt for every
new rule first – and agents copy what they find in the code, two patterns for the same thing as well.

## Decision

- **Every change goes through a use case** (`use_case/`), even one that only forwards to a service.
- **Every query of a controller goes through its read facade** (`read_facade/`, named after the controller) – one per
  controller.
- A controller knows no services and no repositories.

## Consequences

- A rule with a second aggregate goes into the use case that is already there – no rebuilding of the controller.
- Every controller looks the same; the pattern is unambiguous for humans and agents.
- More classes: a use case that only forwards has one path and no test of its own.
- The rules in detail: skills `backend-use-case` and `backend-rest-api`.
