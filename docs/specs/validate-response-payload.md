# The backend validates every response of the portal API against its `…ApiDto` before it is sent

<!--
Handover file of the agent pipeline (skill `pipeline`, ADR 0007): one file per task, created by the role spec as
a copy of this template – docs/specs/<name>.md, the name in English kebab-case (r6-reader-names-unique.md). It lives
on the task's branch and is deleted after the merge.

- Each role writes only its own section; it reads the sections before it but does not change them.
- What a role has to know is in this file – not in the chat history.
- A question that comes up only later (the backend finds a contradiction to the spec) goes under "Open questions" in
  the role's own section – and the role stops instead of guessing.
- Only the maintainer answers questions and releases.
- The comments of this template may stay.
-->

- **Source:** issue #33 "Antworten des Backends zur Laufzeit validieren" (labels `enhancement`, `backend`, `global`,
  `prio: high`, `technical`); no artboard – no visible change
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

The backend checks what comes in (request bodies, parameters) with Bean Validation, but not what it sends back. A
response that breaks the contract with the portal – a required field `null`, an empty id – is only noticed in the
portal: zod rejects it and the page shows "Die Daten konnten nicht geladen werden", so the bug is searched in the
portal although it is in the backend. From now on the backend checks every response of the portal API against the
annotations of its `…ApiDto` before sending it; a violation answers `500` and is logged with endpoint, field and value,
so the cause is found in the backend log at once.

### Today

- **The annotations exist on every `…ApiDto` already** and match the portal's zod schemas field by field (nullability
  checked for all 14 records against `schaffbar-portal/src/app/shared/api/*/*.api-model.ts`; no mismatch). The
  records, all in `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`:
  - `domain/customer/web/CustomerApiModel.java` – `CustomerApiDto`, nested `CustomerAddressApiDto address`
    (`@NotNull`, **no `@Valid`**);
  - `domain/rfid_reader/web/RfidReaderApiModel.java` – `RfidReaderApiDto`;
  - `domain/rfid_tag/web/RfidTagApiModel.java` – `RfidTagApiDto`;
  - `domain/rfid_tag_assignment/web/RfidTagAssignmentApiModel.java` – `RfidTagAssignmentApiDto`,
    `RfidTagAssignmentHistoryApiDto` (the portal has no schema for the history; it is not read there);
  - `domain/tool/web/ToolApiModel.java` – `ToolApiDto`, `@NotNull Set<String> instructors` (elements unconstrained);
  - `domain/tool_certification/web/ToolCertificationApiModel.java` – `ToolCertificationApiDto`;
  - `domain/workshop_session/web/WorkshopSessionApiModel.java` – `WorkshopSessionApiDto` with
    `@NotNull List<WorkshopUsageApiDto> workshopUsages` and `@NotNull List<ToolUsageSummaryApiDto> toolUsageSummaries`,
    `ToolUsageSummaryApiDto` with `@NotNull List<ToolUsageDetailApiDto> usages` – **no `@Valid` on any of the three
    lists**; `WorkshopUsageApiDto` and `ToolUsageDetailApiDto` carry `@PastOrPresent` on their times and
    **`@Positive Long durationInMinutes`, `@Positive Long unitsUsed`**;
  - `web/dashboard/DashboardApiModel.java` – `ActiveWorkshopUserApiDto` (`@NotNull @PastOrPresent Instant entryTime`),
    `ActiveToolUsageApiDto`.
- **Nothing checks them at runtime.** The controllers are `@Validated`, which checks parameters only; no read facade
  validates its return value (`@Valid` only on parameters, e.g. `read_facade/WorkshopSessionReadFacade.java:51`). The
  constraints on the views (`WorkshopUsageViews.WorkshopUsageView`, `ToolUsageViews.ToolUsageView`,
  `OpenWorkshopSessionViews`) are not checked at runtime either.
- **Endpoints with a body** (all `GET`, all in the portal API): `GET /api/v1/customers`, `/customers/{id}`,
  `/rfid-readers` (`?macAddress=`), `/rfid-readers/{id}`, `/rfid-tags`, `/rfid-tags/{id}`, `/tools` (`?rfidReaderId=`),
  `/tools/{id}`, `/tool-certifications/{id}`, `/tool-certifications?customerId=|toolId=`, `/rfid-tag-assignments`
  (filters), `/rfid-tag-assignments/history`, `/workshop-sessions/{customerId}/open` (returns `ResponseEntity.ok(null)`
  – `200` with an empty body – when there is no open session, `WorkshopSessionController.java:36`),
  `/dashboard/active-users`, `/dashboard/active-tools`. Nine return a `List<…ApiDto>`, six a single `…ApiDto`. All
  commands answer without a body (`ResponseEntity<Void>`).
