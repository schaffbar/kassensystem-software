# 0004 – Workshop time in `Europe/Berlin`

- **Status:** accepted
- **Date:** 23.11.2026

## Context

"Today" (for the age group and the check of the date of birth) and the time on the devices' display came from the time
zone of the JVM – that is, from the server, the Docker image or a variable `TZ`. The result depended on where the
backend runs.

## Decision

- **`Instant` is stored.**
- **"Today" and the time on the device come from the fixed zone `Europe/Berlin`** (`shared/time/WorkshopTime`), never
  from the time zone of the JVM.

## Consequences

- The behaviour does not depend on the server; `TZ` in the image or in compose is not needed.
- Every place that needs a day or a time of the workshop takes `WorkshopTime` – never `LocalDate.now()` or
  `ZoneId.systemDefault()`.
- A second workshop in another zone would turn the zone into a setting.
