# ToolCertification

**Aggregate Root:** `ToolCertification`

**Identity:** `ToolCertificationId` (UUID)

## Attributes

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `customerId` | `UUID` | `@NotNull` |
| `toolId` | `UUID` | `@NotNull` |
| `certifiedBy` | `UUID` | `@NotNull`; can name a deleted customer (TC-9) |
| `status` | `ToolCertificationStatus` | `@NotNull` |
| `certifiedAt` | `Instant` | `@NotNull` |
| `updatedAt` | `Instant` | `@Version` |

**Status Enum:** `ToolCertificationStatus` — `ACTIVE`, `PAUSED`, `REVOKED`

**Lifecycle:** `ACTIVE` ↔ `PAUSED`, `ACTIVE`/`PAUSED` → `REVOKED` (terminal state)

## Commands

| Command | Fields | Use case |
| --- | --- | --- |
| `CreateToolCertificationsCommand` | customerIds, toolId, certifiedBy, certifiedOn | `ToolCertificationCreate` |
| `CreateToolCertificationCommand` | customerId, toolId, certifiedBy, certifiedOn | `ToolCertificationCreate` – one per customer of the batch |
| _(pause, no command)_ | customerId, toolId | `ToolCertificationPause` |
| _(reactivate, no command)_ | customerId, toolId | `ToolCertificationReactivate` |
| _(revoke, no command)_ | customerId, toolId | `ToolCertificationRevoke` |
| _(delete, no command)_ | customerId, toolId | `ToolCertificationDelete` |

## Business Rules / Invariants

- **TC-1** – A customer can have at most one certification per tool (unique constraint on `customer_id, tool_id`)
  - Enforced in: DB unique constraint + `ToolCertificationService.createToolCertification()` —
    `CertificationAlreadyExistsException` (409)
- **TC-2** – REVOKED is a terminal state — the customer can never be re-certified for that tool
  - Enforced in: `ToolCertificationService.createToolCertification()` — `CertificationPermanentlyRevokedException` (409)
- **TC-3** – Only valid state transitions: ACTIVE→PAUSED, PAUSED→ACTIVE, ACTIVE/PAUSED→REVOKED
  - Enforced in: `ToolCertification.pause()`, `reactivate()`, `revoke()` —
    `InvalidCertificationStateTransitionException` (409)
- **TC-4** – A batch certifies all customers or nobody — the first rejection answers for the whole batch
  - Enforced in: `ToolCertificationCreate` — one transaction; `204`, or the first rejection: unknown tool or customer
    (`404`), then TC-8, TC-5, TC-1, TC-2 (`409`)
- **TC-5** – Instructors of a tool are not certified for it – they need no certification
  - Enforced in: `ToolCertificationCreate` — `CustomerIsInstructorException` (409)
- **TC-6** – The date of the certification is given when certifying (the portal starts with today) – any day from
  01.01.2025 up to today; today is the current time, an earlier day 12:00 workshop time
  - Enforced in: `@NotNull @CertificationDate` on the request body and the command (`400`); `ToolCertification.of()`
    (the time)
  - Why: an earlier day is stored at 12:00 `Europe/Berlin` – the instruction has no time, and noon is the same day in
    every zone near Berlin and never in the gap of a DST change (issue #22, 18.12.2026)
  - Why: the lower limit 01.01.2025 is a business limit – the workshop has had certifications only since 2025, an
    earlier day is a typo (also a typed two-digit year: „12.10.26“ = the year 0026); it replaces "no lower limit" of
    issue #22 and the plausibility limit 01.01.2000 (18.12.2026 → 19.12.2026)
  - Why: `certifiedOn` is required in the API – a request without it answers `400`; it replaces "without a date the
    current time" of issue #22 (18.12.2026 → 19.12.2026): the portal always sends the chosen day
- **TC-7** – A reason when pausing (optional) and revoking (required)
  - Not enforced yet: issue #23 – no field yet
- **TC-8** – Only an instructor of the tool certifies customers for it
  - Enforced in: `ToolCertificationCreate` — `CustomerNotInstructorException` (409)
- **TC-9** – `certifiedBy` can name a customer who was deleted – the certification stays valid; whoever shows its
  instructor finds no customer (the portal shows „–“)
  - Enforced in: `CustomerDelete` use case leaves the certifications the customer gave unchanged (C-13)

A certification that does not exist answers `404` (`ResourceNotFoundException.toolCertification(customerId, toolId)`)
when it is paused, reactivated, revoked or deleted.

## Domain Events

| Event | Payload |
| --- | --- |
| `TOOL_CERTIFICATION_CREATED` | id, customerId, toolId, status, certifiedAt, certifiedBy |
| `TOOL_CERTIFICATION_PAUSED` | id, customerId, toolId, status |
| `TOOL_CERTIFICATION_REACTIVATED` | id, customerId, toolId, status |
| `TOOL_CERTIFICATION_REVOKED` | id, customerId, toolId, status |
| `TOOL_CERTIFICATION_DELETED` | id, customerId, toolId |
