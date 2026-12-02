# 0002 – Every database change creates an event, the outbox is the change log

- **Status:** accepted
- **Date:** 16.11.2026, amended 22.11.2026

## Context

The services write an event for their changes into the outbox table (`OutboxEventStore`). The history of a tag
assignment (`RfidTagAssignmentHistory`) was written without an event – a shortcut, not an intention. There is no
consumer of the events.

## Decision

- **Every change in the database creates an event**, deleting and writing an inner entity as well. The change of an
  inner entity is in the event of its aggregate.
- **The outbox stays without a relay** (22.11.2026): for now nobody reads the events; the outbox is the change log. The
  columns `processed`, `processedAt` and `owner` stay as preparation for a later consumer.

## Consequences

- Every change can be traced afterwards – who, what, when – an automatic cancellation by a job as well.
- A change without an event is a bug, not a judgement call; new use cases and jobs have to create an event.
- A later consumer (relay) can be added without changing the services.
- How events and payloads are built: skill `backend-aggregate`.
