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
| `updatedAt` | `Instant` | `@Version` |

## Commands

| Command | Fields | Use case |
| --- | --- | --- |
| _(Check in, without a command)_ | customerId, workshopSessionId | `WorkshopUsageStart` |
| _(Check out, without a command)_ | customerId | `WorkshopUsageStop` |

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
- **WU-8** – Check-in and check-out happen with the RFID tag at the gate keepers (`GATE_KEEPER_IN` / `_OUT`)
  - Enforced in: `DeviceController` – `/device/card` finds the person via `DeviceReadFacade.getCustomer(rfidTagId)` and
    calls `WorkshopUsageStart` / `WorkshopUsageStop`; a refusal is `STATE: END` with the message of the code in `ERROR`
- **WU-9** – Checking out needs an open session – "never checked in" is told apart from "already checked out" (WU-2)
  - Enforced in: `WorkshopUsageStop` use case — `NoOpenWorkshopSessionException` (409)

## Dashboard count

- “Visitors today” uses distinct `customerId` values with an entry in today's `Europe/Berlin` half-open interval.
  A customer remains uncounted as checked out while that customer has a running usage. Compatibility fields
  `totalCheckIns` and `checkedOutCheckIns` expose this meaning through `GET /api/v1/dashboard/check-ins-today`.

## Domain Events

| Event | Payload |
| --- | --- |
| `WORKSHOP_USAGE_ENTERED` | Usage snapshot |
| `WORKSHOP_USAGE_LEFT` | Usage snapshot |