- **`shared/web/ApiExceptionHandler`** – `@RestControllerAdvice(basePackages = {"de.schaffbar.core_pos.domain",
  "de.schaffbar.core_pos.web.dashboard"})`, i.e. the portal API without `web/device/`. It maps
  `ConstraintViolationException` and `IllegalArgumentException` to `400`, and any other exception to `500` with
  `detail: "Unexpected error"`, logged at `error` with the stack trace (`handleUnexpected`).
- **Devices:** `web/device/DeviceController` (`/device/…`) answers the firmware with `*Response` records, always
  `200` – out of this task (decided by pkrantz, 16.12.2026, in the issue).
- **Portal:** a `500` on a `GET` shows the snack bar `shared.errors.loadFailed` ("Die Daten konnten nicht geladen
  werden.", `schaffbar-portal/src/app/core/http/error.interceptor.ts`) and the page's own load error – the same as a
  zod rejection today (`shared/api/parse.ts` logs it to the console).
- **Zero durations happen:** `BillableDuration` (`shared/billing/BillableDuration.java`) rejects only a negative
  duration; a usage closed in the same second it started (times truncated to seconds) has `getMinutes() == 0` and
  `getUnits() == 0`. `WorkshopFlowAcceptanceTest.aVisitFromCheckInToBilling` does exactly this (tool on and off and
  check-out within milliseconds, then `GET /workshop-sessions/{customerId}/open`) – with runtime validation the
  `@Positive` on `durationInMinutes` / `unitsUsed` would turn that answer into `500`, in the test and at the counter.
- **Tests today:** standalone `MockMvcTester` controller tests in `domain/<aggregate>/web/*ControllerTest` and
  `web/dashboard/DashboardControllerTest` register `ApiExceptionHandler` only (skill `backend-testing`, "Controller");
  `shared/web/ApiExceptionHandlerTest` uses a test controller in the test package `de.schaffbar.core_pos.domain`
  (`ExceptionThrowingTestController`) and an `OutsideDomainController` to prove the scope of the advice. The
  integration tests (`integration/`, full Spring context) run every response through the real MVC stack.
- **Existing data** (read-only `GET`s against the local backend on port 5000, 17.12.2026): 21 customers, 6 readers,
  3 tags, 8 tools, 13 certifications (by customer), 2 assignments, 12 history entries, 1 active user, 0 active tools,
  3 open sessions with 4 workshop usages and 9 tool usages – **no response breaks the annotations of its `…ApiDto`**
  (required fields, non-blank, numbers, times in the past). The data on the workshop server is **not checked**.

### Contract

| Decision | Settled |
| --- | --- |
| What is validated | every response body of a controller of the portal API – the packages `de.schaffbar.core_pos.domain` and `de.schaffbar.core_pos.web.dashboard`, the same as `ApiExceptionHandler` – against the Bean Validation annotations of its `…ApiDto`; decided by pkrantz, 16.12.2026 (issue, "Offene Fragen") |
| Not validated | the device endpoints `web/device/` (`/device/…`); decided by pkrantz, 16.12.2026 (issue) |
| Where | one central check before the body is written: a `ResponseBodyAdvice<Object>` as `@RestControllerAdvice` with the same `basePackages` as `ApiExceptionHandler`, `shared/web/ApiResponseValidationAdvice` – as the issue proposes; `shared/` knows no feature, the advice validates any object |
| Body shapes | a single `…ApiDto` is validated as is; a `Collection` body is validated element by element (Bean Validation does not cascade into a top-level list); a `null` body (`getOpenWorkshopSession` without a session) passes untouched; nested `…ApiDto`s are checked through `@Valid` on the field (row below) |
| Answer on a violation | the response is not sent: `500`, `ProblemDetail` with `detail: "Unexpected error"` as for every bug – decided by pkrantz, 16.12.2026 (issue); the details stay in the log (skill `backend-rest-api`, "Errors") |
| Exception | an `IllegalStateException` thrown in `beforeBodyWrite` – "a bug, broken data" (ADR 0003, skill `backend-rest-api`); `ApiExceptionHandler.handleUnexpected` turns it into the `500`. **Never a `ConstraintViolationException` or `IllegalArgumentException`: `ApiExceptionHandler` maps those to `400`** |
| Log | once, by `ApiExceptionHandler.handleUnexpected` at `error` with the stack trace: the message of the `IllegalStateException` names the endpoint (HTTP method and path), and for each violation the field as property path from the body (`[2].email`, `workshopUsages[0].durationInMinutes`), the constraint message and the invalid value – as the issue asks ("mit Endpunkt, Feld und Wert"). The advice does not log a second time |
| Cascade into nested parts | `@Valid` added where an `…ApiDto` holds another: `CustomerApiDto.address`, `WorkshopSessionApiDto.workshopUsages` and `.toolUsageSummaries`, `ToolUsageSummaryApiDto.usages`; for lists in the form the views use (`@NotNull List<@Valid @NotNull WorkshopUsageApiDto>`, `read_facade/OpenWorkshopSessionViews.java`) |
| `ToolApiDto.instructors` elements | `@NotNull Set<@NotBlank String> instructors` – customer ids, `@NotBlank` as every other id of the API |
| Zero durations | `durationInMinutes` and `unitsUsed` of `WorkshopUsageApiDto` and `ToolUsageDetailApiDto` change from `@Positive` to `@PositiveOrZero` – from the code: `BillableDuration` allows zero (only negative is broken data), and a usage closed in its first second is valid (`WorkshopFlowAcceptanceTest`). No change for the portal (zod `z.number().nullable()`) |
| `@PastOrPresent` on the response times | removed from the `…ApiDto`s (`WorkshopUsageApiDto.entryTime` / `exitTime`, `ToolUsageDetailApiDto.startTime` / `endTime`, `ActiveWorkshopUserApiDto.entryTime`); it stays on the views. A response constraint never depends on the clock – pkrantz, 17.12.2026 (question 1, B) |
| Nullability, field names, JSON | unchanged – no field becomes nullable or required, so no change of the contract for the portal (skill `backend-rest-api`, "The contract with the portal") |
| A broken element in a list | the whole list answers `500` (one broken customer blocks `GET /customers`) – the consequence of "abbrechen (`500`)", decided by pkrantz, 16.12.2026; no filtering of broken elements |
| Status codes, error codes | no new code; `500` stays without `code` |
| Portal behaviour | no change: a `500` on a `GET` shows `shared.errors.loadFailed` and the page's load error, as the issue says ("das Portal zeigt seinen üblichen Ladefehler") |
| Devices | no change |
| Controller tests | every controller test registers the advice in its standalone setup next to `ApiExceptionHandler`, so each success test also proves that its response meets the `…ApiDto` contract – pkrantz, 17.12.2026 (question 2, A) |
| ArchUnit for `@Valid` on nested parts | no rule – the skill states it, the review checks it, the advice test proves the cascade; the type-argument form for lists stays – pkrantz, 17.12.2026 (question 3, B) |

### Scope

**Backend** (`schaffbar-backend/core-pos/`):

- New `src/main/java/de/schaffbar/core_pos/shared/web/ApiResponseValidationAdvice.java` – the contract rows above.
  Gets `jakarta.validation.Validator` by constructor (Boot provides it, `spring-boot-starter-validation` is in the
  `pom.xml`).
- The API models: `@Valid` on the nested parts, `Set<@NotBlank String> instructors`, `@PositiveOrZero` for the four
  duration / unit fields, `@PastOrPresent` removed from the five response times – in `CustomerApiModel`,
  `ToolApiModel`, `WorkshopSessionApiModel`, `DashboardApiModel` (unused `PastOrPresent` imports go with it). No other
  `…ApiDto` changes; the views keep their `@PastOrPresent`.
- Tests (who writes which test: skill `backend-testing`):
  - `src/test/java/de/schaffbar/core_pos/shared/web/ApiResponseValidationAdviceTest` – as `ApiExceptionHandlerTest`:
    a test controller in the test package `de.schaffbar.core_pos.domain` (the advice only applies there) and one
    outside it. Proves: a valid body is sent (`200`); an invalid field of a single body, an invalid element of a list
    and an invalid nested part (cascade) each answer `500` with `detail: "Unexpected error"` and no `code`; a `null`
    body passes (`200`, empty); a controller outside the packages is not validated; the message that is logged names
    endpoint, field and value (how it is observed – exception message or captured log – is the testing skill's call).
  - The 8 existing controller tests (`CustomerControllerTest`, `RfidReaderControllerTest`, `RfidTagControllerTest`,
    `RfidTagAssignmentControllerTest`, `ToolControllerTest`, `ToolCertificationControllerTest`,
    `WorkshopSessionControllerTest`, `web/dashboard/DashboardControllerTest`) register the advice in their standalone
    setup next to `ApiExceptionHandler` (`.setControllerAdvice(new ApiExceptionHandler(), new
    ApiResponseValidationAdvice(validator))` or the equivalent). A test that then fails because its fixture breaks the
    contract is reported – the fixture is fixed only if it is the fixture, not the mapping, that is wrong.
  - The integration tests need no change of their own – they run through the advice in the full context; after the
    change from `@Positive` to `@PositiveOrZero`, `WorkshopFlowAcceptanceTest` must pass unchanged. A failing
    integration test is a contract the backend actually breaks – report it, do not weaken the annotation without a
    question.
- `mvn -q test` green.

**Hints for the backend:**

- `beforeBodyWrite` runs inside the return value handling, before the converter writes, so the response is not
  committed: an exception from it goes through the `HandlerExceptionResolver`s to `ApiExceptionHandler` (the
  handler's bean type is in its `basePackages`). Prove it with the test, do not assume it.
- `beforeBodyWrite` can be called with a `null` body (`ResponseEntity.ok(null)`) and possibly with the `ProblemDetail`
  of an error answer (whether Spring matches the advice for an `@ExceptionHandler` method of `ApiExceptionHandler` was
  not checked); a `ProblemDetail` has no constraints, so it passes – the advice must not throw for it.
- `Validator.validate(list)` checks nothing inside a `java.util.List` – iterate a `Collection` body and put the index
  into the field path.
- In a standalone `MockMvc`, `setControllerAdvice(…)` also registers a `ResponseBodyAdvice` that is annotated with
  `@RestControllerAdvice`; its `basePackages` still apply (that is how `ApiExceptionHandlerTest.OutsideDomainController`
  stays untouched). A `Validator` for tests: `Validation.buildDefaultValidatorFactory().getValidator()`.
- The two `basePackages` lists (`ApiExceptionHandler`, the advice) must stay equal; a comment on both names the other.
- No response constraint depends on the clock (`@PastOrPresent`, `@Past`, `@Future`, …): they would be compared with
  the JVM's clock at the moment of the answer, and a backward clock step (seen under WSL) would turn the session at the
  counter into a `500`.

**Docs and skills** (the backend role changes them in the same step, ADR 0008):

- `.agents/skills/backend-rest-api/SKILL.md` – the rule (required by the issue), with its reason in one sentence and
  the date of the decision (pkrantz, 16.12.2026): "API model" – the annotations of a `…ApiDto` are checked before
  sending, a nested `…ApiDto` (also in a list, as `List<@Valid @NotNull …ApiDto>`) carries `@Valid`, a number that can
  be `0` is `@PositiveOrZero`, and no response constraint depends on the clock (no `@PastOrPresent` on an `…ApiDto`,
  decided 17.12.2026 – a clock step must not fail an answer);
  "Where and what" – a new `web/<object>/` controller of the portal is added to the `basePackages` of
  `ApiExceptionHandler` **and** `ApiResponseValidationAdvice`; "Errors" – a row "a response that breaks its
  `…ApiDto` → `IllegalStateException` from the advice → `500`"; "Tests" – the advice test, and the controller tests
  register the advice; "Tests that enforce it" – `@Valid` on nested parts in the line "Not checked by ArchUnit" (no
  rule, decided 17.12.2026); the checklist; the reference implementations line names the advice next to
  `ApiExceptionHandler`. The `description` in the front matter mentions the response validation.
- `.agents/skills/backend-testing/SKILL.md`, "Controller" – the standard setup (text and code block) registers
  `ApiResponseValidationAdvice` next to `ApiExceptionHandler`, with the reason in one sentence (the controller test
  builds the stack of production, so every success test proves its response meets the contract; decided 17.12.2026);
  how the test gets its `Validator`.
- `schaffbar-backend/AGENTS.md`, "Architecture": the line `web/ ApiExceptionHandler` names the advice too.

**Portal:** no change (no field, status or code changes; the `500` is shown as every load error). The roles
`implement-portal` and `verify` have nothing to do.

**Not in this task:**

- The device endpoints (`/device/…`) – decided in the issue ("vorerst").
- An ArchUnit rule for `@Valid` on nested `…ApiDto`s – decided against (question 3).
- Validating the views' constraints at runtime (read facade return values) – the views carry `@PastOrPresent` too, but
  nothing checks them; a task of its own if wanted.
- A portal schema for `RfidTagAssignmentHistoryApiDto` – the portal does not read the history.
- No ADR: the rule is a convention of the REST API and goes into its skill (`AGENTS.md`, "Decisions"); ADR 0003 (bug →
  `IllegalStateException` → `500`) covers the answer.
- No restart or migration needed beyond the usual deploy of the backend; no database change.

### Open questions

- [x] **1. `@PastOrPresent` on the times of a response** (`WorkshopUsageApiDto.entryTime` / `exitTime`,
  `ToolUsageDetailApiDto.startTime` / `endTime`, `ActiveWorkshopUserApiDto.entryTime`). Checked at runtime, they are
  compared with the JVM's clock at the moment of the answer; if the clock steps back (seen under WSL, an NTP step on
  the server), the open session at the counter and the dashboard answer `500` until the clock has caught up. The portal
  does not check these times (zod `z.iso.datetime()`). – options: **A** keep `@PastOrPresent` on the `…ApiDto`s and
  validate it like everything else (a time in the future is reported as a bug, at the price of a `500` after a clock
  step); **B** remove `@PastOrPresent` from the `…ApiDto`s (it stays on the views), so the response contract is what the
  portal relies on – presence, non-blank ids, numbers ≥ 0 – and the skill says a response constraint never depends on
  the clock. – recommendation: **B** – the check exists to find a broken contract with the portal, and a few seconds of
  clock drift are not one; a `500` there would hide the session at the counter, the very place the issue wants to
  protect.
  Answer (pkrantz in the chat, 17.12.2026): B
- [x] **2. The advice in the existing controller tests** – options: **A** every controller test registers the advice
  in its standalone setup next to `ApiExceptionHandler` (the standard setup in skill `backend-testing` changes; 8 test
  classes), so each success test also proves that its response meets the `…ApiDto` contract, as the running backend
  does; **B** only `ApiResponseValidationAdviceTest` and the integration tests exercise it; the controller tests stay as
  they are. – recommendation: **A** – the controller tests then build the same stack as production, and a mapping that
  loses a required field fails in the test of its endpoint instead of only at the counter; the fixtures of
  `builder/ViewBuilder` already fill every required field with valid values.
  Answer (pkrantz in the chat, 17.12.2026): A
- [x] **3. An ArchUnit rule for `@Valid` on nested `…ApiDto`s** – without `@Valid` a nested part is silently not
  checked. – options: **A** a rule in `ValueObjectArchitectureTest` (or a new one): every record component of an
  `…ApiDto` whose type is an `…ApiDto` carries `@Valid`, and for a collection the `@Valid` moves onto the field
  (`@NotNull @Valid List<WorkshopUsageApiDto>`) because ArchUnit does not see annotations on type arguments – which
  then also changes the form in the contract row "Cascade into nested parts"; **B** no rule – the skill states it and
  the review checks it (four nested fields today). – recommendation: **B** – four fields, rarely a new one, and the
  type-argument form keeps the API models in the same style as the views; the advice test proves the cascade.
  Answer (pkrantz in the chat, 17.12.2026): B

### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->

Released on 17.12.2026 (pkrantz in the chat, entered by the main session)

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

### Changed

- **No rule, no exception class, no error code, no README entry** – the check is a convention of the REST API (skill
  `backend-rest-api`), not a business rule; no aggregate README, no `ddd-overview.md` (no use case, event or aggregate
  added), no Bruno request (no endpoint changed), no ADR (as the spec says).
- **New `shared/web/ApiResponseValidationAdvice`** (`schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`)
  – `@RestControllerAdvice(basePackages = {"de.schaffbar.core_pos.domain", "de.schaffbar.core_pos.web.dashboard"})`,
  `implements ResponseBodyAdvice<Object>`, `jakarta.validation.Validator` by constructor (`@RequiredArgsConstructor`,
  Boot's bean). `beforeBodyWrite`: `null` body passes; a `Collection` body is validated element by element with
  `[i].` before each path; any other body (an `…ApiDto`, also a `ProblemDetail`, which has no constraints) is
  validated as is. A violation throws `IllegalStateException("Response of <METHOD> <path> breaks its contract: <path>
  <message> (value: <value>); …")` – violations sorted, strings quoted (`'…'`). It does not log; `ApiExceptionHandler
  .handleUnexpected` logs it once at `error` with the stack trace and answers `500` `"Unexpected error"`. Example from
  the test: `Response of POST /test/echo/list breaks its contract: [1].count must be greater than or equal to 0
  (value: -7); [1].part.name must not be blank (value: '')`.
- **`shared/web/ApiExceptionHandler`** – comment only: the same packages as `ApiResponseValidationAdvice`, both lists
  stay equal (the advice's comment names `ApiExceptionHandler`).
- **API models** (constraints only, no field, type or nullability changed):
  - `CustomerApiModel` – `@NotNull @Valid CustomerAddressApiDto address`;
  - `ToolApiModel` – `@NotNull Set<@NotBlank String> instructors`;
  - `WorkshopSessionApiModel` – `@NotNull List<@Valid @NotNull WorkshopUsageApiDto> workshopUsages`,
    `@NotNull List<@Valid @NotNull ToolUsageSummaryApiDto> toolUsageSummaries`, `ToolUsageSummaryApiDto.usages` as
    `@NotNull List<@Valid @NotNull ToolUsageDetailApiDto>`; `durationInMinutes` / `unitsUsed` of `WorkshopUsageApiDto`
    and `ToolUsageDetailApiDto` `@Positive` → `@PositiveOrZero`; `@PastOrPresent` removed from `entryTime` /
    `exitTime` and `startTime` / `endTime` (imports `PastOrPresent`, `Positive` removed);
  - `DashboardApiModel` – `@PastOrPresent` removed from `ActiveWorkshopUserApiDto.entryTime` (import removed).
  - The views keep their `@PastOrPresent`.
- **Docs and skills:** `.agents/skills/backend-rest-api/SKILL.md` – description, reference implementations, "Where
  and what" (both `basePackages`), "API model" (the check with its reason and date 16.12.2026, `@Valid` on nested
  parts in the type-argument form, elements of value collections, `@PositiveOrZero`, no clock constraint with date
  17.12.2026), "Errors" (new row), "Tests" (controller tests register the advice, the advice test), "Tests that
  enforce it" (`@Valid` on nested parts not checked by ArchUnit, decided 17.12.2026), checklist (two items);
  `.agents/skills/backend-testing/SKILL.md`, "Controller" – standard setup text and code block with the advice, the
  reason (decided 17.12.2026), the `Validator` from `Validation.buildDefaultValidatorFactory().getValidator()`, what to
  do when a fixture breaks the contract, how a resolved exception is read (`getMvcResult().getResolvedException()`);
  `schaffbar-backend/AGENTS.md`, "Architecture" – `web/` names the advice.

### Contract

As in the spec – no path, field, nullability, status or code changed for the portal; a response that breaks its
`…ApiDto` answers `500`, `application/problem+json`, `detail: "Unexpected error"`, no `code`.

One case the spec does not name, decided in the code (please confirm in the review): a **`null` element in a list
body** counts as a violation (`[i] must not be null`, so `500`) – the portal's `z.array(…)` would reject it as well, and
passing it to `Validator.validate(null)` would throw an `IllegalArgumentException`, which `ApiExceptionHandler` turns
into `400`. No endpoint can produce one today (the lists are mapped with `stream().map(MAPPER::…)` from views).
Decision pkrantz (in the chat, 17.12.2026): confirmed – a `null` element in a list body is a violation (`500`).

### Tests

- **New `shared/web/ApiResponseValidationAdviceTest`** (9 tests) with the test controller
  `src/test/java/de/schaffbar/core_pos/domain/ResponseEchoingTestController` (test package `domain`, `@TestComponent`,
  answers with the body it gets – single, list, empty) and a nested `OutsideDomainController`: `validBody_isSent`,
  `zeroForANumberThatCanBeZero_isSent`, `invalidField_is500WithoutDetails`, `invalidElementOfAList_is500WithoutDetails`,
  `invalidNestedPart_is500WithoutDetails`, `invalidElementOfANestedList_is500WithoutDetails` (the type-argument
  form), `emptyBody_isSent`, `controllerOutsideTheApi_isNotValidated`, `violation_isReportedWithEndpointFieldAndValue`.
  Each `500` checks status, `application/problem+json`, `detail`, no `code` and that the resolved exception is an
  `IllegalStateException` – this proves that the exception from `beforeBodyWrite` reaches `ApiExceptionHandler` before
  anything is written (spec hint). The log message is observed as the message of the resolved exception
  (`result.getMvcResult().getResolvedException()`) – the object `handleUnexpected` logs; the test checks method and
  path, field path and value, not the constraint message text (it depends on the JVM's locale).
- **The 8 controller tests** register `new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory()
  .getValidator())` next to `ApiExceptionHandler`. All passed unchanged – no fixture breaks the contract.
- **Integration tests** unchanged and green, `WorkshopFlowAcceptanceTest` included. Checked once on purpose (and
  reverted): with `@Positive` back on `WorkshopUsageApiDto.durationInMinutes`, `WorkshopFlowAcceptanceTest` fails with
  `Response of GET /api/v1/workshop-sessions/<id>/open breaks its contract: toolUsageSummaries[0].usages[0]
  .durationInMinutes must be greater than 0 (value: 0); workshopUsages[0].durationInMinutes must be greater than 0
  (value: 0)` – so the advice is active in the full context (Boot's `Validator` is injected) and the cascade through
  the nested lists works.
- `mvn -q spotless:apply`, then `mvn -q test` (Docker running): **90 test classes, 709 tests, 0 failures, 0 errors, 0
  skipped** (counted from `target/surefire-reports/`).

### For the deploy

Restart of the backend with the new build; no migration, no database change. The portal does not change (no new
deploy needed for it, but deploying both together does no harm).

### Not done, not checked, open questions

- Not checked: the data on the workshop server (the spec checked only the local backend, 17.12.2026). A record there
  that breaks an `…ApiDto` (a blank required field, a negative duration) now answers `500` for its whole list – read
  the backend log after the deploy (`breaks its contract`).
- Not done (as the spec says): device endpoints, the views' constraints at runtime, an ArchUnit rule for `@Valid`.
- The `null` element of a list (above, "Contract") – decided in the code, to be confirmed.
- No open questions.

### Fix after the review

- **Finding 1** – `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/shared/web/ApiResponseValidationAdviceTest.java`:
  new `nullElementOfAList_is500WithoutDetails` – posts `[<valid>, null]` through a new `// when` overload
  `list(String body)` (the typed `list(List)` calls it), expects the `500` and the resolved exception's message
  `[1] must not be null`. Checked once on purpose (reverted): without the `null` branch in the advice the test fails
  with `400`.
- **Finding 2** – `.agents/skills/backend-rest-api/SKILL.md`, "API model": the `null` element of a list body is a
  violation (`500`), with the reason (the portal's `z.array(…)` rejects it; `Validator.validate(null)` would throw an
  `IllegalArgumentException` → `400`) and "decided 17.12.2026"; "Tests": the advice test names the `null` element,
  and a changed constraint of an `…ApiDto` is proven in the controller test of its endpoint.
- **Finding 3** – `ApiResponseValidationAdviceTest.zeroForANumberThatCanBeZero_isSent` removed;
  `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/domain/workshop_session/web/WorkshopSessionControllerTest.java`:
  new `getOpenWorkshopSession_usageClosedInItsFirstSecond_isSent` – `givenOpenSessionWithUsagesClosedInTheirFirstSecond()`
  builds the session from `ViewBuilder` (`openWorkshopSessionView`, `finishedWorkshopUsageView`,
  `finishedToolUsageView`, `toolUsageSummaryView`, `openWorkshopSessionWithUsagesView`) with a visit and a tool usage
  whose end equals their start (`BillableDuration.between(start, start)`); expects `200` and `0` for
  `durationInMinutes` / `unitsUsed` of `workshopUsages[0]` and `toolUsageSummaries[0].usages[0]`. Checked once on
  purpose (reverted): with `@Positive` back on `unitsUsed` the test fails with `500`.
- `mvn -q spotless:apply`, then `mvn -q test` (Docker running): **90 test classes, 710 tests, 0 failures, 0 errors, 0
  skipped** (counted from `target/surefire-reports/`).

## 3. Portal report

<!--
- Changed: API layer, feature, pages and dialogs, translations de/en.
- Decisions entered in a feature's README.md.
- Specs, result of `npm run check`.
- For the browser check: which pages, states and dialogs to look at in the browser and how each state comes about
  (which request is simulated with which response).
- Deviations from the contract, not done, open questions.
-->

Left out – the task has no portal part (section 1, Scope: "Portal: no change"; checked in `schaffbar-portal/src/app/core/http/error.interceptor.ts`: a `500` on a `GET` already shows `shared.errors.loadFailed`, and the JSON of the responses does not change); the role portal did not run (main session, 17.12.2026).


## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

Left out – the portal does not change (section 1, Scope: "Portal: no change"); the role verify did not run (main session, 17.12.2026).


## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

Reviewed on 17.12.2026 against base `0d5851e`. Read: every changed and new file in full: the advice, the four API
models, `ApiExceptionHandler`, the 8 controller tests, `ApiResponseValidationAdviceTest`,
`ResponseEchoingTestController`, the two skills, and `schaffbar-backend/AGENTS.md`. I also checked the rules in
`AGENTS.md` and `schaffbar-backend/AGENTS.md` (code style, line length 160, member order, Definition of done) and in
skills `backend-rest-api` and `backend-testing`.

**Contract: as decided.** Both `basePackages` lists are equal, and each class has a comment that names the other. A
`null` body passes. A `Collection` body is validated element by element with `[i].` in the path. A violation is an
`IllegalStateException` (never `ConstraintViolationException` / `IllegalArgumentException`), which leads to `500` with
`"Unexpected error"` and no `code`. The advice logs nothing itself. `@Valid` is on all four nested parts (no other
`…ApiDto` holds one). The change also has `Set<@NotBlank String> instructors` and `@PositiveOrZero` on the four
fields. No `@PastOrPresent` / `@Past` / `@Future` is left on any `…ApiDto`, and the views are unchanged. No field,
nullability or name changed, and nothing outside "Scope" changed. Docs and skills cover every point of "Docs and skills".

**Report claims checked:** 9 tests in the advice test. `target/surefire-reports/` shows 90 classes, 709 tests, 0
failures / errors / skipped. That run is newer than every changed source file except `ApiExceptionHandler.java`,
which changed only by its comment after the run. I did not run `mvn -q test` again.

Findings:

1. **must**: `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/shared/web/ApiResponseValidationAdvice.java:82-84`
   (the `null` element of a list body). No test covers this path. It breaks `schaffbar-backend/AGENTS.md`, "Definition
   of done" 1 ("tests for each path"). The maintainer decided this behaviour (17.12.2026), and without the branch the
   answer would be `400` (`Validator.validate(null)` throws `IllegalArgumentException`). So a test would prove
   something. Add `nullElementOfAList_is500WithoutDetails` to `ApiResponseValidationAdviceTest`. It posts
   `[<valid>, null]` through a `// when` method with a `String` body, and it also checks that the resolved
   exception's message contains `[1] must not be null`. State: fixed (role backend, called again, 17.12.2026 – "Fix after the review" in section 2).
2. **should**: `.agents/skills/backend-rest-api/SKILL.md:207-209` ("API model", "a list element by element"). The
   decision that a `null` element of a list body is a violation (`500`) is written down only in this spec (section 2)
   and in the code, and the spec is deleted after the merge. `AGENTS.md`, "Decisions", puts a convention into its skill
   with the reason and the date. Add the clause with its reason (the portal's `z.array(…)` rejects it, and
   `validate(null)` would turn it into a `400`) and "decided 17.12.2026". State: fixed (role backend, called again, 17.12.2026 – "Fix after the review" in section 2).
   Decision pkrantz (in the chat, 17.12.2026): fix it – the role backend writes the rule into the skill.
3. **should**:
   `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/shared/web/ApiResponseValidationAdviceTest.java:53-64`
   (`zeroForANumberThatCanBeZero_isSent`). This test passes without the change: it tests only Hibernate Validator on
   the test DTO, and `validBody_isSent` already covers the allowed side. Meanwhile, the change of production from
   `@Positive` to `@PositiveOrZero` in `WorkshopSessionApiModel` has no controller test. Only
   `WorkshopFlowAcceptanceTest` covers it, as a side effect. That falls short of skill `backend-testing`, "Which tests
   a change needs" ("A new endpoint or a changed `*ApiModel` gets them in the same step"), and role review, "a test
   that proves nothing". Replace the test with a `WorkshopSessionControllerTest` case
   (`getOpenWorkshopSession_usageClosedInItsFirstSecond_isSent`): a view from `ViewBuilder` with a workshop usage and
   a tool usage of zero duration, `200`, and `durationInMinutes` / `unitsUsed` `0`. That test fails with `@Positive`.
   State: fixed (role backend, called again, 17.12.2026 – "Fix after the review" in section 2).

Also checked, no finding:

- The 8 controller tests register the advice exactly as the skill's code block does. All lines stay within 160
  characters.
- Member order and sections of the advice and the test follow the code style (private static helpers before the
  private instance method; `// when` / `// then` / `// helper`).
- The test controller is in the test package `domain` with `@TestComponent`, the same way as
  `ExceptionThrowingTestController`.
- The scope of the advice is proven by `controllerOutsideTheApi_isNotValidated`. `null` bodies are proven by
  `emptyBody_isSent` and `WorkshopSessionControllerTest.getOpenWorkshopSession_withoutOpenSession_is200WithAnEmptyBody`.
  Error answers are not broken by the advice: the `404` / `409` tests of the 8 controller tests run with it.

Not reviewed: the data on the workshop server (a record there that breaks an `…ApiDto` now answers `500` for its
whole list; read the backend log after the deploy). The portal is unchanged (sections 3 and 4 left out), so there was
nothing there to review.
