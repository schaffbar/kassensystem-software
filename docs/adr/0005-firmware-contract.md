# 0005 – The contract with the firmware stays

- **Status:** accepted
- **Date:** 13.11.2026

## Context

The RFID readers (gate keeper, switch box, counter) talk to the backend through endpoints of their own (`/device/…`).
Their firmware is deployed and cannot be changed in the same step as the backend. The device API therefore does not
follow the rules of the rest of the API (ADR 0003).

## Decision

- **The contract with the firmware stays:** field names, German texts for the display, always `200` – also for a
  rejected action.
- **The logic lives in use cases** as for every change (ADR 0001); the `DeviceController` only translates.
- Where that does not fit, it is decided at the single endpoint (example: the switch box without a tool, R-8, is
  checked by the controller for now).

## Consequences

- A rule that can hit a device needs, besides its code, a text in `DeviceMessages` and a device test (skill
  `backend-rest-api`).
- A changed text on the display can hit the firmware if it compares the text – check after a deploy.
- Rebuilding the device interfaces is a task of its own, together with the firmware.
