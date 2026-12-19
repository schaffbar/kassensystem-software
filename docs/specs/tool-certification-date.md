# The date of a certification is chosen when it is entered (TC-6)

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

- **Source:** issue #22 "Datum der Einweisung beim Eintragen wählen (TC-6)"; artboard `docs/prototype/CertBatchDialog.dc.html`, no Tweak – field „Datum der Einweisung“
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

A certification always gets the moment it is entered in the portal. When it is entered later – the instruction was
last week, it is entered today – its date is wrong. In the dialog „Einweisungen eintragen“ staff choose the date of
the certification, by default today; a day in the future is not allowed.

### Today

- **Rule:** TC-6 in `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/domain/tool_certification/README.md`
  – "The date of the certification can be set when certifying (default today)", "Not enforced yet: issue #22".
  Neighbours: TC-4 (batch all or nothing, order of the rejections), TC-8, TC-5, TC-1, TC-2.
- **Entity:** `domain/tool_certification/ToolCertification.java` – `of(CreateToolCertificationCommand)` sets
  `certifiedAt = Instant.now()`. Column `certified_at TIMESTAMP WITHOUT TIME ZONE NOT NULL`
  (`db/migration/V2__tool_certification.sql`).
- **Command:** `ToolCertificationCommands.CreateToolCertificationCommand(customerId, toolId, certifiedBy)`; test
  builder `src/test/java/de/schaffbar/core_pos/builder/CommandBuilder.createToolCertificationCommand()`.
- **Use case:** `use_case/ToolCertificationCreate.process(customerIds, toolId, certifiedBy)` – checks tool, customers,
  TC-8, TC-5, then calls `ToolCertificationService.createToolCertification(command)` per customer (TC-1, TC-2).
- **Endpoint:** `POST /api/v1/tool-certifications/batch`, body `ToolCertificationApiModel.BatchCertifyRequestBody(customerIds,
  toolId, certifiedBy)`, `204`. Response `ToolCertificationApiDto.certifiedAt` (`Instant`, `@NotNull`) – unchanged.
  Bruno: `core-pos/api/tool certification/Certify customers.bru`.
- **Event:** `TOOL_CERTIFICATION_CREATED` carries `certifiedAt`
  (`shared/event/payload/ToolCertificationEventPayload.ToolCertificationCreatedPayload`); every event also has its own
  `timestamp` (`shared/event/SchaffbarEvent`) – so the moment of entering stays recorded in the outbox when
  `certifiedAt` is an earlier day.
- **Precedent for a date rule:** C-8 `dateOfBirth` – `@DateOfBirth` (`shared/validation/DateOfBirth`,
  `DateOfBirthValidator` with `WorkshopTime.today()`) on the commands and the request bodies, `400`, test
  `shared/validation/DateOfBirthValidatorTest`; portal `validateDateOfBirth` / `dateOfBirthRange()` in
  `schaffbar-portal/src/app/users/user.validators.ts`.
- **Workshop time:** ADR 0004, `shared/time/WorkshopTime` (`ZONE = Europe/Berlin`, `today()`); ArchUnit
  `TimeArchitectureTest` forbids `LocalDate.now()` without a zone.
- **Portal dialog:** `schaffbar-portal/src/app/tools/components/create-tool-certifications-form/` – plain signals, no
  signal form (select „Eingewiesen von“, person search and checkboxes); closes with
  `BatchCreateToolCertificationsCommand(userIds, toolId, certifiedBy)` (`tools/tool-certification.model.ts`), mapped by
  `toBatchCertifyRequest` (`tools/tool-certification.mapper.ts`) to `BatchCertifyRequest`
  (`shared/api/tool-certifications/tool-certification.api-model.ts`); opened from
  `tools/pages/tool-detail/tool-detail-tab-certifications/`, sent by `tool-detail.store.ts`. Texts
  `tools.dialogs.createCertifications.*` in `public/i18n/de.json` / `en.json`.
- **Where the date is shown:** the tables of the tool detail (`tools/components/tool-certifications/`) and the user
  detail (`users/components/user-tool-certifications/`) and the dialog „Einweiser hinzufügen“ show `certifiedAt` with
  `date: 'mediumDate'` – the day only, so 12:00 never shows. No change there.
- **Prototype:** `CertBatchDialog` – „Eingewiesen von“ and „Datum der Einweisung“ side by side
  (`grid-template-columns: repeat(auto-fit, minmax(220px, 1fr))`), the date below its label, hint „Standard: heute“
  under it; no error state drawn. The artboard draws a plain text input – the portal's date field is the datepicker of
  skill `portal-form` ("Date field").
- **Tools README** (`schaffbar-portal/src/app/tools/README.md`): no decision about this dialog yet.
- **Existing data:** not checked against the running backend and not needed – the rule checks only new input;
  existing certifications keep their `certifiedAt` (the moment they were entered).

### Contract

