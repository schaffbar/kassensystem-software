---
name: rest-api
description: How the HTTP side of the core-pos backend is built and answers – REST controllers in `domain/<aggregate>/web/` and `web/<object>/` (paths, methods, status codes, value objects as path variables and request parameters, one endpoint = one query or one command), the `*ApiModel` (MapStruct mapper, `…ApiDto` responses with ids as strings, `…RequestBody` requests with value objects, nullability as the contract with the portal), the error answers (`ResourceNotFoundException` → 404, `BusinessRuleViolationException` → 409 with its `code`, format errors → 400, bugs → 500 – `ApiExceptionHandler`, `ProblemDetail`, the translation in the portal), and the device endpoints in `web/device/` (the firmware's contract, `*Response` records and `DeviceMessages`). Use when adding or changing an endpoint, a request or response field, a status code or an error code, when an exception has to reach the portal or a device, when a device answer changes, or when reviewing a controller or an API model.
---

Read and follow the complete shared skill at `.agents/skills/rest-api/SKILL.md` (relative to the repository root).
