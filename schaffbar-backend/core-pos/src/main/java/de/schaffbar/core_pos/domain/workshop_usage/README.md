# WorkshopUsage

**Aggregate Root:** `WorkshopUsage`

**Identity:** `WorkshopUsageId` (UUID)

## Attributes

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `customerId` | `UUID` | `@NotNull` |
| `workshopSessionId` | `UUID` | `@NotNull` |
| `entryTime` | `Instant` | `@NotNull` |
| `exitTime` | `Instant` | optional, set on exit |
| `entrySource` | `WorkshopUsageSource` | `@NotNull`, set on entry (WU-10) |
| `exitSource` | `WorkshopUsageSource` | optional, set on exit together with `exitTime` (WU-10) |
| `updatedAt` | `Instant` | `@Version` |

## Enums

**Enum:** `WorkshopUsageSource` – where a check-in or a check-out was made (WU-10)

| Value | Purpose |
| --- | --- |
| `GATE` | with the RFID tag at a gate keeper (`GATE_KEEPER_IN` / `GATE_KEEPER_OUT`) |
| `PORTAL` | by staff in the portal |

## Commands

| Command | Fields | Use case |
| --- | --- | --- |
| `StartWorkshopUsageCommand` | customerId, workshopSessionId, entrySource | `WorkshopUsageStart` (session open or started, WU-4) |
| _(Check out, without a command)_ | customerId, exitSource | `WorkshopUsageStop` |

## Business Rules / Invariants

- **WU-1** – A customer can have at most one running (no `exitTime`) workshop usage at a time
  - Enforced in: `WorkshopUsageService.startWorkshopUsage()` — `CustomerAlreadyInWorkshopException` (409); two requests
    at the same time: partial unique index `uq_workshop_usage_running` (V9)
  - Why: the second of two requests at the same time fails with `500` – a general error at the device; accepted, it
    should hardly ever happen (decided 2026-11-22, the same for WS-1 and TU-9)
- **WU-2** – Customer must have a running usage to leave
  - Enforced in: `WorkshopUsageService.stopWorkshopUsage()` — `NoRunningWorkshopUsageFoundException` (409)
- **WU-4** – The first check-in starts the session, every later one joins the open session
  - Enforced in: `WorkshopUsageStart` use case — `WorkshopSessionService.startWorkshopSession()` only without an open
    session
- **WU-5** – Running tool usages are stopped when leaving the workshop
  - Enforced in: `WorkshopUsageStop` use case — calls `ToolUsageService.stopToolUsages()`
- **WU-7** – Billing: each workshop usage on its own, minutes rounded up, one unit per started hour; a running usage
  counts until now
  - Enforced in: `BillableDuration` (rounding), `WorkshopUsage.getBillableDuration()` /
    `getBillableDurationUntil()` (one hour), `BillingTotal.of()` (each usage on its own) in
    `WorkshopUsageService.getBillingTotal()` / `getBillingTotalUntil()`
  - Why: the workshop bills its use per started hour; every visit is rounded on its own like the tools (TU-13) – two
    visits of 20 min are 2 units (decided 2026-12-16, issue #32). The gate keeper's `UNITS` count hours too, the same
    number as at the counter (decided 2026-12-18).
- **WU-8** – Check-in and check-out happen with the RFID tag at the gate keepers (`GATE_KEEPER_IN` / `_OUT`), or by
  staff in the portal – both always at the current time, a time is never entered
  - Enforced in: `DeviceController` – `/device/card` finds the person via `DeviceReadFacade.getCustomer(rfidTagId)`;
    `WorkshopUsageController` – `PUT /workshop-usages/{customerId}/check-in` / `check-out`; both call
    `WorkshopUsageStart` / `WorkshopUsageStop`. A refusal is `STATE: END` with the message of the code in `ERROR` at
    the device, `409` with its code in the portal
  - Why: a gate out of order, a missing tag or no readers at all must not stop the workshop (decided 2026-12-13)
- **WU-9** – Checking out needs an open session – "never checked in" is told apart from "already checked out" (WU-2)
  - Enforced in: `WorkshopUsageStop` use case — `NoOpenWorkshopSessionException` (409)
- **WU-10** – A workshop usage records where its check-in and its check-out were made: `entrySource` / `exitSource` =
  `GATE` (gate keeper) or `PORTAL` (staff); `exitSource` is empty while the usage runs
  - Enforced in: `WorkshopUsageStart` / `WorkshopUsageStop` – the caller passes the source: `DeviceController` `GATE`,
    `WorkshopUsageController` `PORTAL`
  - Why: manual check-ins and check-outs must be told apart later, e.g. for analysis; usages from before are `GATE`
    (V16, decided 2026-12-20, issue #8). The events stored before carry no source and stay as written – an event
    records what was known then, nothing reads the payloads yet, and no old value breaks (decided 2026-12-20)

## Dashboard count

- “Visitors today” uses distinct `customerId` values with an entry in today's `Europe/Berlin` half-open interval.
  A customer remains uncounted as checked out while that customer has a running usage. Compatibility fields
  `totalCheckIns` and `checkedOutCheckIns` expose this meaning through `GET /api/v1/dashboard/check-ins-today`.

## Domain Events

| Event | Payload |
| --- | --- |
| `WORKSHOP_USAGE_ENTERED` | Usage snapshot |
| `WORKSHOP_USAGE_LEFT` | Usage snapshot |