| Decision | Settled |
| --- | --- |
| id and rule | `TC-6` – "The date of the certification can be set when certifying (default today) – any day from 01.01.2000 up to today; today is the current time, an earlier day 12:00 workshop time" – decided: issue #22, answered questions; the lower limit: open question 1 (18.12.2026) |
| exact condition | the date is a day (`LocalDate`, no time). Allowed: every day `>=` 01.01.2000 and `<=` `WorkshopTime.today()`; an earlier or a later day is rejected. 01.01.2000 is a fixed day, not one that moves with today – a plausibility limit against a typed two-digit year („12.10.26“ = the year 0026), not a business limit; certifications from before the system stay possible (open question 1, replaces "no lower limit" of issue #22). Stored `certifiedAt`: the date is today (or missing) → `Instant.now()`; an earlier day → that day 12:00 in `WorkshopTime.ZONE` (`date.atTime(12, 0).atZone(WorkshopTime.ZONE).toInstant()`) – decided: issue #22 |
| when it is checked | on `POST /tool-certifications/batch` only; one date for the whole batch. No other action changes `certifiedAt` – decided: the code (only `ToolCertification.of` sets it) |
| existing data | unaffected – the rule checks input only; no migration – decided: the code |
| where it lives | "one field's value range Bean Validation has no annotation for" (skill `backend-aggregate`, "Where a rule lives") → an own constraint `@CertificationDate` in `shared/validation/` (annotation + `CertificationDateValidator`, `null` is valid, the lower limit a constant `LocalDate.of(2000, 1, 1)`, the upper limit `WorkshopTime.today()`) on `BatchCertifyRequestBody.certifiedOn` and `CreateToolCertificationCommand.certifiedOn` – as `@DateOfBirth` (C-8). The conversion day → `certifiedAt` is the aggregate's own field → `ToolCertification.of(command)`. `@PastOrPresent` is not used: it compares with the zone of the JVM (ADR 0004) |
| exception and code | none – a day in the future or before 01.01.2000 is a format error, `400` without `code`, as C-8 – decided: skill `backend-aggregate` / `backend-rest-api` ("format → 400") |
| error text | backend: none (no code). Portal field error, own error of the validator with a message (skill `portal-form`, "Validation"): key `tools.dialogs.createCertifications.errors.certifiedOnInFuture`, de „{{field}} darf nicht in der Zukunft liegen“, en "{{field}} cannot be in the future" and `tools.dialogs.createCertifications.errors.certifiedOnTooEarly`, de „{{field}} darf nicht vor dem 01.01.2000 liegen“, en "{{field}} cannot be before 1 January 2000" (`{{field}}` = the label, filled by `schbar-field-error`); an empty field: the built-in `required` – „Datum der Einweisung ist erforderlich“ (`shared.errors.required`, open question 2). Proposed by this spec – the maintainer sees them with the release |
| API change | `BatchCertifyRequestBody` gets `certifiedOn` – `LocalDate`, JSON `"2026-12-11"`, optional: missing or `null` = today = the current time (issue #22: "ohne Datum wie heute der aktuelle Zeitpunkt"; it stays optional in the backend although the portal requires the field – open question 2). Name `certifiedOn`, not `certifiedAt`: a day, not the `Instant` the response calls `certifiedAt`. Response `ToolCertificationApiDto` unchanged; event payload unchanged (it carries the resulting `certifiedAt`). Portal: `BatchCertifyRequest.certifiedOn: string` (`yyyy-MM-dd`), `BatchCreateToolCertificationsCommand.certifiedOn: Date` |
| portal behaviour | dialog „Einweisungen eintragen“: field „Datum der Einweisung“ next to „Eingewiesen von“ as in the artboard (two columns, one column on the phone), datepicker with `[min]` = 01.01.2000, `[max]` = today and a validator for typed dates; required (open question 2) – an emptied field shows „Datum der Einweisung ist erforderlich“ and blocks the save; starts with today; hint „Standard: heute“ (`mat-hint`); error at the field once touched or on saving. The portal always sends the chosen day (also when it is today). The save button keeps its condition (an instructor and at least one person); an invalid date blocks the save through `submit()`, which marks the field touched (skill `portal-form`, "Saving"). Without instructors the hint `noCertifiers` replaces the select as today, and the date field is not shown either (nothing can be saved without an instructor; the artboard does not draw that state). |
| devices | none – no device certifies; `DeviceMessages` unchanged |

### Scope

#### Backend (`schaffbar-backend/core-pos/`)

- `shared/validation/CertificationDate.java` + `CertificationDateValidator.java` (new) – modelled on `DateOfBirth`;
  test `shared/validation/CertificationDateValidatorTest` (today, yesterday, 01.01.2000, 31.12.1999, a two-digit year
  `0026-10-12`, tomorrow, `null`).
- `ToolCertificationCommands.CreateToolCertificationCommand` – field `@CertificationDate LocalDate certifiedOn`
  (nullable, a comment: `null` = today); `CommandBuilder.createToolCertificationCommand()` in the tests.
- `ToolCertification.of(command)` – `certifiedAt` from `certifiedOn` (contract row "exact condition"); 12:00 as a named
  constant with a one-line why (the middle of the day: the same day in every zone near Berlin, never in a DST gap).
  Tests in `ToolCertificationTest`.
- `use_case/ToolCertificationCreate.process(…)` – a fourth parameter `@CertificationDate LocalDate certifiedOn`
  (nullable, comment what `null` means), passed into each command; the order of the checks of TC-4 stays. Tests in
  `ToolCertificationCreateTest`.
- `web/ToolCertificationApiModel.BatchCertifyRequestBody` – `@CertificationDate LocalDate certifiedOn`;
  `ToolCertificationController.createToolCertifications` passes it. `ToolCertificationControllerTest`: the date is
  passed, without the date `null` is passed, tomorrow → `400`, 31.12.1999 → `400`, a broken date string → `400`; the existing
  `verify(…).process(…)` / `doThrow(…)` calls get the fourth argument.
- An acceptance test that a certification with an earlier day answers that day 12:00 Berlin in `GET
  /tool-certifications?…` – the level and name as skill `backend-testing` says (it is not a rule that reads the
  database, so only if the skill asks for it).
- Bruno `api/tool certification/Certify customers.bru` – the body gets `"certifiedOn"`.
- README `domain/tool_certification/README.md`: TC-6 text as in the contract, "Not enforced yet" → "Enforced in:
  `@CertificationDate` on the request body and the command (`400`); `ToolCertification.of()` (the time)"; the
  command table gets `certifiedOn`; the decisions as "Why" below TC-6: 12:00 workshop time (issue #22), and the lower
  limit 01.01.2000 as a plausibility check against a typed two-digit year – it replaces "no lower limit" of issue #22
  (both dates, 18.12.2026; open question 1).
- No migration (the column exists), no new exception, no new event, no change of `ddd-overview.md` (no new use case,
  event or aggregate).
- Hints: never `LocalDate.now()` or `@PastOrPresent` (JVM zone, `TimeArchitectureTest` / ADR 0004). The validator and
  `of()` each read `WorkshopTime.today()`; across midnight a day valid as "today" in the validator becomes
  "yesterday" in `of()` and gets 12:00 – harmless, no lock needed. Tests that compare with `Instant.now()`: see the
  testing skill (memory: WSL clock jumps). Jackson 3 reads `LocalDate` from `"yyyy-MM-dd"` with the defaults; a broken
  string answers `400`.

#### Portal (`schaffbar-portal/`)

- `tools/tool-certification.model.ts` – `BatchCreateToolCertificationsCommand.certifiedOn: Date`.
- `shared/api/tool-certifications/tool-certification.api-model.ts` – `BatchCertifyRequest.certifiedOn: string`.
- `tools/tool-certification.mapper.ts` – `toBatchCertifyRequest` formats with `date-fns` `format(…, 'yyyy-MM-dd')` as
  `users/user.mapper.ts` does; spec `tools/tool-certification.mapper.spec.ts`. Moving `ISO_DATE` of the users mapper
  to `shared/` is not part of the task.
- `tools/tool-certification.validators.ts` (new, skill `portal-form`: a rule that follows the backend goes into the
  feature's `<entity>.validators.ts`) – `certificationDateRange()` / `validateCertificationDate(path)`: `required` (open question 2), not before
  01.01.2000 (`certifiedOnTooEarly`), not after today (`certifiedOnInFuture`) – by the day, not by the time; spec next
  to it. The lower limit an exported constant (skill `portal-form`: the limit of a backend rule is an exported
  constant); "today" from a function, so it moves with the day (like `dateOfBirthRange()`); the range feeds the
  datepicker's `[min]` / `[max]`.
- `tools/components/create-tool-certifications-form/` – the date field as in skill `portal-form` ("Date field",
  "Template": `field-label` + `for`/`id`, `full-width`, `subscriptSizing="dynamic"`, `schbar-field-error` in
  `mat-error`); the two fields side by side in a grid in the component's scss as in the artboard. The field error
  needs a signal form: a local form model with the date (`Date | null`), `form(…)` with the validator and `submit()` on
  save; „Eingewiesen von“ and the person selection may stay plain signals – converting them is not part of the task.
  No placeholder (the field starts with today; the artboard has none). The spec of the dialog: the default today, the
  chosen day in the command; a day in the future, a day before 01.01.2000 (typed „12.10.26“) and an emptied field each
  show their error and do not close the dialog; the existing
  `toHaveBeenCalledExactlyOnceWith({…})` gets `certifiedOn`.
- Translations de/en under `tools.dialogs.createCertifications`: `certifiedOn` „Datum der Einweisung“ / "Date of
  certification", `certifiedOnHint` „Standard: heute“ / "Default: today", `errors.certifiedOnInFuture`, `errors.certifiedOnTooEarly`
  (contract row "error text").
- `tools/README.md` – the decision of the dialog (date of the certification, required, default today, from 01.01.2000
  up to today) with its date under "Tool detail".
- The prototype already shows the field; no change of the artboard (the answers add only error texts, which the
  artboard does not draw).
- Hint: the portal's "today" is the day of the browser at the counter (Berlin). A browser whose clock is a day ahead
  would send tomorrow and get the backend's `400` – accepted, not handled.

#### Not part of the task

- Changing the date of an existing certification (no endpoint; TC-6 is about entering).
- The other differences of the artboard against today's dialog (people already certified shown locked with „Bereits
  eingewiesen“ / „Pausiert – im Profil reaktivieren“, the link „Neuen Benutzer anlegen“ under „Niemand gefunden“) –
  they belong to other issues.
- TC-7 (reason when pausing / revoking, issue #23).
- The two-digit-year parsing of the shared date adapter (`shared/date/provide-date-adapter.ts`) – option (c) of
  question 1 was not chosen.

### Open questions

- [x] **1. A typed two-digit year.** The German datepicker parses „12.10.26“ as the year 0026 (checked with
  `date-fns` `parse(…, 'P', …, { locale: de })`; the comment in `users/user.validators.ts` says the same for the date of
  birth). With no lower limit, both portal and backend accept it and the certification gets the date 12.10.0026 –
  nobody notices. Options: (a) as answered in the issue – no lower limit, the typo is saved; (b) a plausibility lower
  limit in portal (validator, datepicker `[min]`) and backend (`@CertificationDate`), e.g. not before 01.01.2000 or
  the founding year of the workshop – still allows certifications from before the system, with an error text of its
  own („{{field}} darf nicht vor dem 01.01.2000 liegen“); (c) the portal reads a two-digit year as 20xx (a parse format
  for this field or for the shared adapter – the latter changes the date of birth field too). Recommendation: (b) with
  the founding year of the workshop (01.01.2000 if unknown) – it keeps the answer of the issue in spirit (old
  certifications can be entered), catches the typo on both sides, and needs no change of the shared adapter.
  Answer (pkrantz in the chat, 18.12.2026): (b) – a lower limit in portal and backend; no other year was named, so
  01.01.2000 as in the recommendation.
  Changed answer (pkrantz in the chat, 18.12.2026 → 19.12.2026): the lower limit is **01.01.2025**, not 01.01.2000 –
  any day from 01.01.2025 up to today. Why: a business limit – the workshop has had certifications only since 2025; an
  earlier day is a typo. It replaces the plausibility reason ("not a business limit") in the README of TC-6, the
  error text becomes „{{field}} darf nicht vor dem 01.01.2025 liegen“ / "{{field}} cannot be before 1 January 2025",
  and backend (`@CertificationDate`, tests, README, Bruno if it shows an earlier day) and portal (constant, datepicker
  `min`, translations, specs, `tools/README.md`) change with it.
- [x] **2. An emptied date field.** The field starts with today; staff can clear it. Options: (a) required – „Datum
  der Einweisung ist erforderlich“ (`shared.errors.required`), no save; (b) empty means today – the portal sends no
  `certifiedOn` and the backend takes the current time. Recommendation: (a) – what is saved is what the field shows;
  an empty field silently becoming today hides the mistake. The backend keeps the optional field either way (issue
  #22, Bruno).
  Answer (pkrantz in the chat, 18.12.2026): (a) – required.

### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->

Released on 18.12.2026 (pkrantz in the chat, entered by the main session)

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

### Changed

- **Rule TC-6** in `domain/tool_certification/README.md`: the text of the contract; "Not enforced yet" → "Enforced in:
  `@NotNull @CertificationDate` on the request body and the command (`400`); `ToolCertification.of()` (the time)"; the
  command table has `certifiedOn`; three "Why" below TC-6 – 12:00 workshop time (issue #22), the lower limit
  01.01.2000 (open question 1), the required field (open question 3, replaces "without a date the current time").
- **No exception, no code, no event, no migration**; `ddd-overview.md` unchanged (no use case, event or aggregate).
- `shared/validation/CertificationDate.java` + `CertificationDateValidator.java` (new) – modelled on `@DateOfBirth`:
  `null` valid (combined with `@NotNull`), from `LocalDate.of(2000, 1, 1)` (private constant) up to
  `WorkshopTime.today()`, both ends included.
- `ToolCertificationCommands.CreateToolCertificationCommand` – `@NotNull @CertificationDate LocalDate certifiedOn`.
- `ToolCertification.of(command)` – `certifiedAt`: `certifiedOn` today → `Instant.now()`, an earlier day → that day
  `LocalTime.NOON` in `WorkshopTime.ZONE` (constant `TIME_OF_AN_EARLIER_DAY` with its why; helper `certifiedAt`).
- `use_case/ToolCertificationCreate.process(customerIds, toolId, certifiedBy, @NotNull @CertificationDate LocalDate
  certifiedOn)` – one day for the batch, passed into each command; the order of the checks of TC-4 is unchanged.
- `web/ToolCertificationApiModel.BatchCertifyRequestBody` – `@NotNull @CertificationDate LocalDate certifiedOn`;
  `ToolCertificationController.createToolCertifications` passes it.
- Bruno `api/tool certification/Certify customers.bru` – the body sends `"certifiedOn": "2026-12-11"`.
- Tests: `CommandBuilder.createToolCertificationCommand()` defaults to `certifiedOn(WorkshopTime.today())`; the
  integration fixture `SchaffbarApi.certifyCustomers` sends `certifiedOn` = today (every acceptance test that certifies
  goes through it – without the field it would now get `400`).

### Contract

As in the spec, with the answer to open question 3 – **one deviation from section 1**: `certifiedOn` is **required**.

- `POST /api/v1/tool-certifications/batch`, body `{ "customerIds": [...], "toolId": "...", "certifiedBy": "...",
  "certifiedOn": "2026-12-11" }` – `certifiedOn` a `LocalDate` as `yyyy-MM-dd`, **not nullable**: missing, `null`, a
  day after today (workshop time), a day before 2000-01-01 or a string that is no ISO date answer `400` without `code`
  (a `ProblemDetail`, nothing created). Success `204` as before.
- Response `ToolCertificationApiDto` unchanged – `certifiedAt` (`Instant`, not null): today → the moment of the request,
  an earlier day → 12:00 Berlin of that day (`"2026-12-11T11:00:00Z"` in winter, `…T10:00:00Z` in summer).
- Event `TOOL_CERTIFICATION_CREATED` unchanged – it carries the resulting `certifiedAt`; the event's own `timestamp`
  keeps the moment of entering.
- For the portal: `BatchCertifyRequest.certifiedOn: string` (required, `yyyy-MM-dd`) – the portal already always sends
  the chosen day (contract row "portal behaviour"), so nothing changes there except that the field is not optional.
  No new error code, no translation from the backend.

### Tests

- `shared/validation/CertificationDateValidatorTest` (new): today, yesterday, 01.01.2000 accepted; tomorrow,
  31.12.1999, the two-digit year `0026-10-12` rejected; `null` accepted (for `@NotNull`).
- `ToolCertificationTest`: `of_today_isCertifiedAtTheCurrentTime` (bracketed by `Instant.now()` before and after),
  `of_anEarlierDay_isCertifiedAtNoonOfTheWorkshop` – 2026-03-29 (the day of the DST change) → `10:00Z`, 2025-12-11 →
  `11:00Z`.
- `ToolCertificationCreateTest`: `certifiesEveryCustomerOnTheGivenDay` – the day reaches every command; the rejections
  pass today.
- `ToolCertificationControllerTest`: `createToolCertifications_passesTheIdsAndTheDayAndIs204`;
  `createToolCertifications_withAnInvalidDay_is400` – no day, `null`, tomorrow, 1999-12-31, `0026-10-12`,
  `"11.12.2026"`; the existing `400` / `404` / `409` tests send a valid day.
- No acceptance test: TC-6 is a format rule and reads no database – skill `backend-testing` allows one but does not ask
  for it, so per the scope none was written; the acceptance tests that certify run with today through the fixture.
- `mvn -q spotless:apply`, then `mvn -q test`: **738 tests in 91 classes, 0 failures, 0 errors, 0 skipped**
  (counted from `target/surefire-reports/`, integration tests with Docker included).

### For the deploy

- Backend restart; **no migration**. Backend and portal go together: the backend now answers `400` to a request without
  `certifiedOn` – a portal of today (without the date field) cannot certify against the new backend.

### Not done, not checked

- Nothing of the portal.
- Not checked against the running backend (no request sent).
- Across midnight the validator's "today" can become "yesterday" in `of()` → 12:00 of that day instead of the current
  time – accepted in the spec (section 1, hints), not handled.

### Open questions of the backend

- [x] **3. The use case cannot take a nullable `certifiedOn`.** The scope says `ToolCertificationCreate.process(…)` gets
  a fourth parameter `@CertificationDate LocalDate certifiedOn`, nullable (`null` = today). The strict ArchUnit rule
  `BeanArchitectureTest.beanParametersAreValidated` (skill `backend-use-case`, "Input … every parameter validated";
  table "Tests that enforce it") requires `@NotNull`, `@NotEmpty` or `@NotBlank` on every object parameter of a public
  method of a service, use case, read facade or controller – the only exception is an optional `@RequestParam`. Run:
  `Rule '… should annotate every object parameter with @NotNull, @NotEmpty or @NotBlank' was violated (1 times):
  ToolCertificationCreate.process(List, ToolId, CustomerId, LocalDate)`. No bean in the backend has a nullable
  parameter today. Options:
  - (a) **The controller fills a missing date with today** – `ToolCertificationController.createToolCertifications`
    passes `isNull(requestBody.certifiedOn()) ? WorkshopTime.today() : requestBody.certifiedOn()` (comment: missing =
    today, TC-6); `process(…, @NotNull @CertificationDate LocalDate certifiedOn)`; the command field
    `@NotNull @CertificationDate LocalDate certifiedOn` (`CommandBuilder` default `WorkshopTime.today()`); `of()`
    unchanged: today → `Instant.now()`, an earlier day → 12:00. The API contract stays exactly as in the spec (the
    field optional, missing or `null` = the current time); only the place where "missing" becomes "today" moves from
    the entity to the controller – a small default in the controller, which otherwise only translates.
  - (b) **Allow a nullable parameter in the ArchUnit rule** – e.g. a parameter annotated `@Nullable`
    (`org.jspecify.annotations` or Spring's) is skipped by `beanParametersAreValidated`; the use case keeps the
    signature of the scope. A new mechanism: the rule, its try against a violation, and the skills `backend-use-case`
    / `backend-aggregate` (and `backend-testing`, table of ArchUnit rules) change with it.
  - (c) **The API field becomes required** (`@NotNull @CertificationDate`) – the portal always sends it anyway; but it
    changes the contract against issue #22 ("ohne Datum wie heute der aktuelle Zeitpunkt") and the Bruno request must
    carry the date.
  - Recommendation: (a) – no rule and no skill change, the contract as released, the use case and the command get an
    explicit day; across midnight the controller's "today" becomes "yesterday" in `of()` and gets 12:00 – the same
    harmless case the spec already accepts for the validator.
  Answer (pkrantz in the chat, 19.12.2026): (c) – `certifiedOn` becomes required in the API
  (`@NotNull @CertificationDate`); a request without it answers `400`. This replaces "missing = the current time" of
  issue #22 and of section 1; the Bruno request sends the date.

### Change after the portal

The changed answer to open question 1 (19.12.2026): the lower limit of TC-6 is **01.01.2025** instead of 01.01.2000.

- `shared/validation/CertificationDateValidator` – `EARLIEST_CERTIFICATION_DATE = LocalDate.of(2025, 1, 1)`, its comment
  now the business reason (certifications only since 2025, an earlier day is a typo); `CertificationDate` – comment and
  default message „must lie between 2025-01-01 and today".
- `domain/tool_certification/README.md` – TC-6 "any day from 01.01.2025 up to today"; the "Why" of the lower limit
  replaced: a business limit, it replaces "no lower limit" of issue #22 and the plausibility limit 01.01.2000
  (18.12.2026 → 19.12.2026).
- Tests: `CertificationDateValidatorTest` – `isValid_firstDayOf2025_isAccepted`, `isValid_lastDayOf2024_isRejected`
  (instead of 01.01.2000 / 31.12.1999; the two-digit year `0026-10-12` stays rejected);
  `ToolCertificationControllerTest.createToolCertifications_withAnInvalidDay_is400` – "before 01.01.2025" sends
  `2024-12-31`. The days in `ToolCertificationTest` (2025-12-11, 2026-03-29) and the Bruno request (`2026-12-11`) lie
  after the limit – unchanged.
- Contract for the portal: a day before **2025-01-01** answers `400` without `code`; everything else as above.
- `mvn -q spotless:apply`, then `mvn -q test`: **738 tests in 91 classes, 0 failures, 0 errors, 0 skipped**.
- For the deploy: unchanged – backend restart, no migration, together with the portal. Existing certifications dated
  before 2025 (if any) stay as they are – the rule checks input only.

### Fix after the review

- Finding "TC-6 still says „(default today)“ while the backend has no default" (section 5, the second "should"):
  `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/domain/tool_certification/README.md` – TC-6 now reads
  "The date of the certification is given when certifying (the portal starts with today) – any day from 01.01.2025 up
  to today; today is the current time, an earlier day 12:00 workshop time". The default is named as the portal's start
  value, so the rule agrees with its "Why" that `certifiedOn` is required (`400` without it). No code changed.
- `mvn -q test`: **738 tests in 91 classes, 0 failures, 0 errors, 0 skipped**.

### Fix after the review (batch command)

- Finding "`ToolCertificationCreate.process(…)` takes four values" (section 5, the last "should"; the new rule "At most
  two values" in skill `backend-use-case`, "Input"):
  - `domain/tool_certification/ToolCertificationCommands` – new batch command `CreateToolCertificationsCommand(
    @NotEmpty List<@NotNull @Valid CustomerId> customerIds, @NotNull @Valid ToolId toolId, @NotNull @Valid CustomerId
    certifiedBy, @NotNull @CertificationDate LocalDate certifiedOn)` with `@Builder` / `@Validated`.
  - `use_case/ToolCertificationCreate.process(@NotNull @Valid CreateToolCertificationsCommand command)` – the order of
    the checks of TC-4 unchanged; per customer a `CreateToolCertificationCommand` built in the helper
    `toCreateToolCertificationCommand(command, customerId)`.
  - `web/ToolCertificationApiModel` – MapStruct `toCreateToolCertificationsCommand(BatchCertifyRequestBody)` (section
    "mapping request body to command"); `ToolCertificationController.createToolCertifications` maps the body and calls
    `process(command)`.
  - `domain/tool_certification/README.md` – command table: `CreateToolCertificationsCommand` (customerIds, toolId,
    certifiedBy, certifiedOn → `ToolCertificationCreate`) and `CreateToolCertificationCommand` "one per customer of
    the batch".
  - Tests: `CommandBuilder.createToolCertificationsCommand()` (one random customer, random tool and instructor, today);
    `ToolCertificationCreateTest` – every test builds the batch command, `expectCertifiedInOrder(command)` checks one
    `CreateToolCertificationCommand` per customer in order with the tool, instructor and day of the batch;
    `ToolCertificationControllerTest` – the requests are `Json.write(command)`, `expectCreated(command)`,
    `givenCreateRejectedWith(command, rejection)`; "without instructor" sends `"certifiedBy": null`; the invalid-day
    cases keep their hand-written bodies.
- Contract: unchanged – the request body, the answers and the Bruno request are the same; nothing for the portal.
- `mvn -q spotless:apply`, then `mvn -q test`: **738 tests in 91 classes, 0 failures, 0 errors, 0 skipped**.

### Fix after the second review

- Finding "the new `private static` helper stands after the instance helpers" (section 5, "Second review"):
  `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/use_case/ToolCertificationCreate.java` –
  `toCreateToolCertificationCommand(…)` moved to the top of the `// helper` section, before `ensureIsInstructor`,
  `ensureCustomerExists` and `ensureIsNoInstructor` (member order of `schaffbar-backend/AGENTS.md`, "Formatting").
  No other change.
- `mvn -q spotless:apply`, then `mvn -q test`: **738 tests in 91 classes, 0 failures, 0 errors, 0 skipped**.

## 3. Portal report

<!--
- Changed: API layer, feature, pages and dialogs, translations de/en.
- Decisions entered in a feature's README.md.
- Specs, result of `npm run check`.
- For the browser check: which pages, states and dialogs to look at in the browser and how each state comes about
  (which request is simulated with which response).
- Deviations from the contract, not done, open questions.
-->

### Changed

All paths below `schaffbar-portal/src/app/`.

- **API layer:** `shared/api/tool-certifications/tool-certification.api-model.ts` – `BatchCertifyRequest.certifiedOn:
  string` (`yyyy-MM-dd`, required as in the backend report).
- **Feature model and mapper:** `tools/tool-certification.model.ts` – `BatchCreateToolCertificationsCommand.certifiedOn:
  Date`; `tools/tool-certification.mapper.ts` – `toBatchCertifyRequest` formats it with `date-fns`
  `format(…, 'yyyy-MM-dd')` (a local `ISO_DATE` as in `users/user.mapper.ts`).
- **Validators (new):** `tools/tool-certification.validators.ts` – exported constant `CERTIFICATION_DATE_MIN`
  (01.01.2000), `certificationDateRange(today = new Date())` (`max` = start of today, moves with the day),
  `validateCertificationDate(path)`: `required`, then by the day `certifiedOnTooEarly` / `certifiedOnInFuture` with the
  message keys of the contract.
- **Dialog „Einweisungen eintragen“:** `tools/components/create-tool-certifications-form/` – a local form model
  `{ certifiedOn: Date | null }` starting with today, `form(…)` with `validateCertificationDate`; the dialog is now
  wrapped in `<form [formRoot]>` (`display: contents`), the save button is `type="submit"` and keeps `[disabled]="!canSave()"`
  (an instructor and at least one person); `batchCreateToolCertifications()` runs through `submit()` (marks the date
  touched, closes only when valid) and puts `certifiedOn` into the command. The field „Datum der Einweisung“: label above,
  datepicker with `[min]` = 01.01.2000 / `[max]` = today, toggle, hint „Standard: heute“, `schbar-field-error` in
  `mat-error`, no placeholder; next to „Eingewiesen von“ in a grid `.fields` (`repeat(auto-fit, minmax(220px, 1fr))`,
  one column on the phone). Without instructors the whole block (select and date) is replaced by the hint
  `noCertifiers`, as before. „Eingewiesen von“ and the person selection stay plain signals.
- **Enter in the person search:** with the `<form>`, Enter in the search field would submit (save) the dialog; the search
  input gets `(keydown.enter)="$event.preventDefault()"` – Enter there does nothing, as before.
- **Shared field error:** `shared/components/field-error/field-error.component.ts` – with `[min]` / `[max]` the
  datepicker adds its own errors `matDatepickerMin` / `matDatepickerMax` (no text, shown as „… ist ungültig“) **before**
  the form's validators, so the contract's texts never showed. `schbar-field-error` now skips these two kinds when the
  field has another error (constant `DATEPICKER_RANGE_ERRORS`). No visible change elsewhere: the date of birth's
  out-of-range error has no message of its own and still reads „Geburtsdatum ist ungültig“; a date that cannot be parsed
  (`matDatepickerParse`) still shows „… ist ungültig“. The rule is in skill `portal-form`, "Date field".
- **Translations** `public/i18n/de.json` / `en.json` under `tools.dialogs.createCertifications`: `certifiedOn`
  „Datum der Einweisung“ / "Date of certification", `certifiedOnHint` „Standard: heute“ / "Default: today",
  `errors.certifiedOnInFuture` „{{field}} darf nicht in der Zukunft liegen“ / "{{field}} cannot be in the future",
  `errors.certifiedOnTooEarly` „{{field}} darf nicht vor dem 01.01.2000 liegen“ / "{{field}} cannot be before 1 January
  2000"; the empty field uses `shared.errors.required` („Datum der Einweisung ist erforderlich“).

### Decisions

- `tools/README.md`, "Tool detail": **Date of the certification** (2026-12-19) – the field next to „Eingewiesen von“,
  one day for the batch, starts with today, required, 01.01.2000 up to today; not shown without instructors.
- Skill `.agents/skills/portal-form/SKILL.md`, "Date field": the datepicker's own `matDatepickerMin` / `Max` come first;
  `schbar-field-error` shows the validator's error before them.
- No entry "Enforced only in the portal" in the aggregate README – the backend checks the same range (`@CertificationDate`).
- No change of the artboard – the field was already drawn; the errors are not.

### Tests

- `tools/tool-certification.validators.spec.ts` (new): the range (01.01.2000 to the start of today, moves with the day);
  the validator with a faked clock – today (also 23:59), eight days ago and 01.01.2000 valid; `null` → `required`;
  tomorrow → `certifiedOnInFuture`; 31.12.1999 and the year 0026 → `certifiedOnTooEarly`.
- `tools/tool-certification.mapper.spec.ts`: the day is sent as `yyyy-MM-dd`, also a local 23:30 stays that day.
- `tools/components/create-tool-certifications-form/…component.spec.ts` (clock faked to 19.12.2026 14:05, German date
  adapter): the field starts with „19.12.2026“ and shows the hint; the datepicker's min / max are 2000-01-01 /
  2026-12-19; a typed „11.12.2026“ reaches the command; „20.12.2026“, „12.10.26“, „31.12.1999“ and an emptied field each
  show their error (`…errors.certifiedOnInFuture`, `…errors.certifiedOnTooEarly` twice, `shared.errors.required`) and
  do not close; the existing save test expects `certifiedOn: new Date(2026, 11, 19)`; Enter in the search is prevented;
  without instructors there is no date field.
- `shared/components/field-error/field-error.component.spec.ts`: a validator's error is shown before a
  `matDatepickerMax`.
- `tools/pages/tool-detail/tool-detail.store.spec.ts` (the request body has `certifiedOn: '2026-12-11'`) and
  `tool-detail-tab-certifications.component.spec.ts` (the command has `certifiedOn`) adjusted.
- `npm run check`: lint, Prettier, spec types and build clean; **638 tests in 112 files, all passed**.

### For the browser check

- **Tool detail → tab „Einweisungen“ → „Einweisungen eintragen“** of a tool with instructors (any tool from `GET
  /api/v1/tools` whose `instructorIds` is not empty), desktop and phone:
  - default: „Eingewiesen von“ and „Datum der Einweisung“ side by side (desktop), one below the other (phone); the date
    shows today (`dd.MM.yyyy`), hint „Standard: heute“, the datepicker toggle; how the two fields and their hints line
    up.
  - the datepicker: days after today and before 01.01.2025 cannot be picked.
  - typed „20.12.2026“ (tomorrow at the time of the check), „12.10.26“ (the year 26), „31.12.2024“ and an emptied
    field: with an instructor and a person picked, „Einweisungen eintragen“ shows at the field „Datum der Einweisung
    darf nicht in der Zukunft liegen“, „… darf nicht vor dem 01.01.2025 liegen“ (both), „Datum der Einweisung ist
    erforderlich“ and does not close; the error also shows once the field loses focus. Also the error state on the phone (the two columns stacked).
  - Enter in the person search does not save.
  - saving with an earlier day: the request `POST /api/v1/tool-certifications/batch` – intercept it and answer `204`
    without sending it (nothing written) – carries `"certifiedOn": "yyyy-MM-dd"` of the chosen day; with today
    unchanged, today's date.
  - a `400` of the backend (simulate on the batch request): the store's error handling is unchanged – only look that
    nothing new breaks.
- **The same dialog of a tool without instructors** (simulate `GET /api/v1/tools/<id>` with `instructorIds: []`): only
  the hint „Noch keine Einweiser …“, no date field, save disabled.
- English (`en`): the label „Date of certification“, hint "Default: today" and the two errors.

### Deviations, not done, open questions

- No deviation from the contract. Built on the backend report: `certifiedOn` required – the portal always sends it.
- Beyond the scope, needed for the contract's texts: the change of `schbar-field-error` (see "Changed") and the Enter
  guard of the person search (keeps the behaviour of today after wrapping the dialog in a `<form>`).
- Not checked in the browser (next role); not run against the backend.
- Open questions: none.

### Change after the portal

The maintainer changed the lower limit of TC-6 (open question 1, "Changed answer", 19.12.2026): **01.01.2025**
instead of 01.01.2000 – a business limit, the workshop has certifications only since 2025. Changes what the user sees:
the datepicker offers no day before 01.01.2025, and the error reads „{{field}} darf nicht vor dem 01.01.2025 liegen“.

- `schaffbar-portal/src/app/tools/tool-certification.validators.ts` – `CERTIFICATION_DATE_MIN = new Date(2025, 0, 1)`,
  the comment gives the new reason (a typed two-digit year is still caught).
- `schaffbar-portal/public/i18n/de.json` / `en.json` – `tools.dialogs.createCertifications.errors.certifiedOnTooEarly`:
  „{{field}} darf nicht vor dem 01.01.2025 liegen“ / "{{field}} cannot be before 1 January 2025".
- `schaffbar-portal/src/app/tools/README.md` – the decision "Date of the certification" says 01.01.2025 and the reason.
- Specs: `tool-certification.validators.spec.ts` (01.01.2025 valid, 31.12.2024 and the year 0026 too early),
  `create-tool-certifications-form.component.spec.ts` (datepicker min `2025-01-01`, typed „31.12.2024“ too early).
- "For the browser check" above adapted (01.01.2025, „31.12.2024“).
- `npm run check`: lint, Prettier, spec types and build clean; **638 tests in 112 files, all passed**.
- The backend's limit read (not changed): `CertificationDateValidator` has `LocalDate.of(2025, 1, 1)` – both sides say
  01.01.2025.

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

Checked on 19.12.2026 (browser clock Sat 19.12.2026 15:18 CET) against the running local backend. The dev server was
started for the check and stopped afterwards. In every Playwright call that navigated, `unrouteAll` ran first and every
request to `http://127.0.0.1:5000` except `GET` was blocked. `POST /tool-certifications/batch` was answered in the
route (`204` or `400`), so nothing reached the backend. Screenshots are in
`/tmp/claude-1000/s/924312715575/scratchpad/`.

### Looked at

All at desktop size, 1440 × 1000. The dialog „Einweisungen eintragen“ was opened on the tool detail of „Bandsäge“
(real data, instructor Erika Musterfrau), tab „Einweisungen“.

- **Default** (`tc6-01-default.png`): „Eingewiesen von“ and „Datum der Einweisung“ sit side by side, two columns of
  269 px each. The labels, the 44 px inputs and the hints line up: labels at y 157, inputs at y 183, both hints at
  y 233. The date shows „19.12.2026“ with the hint „Standard: heute“, the calendar toggle and no placeholder. The
  content does not scroll (`scrollHeight` = `clientHeight` = 552), and the page does not scroll sideways. With no
  person picked, the save button is disabled.
- **Datepicker** (`tc6-02-picker-dec2026.png`, `tc6-03-picker-years.png`, `tc6-04-picker-jan2025.png`): 20.–31.12.2026
  are disabled and „next month“ is disabled. In the year view, 2003–2024 are disabled and 2025/2026 can be picked.
  01.01.2025 can be picked and „previous month“ is disabled in January 2025. Picking 18.12.2026 in the calendar sets
  „18.12.2026“.
- **Typed dates, saved with an instructor and a person picked** (`tc6-05-error-future.png`,
  `tc6-05-error-twoDigit.png`, `tc6-05-error-before2025.png`, `tc6-05-error-empty.png`):
  - „20.12.2026“ shows „Datum der Einweisung darf nicht in der Zukunft liegen“.
  - „12.10.26“ and „31.12.2024“ show „Datum der Einweisung darf nicht vor dem 01.01.2025 liegen“.
  - An emptied field shows „Datum der Einweisung ist erforderlich“.
  - In every case the dialog stayed open and no request was sent. The save button stays enabled, as the contract
    says.
- **Error on blur:** in a fresh dialog, „20.12.2026“ shows no error while typing and shows the error after Tab. The
  error goes away after a valid day (11.12.2026) and Tab.
- **Enter in the person search:** typed „Bauer“ with a person picked, then Enter. The dialog stays open, the list is
  filtered and nothing is sent (`tc6-06-after-enter-in-search.png`).
- **Saving** (`POST …/batch` answered `204` in the route; captured bodies):
  - An earlier typed day sends `"certifiedOn":"2026-12-11"`. The dialog closes with the snackbar „Einweisung
    eingetragen“ (`tc6-07-after-save-earlier-day.png`).
  - Today, unchanged, sends `"certifiedOn":"2026-12-19"`.
  - A day picked in the calendar with two people sends `"certifiedOn":"2026-12-18"` with both ids.
- **A `400` of the backend** (simulated on the batch request as a `ProblemDetail` without `code`): the dialog closes
  and the snackbar „Die Änderung konnte nicht gespeichert werden.“ appears – the store's error handling as before
  (`tc6-08-after-400.png`).
- **Tool without instructors** (simulated: `GET /tools/<id>` fetched for real and answered with `instructors: []`):
  only the hint „Noch keine Einweiser – zuerst im Tab „Details“ einen Einweiser hinzufügen.“ appears. There is no
  date field, and save stays disabled with a person picked (`tc6-09-no-instructors.png`).
- **English** (simulated: `/i18n/de.json` answered with the content of `en.json`, because the portal's language is
  fixed to `de`): the label is „Date of certification“ and the hint „Default: today“. The errors are „Date of
  certification cannot be in the future“, „… cannot be before 1 January 2025“ and „… is required“
  (`tc6-10-en-default.png`, `tc6-11-en-error.png`).
- **A date that cannot be parsed** („abc“, beyond the list): the field shows „Datum der Einweisung ist ungültig“
  (`tc6-12-unparseable.png`).
- **Console:** no zod or Angular error. The only error is the simulated `400` („Failed to load resource“). No
  translation key showed on screen.

### Findings

- **should – the calendar toggle's `aria-label` is English** – dialog „Einweisungen eintragen“, every state, 1440
  wide. The `mat-datepicker-toggle` button is announced as „Open calendar“ (Material's `MatDatepickerIntl` default),
  but `AGENTS.md` of the portal says every text goes through the translations. This was already the case and was not
  caused by this task: the date of birth in `new-user-form` / `update-user-form` uses the same toggle, and the portal
  provides no `MatDatepickerIntl`. It fits better as an issue of its own than as a change of this task. Screenshot:
  none (it is not visible).
  Decision pkrantz (in the chat, 19.12.2026): ignore – no issue, no change.
  State: not fixed – the maintainer's decision.

No **must** finding.

### Not checked

- The phone (< 600 px, the two columns stacked, including the error state): skill `portal-design`, "Phone", defers
  it (issue #9), although section 3 lists it.
- The real backend's answer to the batch request (`204` with an earlier day, `400` for tomorrow / 31.12.2024): never
  sent, because the database is the real one. The bodies were checked in the route.
- The certification tables after a save showing the chosen day: the save was simulated, so no new certification
  exists to be shown.
- Dark mode: not part of the contract.

## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

Reviewed on 19.12.2026 against base `3bf5108`: every staged file of the task (`TODO.md` is not part of it), read
completely, against section 1 with the answers to open questions 1 (changed: 01.01.2025), 2 and 3, `AGENTS.md`,
`schaffbar-backend/AGENTS.md`, `schaffbar-portal/AGENTS.md`, the skills `backend-aggregate`, `backend-testing`,
`backend-use-case` (input), `business-rule`, `portal-form`, `portal-dialog` ("Form dialogs"), `portal-testing`,
`portal-feature` ("Mapper"), the precedent `@DateOfBirth` / `validateDateOfBirth`, `tools/README.md` and the artboard's
field. Tests not run – no finding depends on them.

### Findings

- **should – the skill's README example still says TC-6 is not enforced** – `.agents/skills/backend-aggregate/SKILL.md`
  lines 585–586 ("README", the example of a rule list) show `TC-6 … Not enforced yet: issue #22 – certifiedAt is always
  the current time`, which this change makes false; the skill is read as the truth about the code (ADR 0008). Change:
  take a rule that is still not enforced as the example (TC-7, issue #23). Outside the spec's scope – the maintainer
  decides whether it goes into this change. State: open.
  Decision pkrantz (in the chat, 19.12.2026): into this change – TC-7 (issue #23) as the example.
  State: fixed (main session on the maintainer's word, 19.12.2026 – `.agents/skills/backend-aggregate/SKILL.md`, the
  example now TC-7).
- **should – TC-6 still says "(default today)" while the backend has no default** –
  `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/domain/tool_certification/README.md` line 48; the
  rule text of the contract was written before the answer to open question 3, and line 57 of the same entry now says
  `certifiedOn` is required and a request without it answers `400` – the default is only the portal's start value.
  Change: say where the default lives, e.g. "(the portal starts with today)", so the rule and its "Why" agree. State:
  open.
  State: fixed (role backend, called again, 19.12.2026 – "Fix after the review" in section 2).
- **should – changes outside the scope of section 1** – `schaffbar-portal/src/app/shared/components/field-error/
  field-error.component.ts` (+ spec), skill `portal-form` "Date field" (lines 189–191) and the Enter guard of the
  person search (`create-tool-certifications-form.component.html` line 235) are not in "Scope". The code holds what it
  claims: without the field-error change the dialog spec's "a day in the future" / "before 01.01.2025" cases and the
  new field-error spec fail (the datepicker's `matDatepickerMin` / `Max` would come first and read „… ist ungültig“), and
  without the guard Enter in the search would submit the new `<form>`. The field-error change applies to every date
  field with `[min]` / `[max]` – today only the date of birth, whose validator error has no message, so its text stays
  „… ist ungültig“. Change: none in the code – the maintainer accepts the extension with the merge. State: open.
  Decision pkrantz (in the chat, 19.12.2026): accepted – the extension stays in this change.
  State: no change needed – accepted by the maintainer.

- **should (maintainer in the chat, 19.12.2026) – `ToolCertificationCreate.process(…)` takes four values** –
  `customerIds`, `toolId`, `certifiedBy`, `certifiedOn`; every other use case takes at most two or a command.
  Decision pkrantz (in the chat, 19.12.2026): a new rule in skill `backend-use-case`, "Input" – at most two values, a
  third makes them a command of the aggregate; `ToolCertificationCreate` takes a batch command
  `CreateToolCertificationsCommand` (in `ToolCertificationCommands`) and builds the existing
  `CreateToolCertificationCommand` per customer. The skill rule was entered by the main session on the maintainer's
  word. State: fixed (role backend, called again, 19.12.2026 – "Fix after the review (batch command)" in section 2).

No **must** finding.

### Looked at without a finding

- Contract: `certifiedOn` (`LocalDate`, `@NotNull @CertificationDate`) on `BatchCertifyRequestBody`,
  `CreateToolCertificationCommand` and `ToolCertificationCreate.process` (ArchUnit-conform after open question 3);
  01.01.2025 to `WorkshopTime.today()`, both included, no `LocalDate.now()` / `@PastOrPresent`; `400` without code;
  `of()` – today → `Instant.now()`, earlier → `LocalTime.NOON` in `WorkshopTime.ZONE`, a named constant with its why;
  response, event payload, migration and `ddd-overview.md` unchanged; Bruno sends the day.
- Portal: `BatchCertifyRequest.certifiedOn: string`, command `certifiedOn: Date`, mapper with `format(…, 'yyyy-MM-dd')`;
  `tool-certification.validators.ts` (`required`, too early / in the future by the day, exported
  `CERTIFICATION_DATE_MIN`, the range from a function); the dialog – local form model, `form(…)` + `submit()`, label /
  `for` / `id`, `full-width`, `subscriptSizing="dynamic"`, `schbar-field-error` in `mat-error`, `[min]` / `[max]`, hint,
  no placeholder, `.fields` grid, `form { display: contents; }` as the other form dialogs, save button `type="submit"`
  with its old condition, no date field without instructors; translations de/en with the contract's texts (01.01.2025),
  no unused key; the decision with its date in `tools/README.md`.
- Tests: validator unit test (both limits, two-digit year, tomorrow, `null`); entity test of `of()` (today bracketed by
  the clock, an earlier day in summer, on the DST day and in winter); use case test (the day reaches every command);
  controller tests (the day passed, `400` for missing, `null`, tomorrow, 2024-12-31, `0026-10-12`, a non-ISO string,
  nothing created); no acceptance test – `backend-testing` does not ask for one for a format rule. Portal specs
  (validator with a faked clock, mapper incl. 23:30, dialog: default, min / max, chosen day, the four errors without
  closing, Enter, no field without instructors; store and tab specs adjusted). Each would fail without its part of the
  change.
- Reports: the claims of sections 2 and 3 (classes, test names, the deviation of open question 3, the change to
  01.01.2025 on both sides) match the code. The test counts (738 / 638) were not re-run.

### Not reviewed

- The test counts and `mvn -q test` / `npm run check` (not run).
- The phone layout and the running backend (not part of a review; section 4 names them as not checked).
- The prototype artboard beyond the field's label, hint and position.

### Second review

Reviewed on 19.12.2026, asked by the maintainer: the changes since the first review – the fixes of the findings
above, "Fix after the review" and "Fix after the review (batch command)" in section 2, and the skill changes in
`.agents/skills/backend-use-case/SKILL.md` ("Input", checklist) and `.agents/skills/backend-aggregate/SKILL.md`
("README"). Read completely: `ToolCertificationCommands`, `ToolCertificationCreate`, `ToolCertificationApiModel`,
`ToolCertificationController`, the aggregate README, `CommandBuilder`, `ToolCertificationCreateTest`,
`ToolCertificationControllerTest`; against `schaffbar-backend/AGENTS.md` and the skills `backend-use-case`,
`backend-aggregate` ("Commands", "README"), `backend-rest-api` (API model sections) and `backend-testing`. Tests not
run.

#### Findings

- **should – the new `private static` helper stands after the instance helpers** –
  `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/use_case/ToolCertificationCreate.java` line 69,
  `toCreateToolCertificationCommand(…)` after `ensureIsInstructor`, `ensureCustomerExists`, `ensureIsNoInstructor`;
  `schaffbar-backend/AGENTS.md`, "Formatting", member order: private static methods come before package-private and
  private instance methods (IntelliJ "Rearrange code") – the only file of `core_pos` where a private static method
  follows a private instance method. Change: move `toCreateToolCertificationCommand` to the top of the `// helper`
  section. State: open.
  State: fixed (role backend, called again, 19.12.2026 – "Fix after the second review" in section 2).

No **must** finding.

#### Looked at without a finding

- The first review's findings: the skill example is now TC-7 with the same text as the aggregate README; TC-6 reads
  "is given when certifying (the portal starts with today)" and agrees with its "Why" (required, `400`); the scope
  extension of the portal stays as accepted.
- The new rule "At most two values" (`backend-use-case`, "Input", with its why and date; the checklist says "at most
  two"): it agrees with `backend-aggregate`, "Commands" ("worth it when a change carries more than one or two values");
  no other use case breaks it – every other `process` takes one or two values or a command.
- `CreateToolCertificationsCommand` in `ToolCertificationCommands`: `@Builder` / `@Validated`, every field validated
  (`@NotEmpty List<@NotNull @Valid CustomerId>`, `@NotNull @Valid`, `@NotNull @CertificationDate`); `process(@NotNull
  @Valid …)`, so `@CertificationDate` is still checked at the use case; the order of the checks of TC-4 unchanged; one
  `CreateToolCertificationCommand` per customer with the batch's tool, instructor and day.
- `ToolCertificationApiModel.toCreateToolCertificationsCommand` (MapStruct, `unmappedTargetPolicy = ERROR`) in the
  section `// mapping request body to command`, in the order of skill `backend-rest-api`; the controller maps and calls
  `process(command)`, as `RfidReaderController`. Contract, Bruno and portal unchanged.
- README command table: both commands with their fields and use case.
- Tests: `CommandBuilder.createToolCertificationsCommand()` (random ids, today); the use case test builds the batch
  command and checks one command per customer in order, including the day; every rejection unchanged with "nothing
  created". The controller test sends `Json.write(command)` (as `CustomerControllerTest` / `RfidReaderControllerTest`)
  and verifies `process(command)` with record equality – so the success test proves the mapping of all four fields,
  `certifiedOn` included; "without instructor" sends `certifiedBy: null`; the invalid days keep their hand-written
  bodies (a broken or missing day cannot be built as a command).
- The names `CreateToolCertificationsCommand` / `CreateToolCertificationCommand` differ by one letter – the
  maintainer's decision, written in the skill; no finding.

#### Not reviewed

- `mvn -q test` (not run; section 2 reports 738 tests, 0 failures) and the formatting beyond the member order
  (Spotless runs in the build).
- The portal – unchanged since the first review.
