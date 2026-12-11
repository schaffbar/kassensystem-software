# RfidTagAssignment

**Aggregate Root:** `RfidTagAssignment`

**Inner entity:** `RfidTagAssignmentHistory` – one entry per finished assignment, written by the unassignment; read
through `GET /api/v1/rfid-tag-assignments/history` (a sub-path of the aggregate)

**Identity:** `RfidTagAssignmentId` (UUID)

## Attributes

### Aggregate root `RfidTagAssignment`

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `customerId` | `UUID` | `@NotNull`, `@Column(unique = true)` |
| `assignmentType` | `RfidTagAssignmentType` | `@NotNull` (`FIXED` or `TEMPORARY`) |
| `status` | `RfidTagAssignmentStatus` | `@NotNull` (`WAITING_FOR_ASSIGNMENT` or `ASSIGNED`) |
| `rfidTagId` | `String` | `@Column(unique = true)`, set upon assignment |
| `assignmentDate` | `Instant` | set upon assignment |
| `requestedAt` | `Instant` | `@NotNull`, set on request (TA-13) |
| `updatedAt` | `Instant` | `@Version` |

`requestedAt` of rows older than `V10` is their `updatedAt` – the time of the request for a waiting one, the time of
the assignment for an assigned one.

**Lifecycle:** `WAITING_FOR_ASSIGNMENT` → `ASSIGNED` → _(deleted on unassign, history entry written)_;
`WAITING_FOR_ASSIGNMENT` → _(deleted on cancel, no history)_; `WAITING_FOR_ASSIGNMENT` → _(deleted after the
timeout, no history)_

### Inner entity `RfidTagAssignmentHistory`

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | PK, not visible outside |
| `customerId` | `UUID` | `@NotNull` |
| `rfidTagId` | `String` | `@NotNull` |
| `assignmentType` | `RfidTagAssignmentType` | `@NotNull` |
| `assignmentDate` | `Instant` | `@NotNull`, `@Past` |
| `unassignmentDate` | `Instant` | `@NotNull`, `@PastOrPresent` |
| `updatedAt` | `Instant` | `@Version` |

## Commands

No command records – each change takes one or two values:

| Operation | Service command | Input | Use case |
| --- | --- | --- | --- |
| Request assignment | `requestRfidTagAssignment` | customerId, assignmentType | `RfidTagAssignmentRequest` |
| Assign RFID tag | `assignRfidTag` | rfidTagId | `RfidTagAssignmentAssignRfidTag` |
| Unassign | `unassignRfidTag` | customerId | `RfidTagAssignmentUnassignRfidTag` |
| Cancel request | `cancelRfidTagAssignment` | customerId | `RfidTagAssignmentCancel`, `CustomerDelete` (C-4) |
| Cancel expired request | `cancelExpiredRfidTagAssignment` | requestedBefore | `RfidTagAssignmentCancelExpired` |

## Business Rules / Invariants

- **TA-1** – A customer can have at most one RFID tag assignment (waiting or assigned)
  - Enforced in: `RfidTagAssignmentService.requestRfidTagAssignment()` (`CustomerHasRfidTagAssignmentException`, `409`),
    unique `customerId`
- **TA-2** – An RFID tag can be assigned to at most one customer
  - Enforced in: `RfidTagAssignmentService.assignRfidTag()` (`RfidTagAlreadyAssignedException`, `409`), unique
    `rfidTagId`
- **TA-3** – Only one request (`WAITING_FOR_ASSIGNMENT`) may wait at a time – in the whole workshop
  - Enforced in: `RfidTagAssignmentService.requestRfidTagAssignment()` (`RfidTagAssignmentAlreadyWaitingException`,
    `409`)
- **TA-4** – A tag is assigned only to the waiting request; without one the tag is rejected
  - Enforced in: `RfidTagAssignmentService.assignRfidTag()` finds the waiting request
    (`NoRfidTagAssignmentWaitingException`, `409`); the entity guards against a bug
