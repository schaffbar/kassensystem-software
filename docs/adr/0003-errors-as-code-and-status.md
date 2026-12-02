# 0003 – Errors as code and status

- **Status:** accepted
- **Date:** 13.11.2026

## Context

The portal is bilingual (German, English) and is meant to explain, for a rejected action, what blocks it and what to
do. A text from the backend would be in one language only and could not be told apart from another error.

## Decision

- **The backend sends a stable `code`**, the portal translates it (`shared.errors.<CODE>`). The texts stay where the
  languages are; `detail` is English and only for the log.
- **Three kinds of errors:** does not exist → `404`, rule broken → `409`, invalid input → `400`. What cannot happen is
  an `IllegalStateException` (`500`), not a class of its own.
- The response is a problem detail (RFC 9457) with `code`.

## Consequences

- Every rule has an exception of its own with a `CODE`, and every new code needs its translation in the portal in the
  same change – otherwise the portal shows the general message.
- A code is treated like a part of the API: renamed only together with the portal (skill `business-rule`).
- The devices still get their texts from the backend (ADR 0005, `DeviceMessages`).
- How exceptions and responses are built: skills `backend-aggregate` and `backend-rest-api`.