- **TA-5** – Only an `ASSIGNED` assignment can be unassigned
  - Enforced in: `RfidTagAssignmentService.unassignRfidTag()` finds the assigned one (`NoRfidTagAssignedException`,
    `409`), used by `RfidTagAssignmentUnassignRfidTag` (`PUT /rfid-tag-assignments/{customerId}/unassign`); the
    entity guards against a bug
- **TA-6** – Unassigning deletes the assignment and writes its history entry – one change, one event
  - Enforced in: `RfidTagAssignmentService.unassignRfidTag()`; `RFID_TAG_UNASSIGNED` carries the history entry
- **TA-7** – Customer must exist before requesting assignment
  - Enforced in: `RfidTagAssignmentRequest` use case (`404`)
- **TA-8** – RFID tag must exist before it can be assigned
  - Enforced in: `RfidTagAssignmentAssignRfidTag` use case (`404`)
- **TA-10** – A waiting request (`WAITING_FOR_ASSIGNMENT`) can be cancelled – it is deleted without history
  - Enforced in: `RfidTagAssignmentService.cancelRfidTagAssignment()` finds the waiting request
    (`NoRfidTagAssignmentWaitingException`, `409`), used by `RfidTagAssignmentCancel`
    (`PUT /rfid-tag-assignments/{customerId}/cancel`) and `CustomerDelete`
  - Why: the counter knows the person, not the request – so the person is in the path, like
    `PUT /workshop-sessions/{customerId}/close` (decided 2026-11-25); unassigning follows the same form,
    `PUT /rfid-tag-assignments/{customerId}/unassign` (decided 2026-12-09)
- **TA-11** – History entries are never changed
  - Enforced in: `RfidTagAssignmentHistory` has no command methods
- **TA-12** – At the counter (`RFID_TAG_ASSIGNER`) an assigned tag shows its owner instead of being assigned – a waiting
  request keeps waiting
  - Enforced in: `DeviceController` – `/device/counter` (`assignRfidTagOrShowOwner`)
- **TA-13** – A waiting request (`WAITING_FOR_ASSIGNMENT`) that has waited longer than the timeout is cancelled by the
  backend – like TA-10, it is deleted without history
  - Enforced in: `RfidTagAssignmentService.cancelExpiredRfidTagAssignment()` (`requestedAt` before "now minus the
    timeout"; nothing waiting or a younger request: nothing happens, no exception), used by
    `RfidTagAssignmentCancelExpired`, triggered every minute by `RfidTagAssignmentCancelExpiredJob` (timeout
    `application.rfid-tag-assignment.waiting-timeout`, env `RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT`, default 3 minutes)
  - Why: a forgotten request blocks every other one (TA-3). It ends the same way as TA-10 – `cancel()` of the entity,
    the same event `RFID_TAG_ASSIGNMENT_CANCELLED`; what triggered it is only in the log (like C-4). With a run every
    minute a request ends 3–4 minutes after it was made; TA-3 and TA-4 do not know the timeout. When a tag is held to
    the counter at the same moment, whoever writes first wins (`@Version`): a failed run is an error in the log, a
    failed assignment shows "Unerwarteter Fehler" at the counter – accepted like two requests at the same time (WU-1).
    Closing the dialog in the portal does not cancel. Decided 2026-11-28 (10 minutes first, 3 minutes the same day);
    the job: ADR 0006

## Open Rules

Rules the portal already follows or the UI redesign plans, but the backend does not enforce yet. When one is
implemented, move it to "Business Rules / Invariants".

### Planned (not implemented yet)

- **TA-9** – Unassigning can deactivate the tag at the same time (lost tag) instead of releasing it
  - Status: New option for unassigning; needs RT-4 in `RfidTag`

## Domain Events

| Event | Payload |
| --- | --- |
| `RFID_TAG_ASSIGNMENT_REQUESTED` | id, customerId, assignmentType |
| `RFID_TAG_ASSIGNMENT_CANCELLED` | id, customerId – raised by TA-10, C-4 and TA-13 alike (the trigger is not in the event) |
| `RFID_TAG_ASSIGNED` | id, customerId, rfidTagId, assignmentDate |
| `RFID_TAG_UNASSIGNED` | id, customerId, rfidTagId, assignmentType, assignmentDate, unassignmentDate (the history entry) |
