# Staff check a person in and out of the workshop in the portal when the gate or the tag fails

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

- **Source:** issue #8 "Manuell ein- und auschecken (Ersatz, wenn Tor oder Tag fehlt)"; artboards `UserDetail`
  (Tweak `sessionState` = `checkedIn` / `none`), `CheckInDialog` (Tweaks `state` = `confirm` / `alreadyIn` / `error`,
  `session` = `open`), `CheckOutDialog` (Tweaks `state` = `confirm` / `alreadyOut` / `error`, `tools` = `none`)
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

Today a person can only check in and out with the RFID tag at the gate keepers (WU-8). When a gate is out of order,
the tag is missing or – as right now – there are no readers at all, nobody can use the workshop or be billed. Staff
get "Einchecken …" / "Auschecken …" in the header of the user page; each opens a dialog that checks the person in or
out **at the current time** (a time is never entered), under the same rules as at the gate. Every workshop visit
also records whether its check-in and its check-out were made at the gate or in the portal, for later analysis; the
portal does not show it yet.

### Today

**Backend** (`schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`)

- Rules in `domain/workshop_usage/README.md`: WU-1 (one running visit, `CustomerAlreadyInWorkshopException`,
  `CUSTOMER_ALREADY_IN_WORKSHOP`, `409`; two requests at the same time → `500`, accepted 2026-11-22), WU-2 (leaving
  needs a running visit, `NoRunningWorkshopUsageFoundException`, `NO_RUNNING_WORKSHOP_USAGE_FOUND`), WU-4 (first
  check-in starts the session), WU-5 (checking out stops the tool usages), WU-7 (billing per started hour), WU-8
  (check-in / check-out only at the gate keepers), WU-9 (checking out needs an open session,
  `NoOpenWorkshopSessionException`, `NO_OPEN_WORKSHOP_SESSION`). The next free id is **WU-10** (WU-3 and WU-6 are
  gone and are not reused).
- `use_case/WorkshopUsageStart.process(CustomerId)` – customer exists (`404`), open session or a new one (WU-4),
  `WorkshopUsageService.startWorkshopUsage(customerId, workshopSessionId)` (WU-1).
  `use_case/WorkshopUsageStop.process(CustomerId)` – customer exists, open session (WU-9),
  `ToolUsageService.stopToolUsages` (WU-5), `WorkshopUsageService.stopWorkshopUsage(customerId)` (WU-2). One
  transaction each (`@Command`).
- `domain/workshop_usage/WorkshopUsage` – fields `id`, `customerId`, `workshopSessionId`, `entryTime`, `exitTime`,
  `updatedAt`; `of(CustomerId, WorkshopSessionId)` sets `entryTime = Instant.now()`, `stop()` sets `exitTime`. No
  `*Commands` and no `web/` folder in the aggregate yet. Events `WORKSHOP_USAGE_ENTERED` / `WORKSHOP_USAGE_LEFT`
  (`shared/event/payload/WorkshopUsageEventPayload`, README: "Usage snapshot").
- `WorkshopUsageViews.WorkshopUsageView` → `domain/workshop_session/web/WorkshopSessionApiModel.WorkshopUsageApiDto`
  (`id`, `entryTime`, `exitTime`, `durationInMinutes`, `unitsUsed` – the last two `null` while the visit runs) in
  `GET /api/v1/workshop-sessions/{customerId}/open`. That is the only portal response with workshop visits
  (`/dashboard/active-users` has only `entryTime` per person).
- The only caller of both use cases is `web/device/DeviceController` (`/device/card`, `GATE_KEEPER_IN` /
  `GATE_KEEPER_OUT`); device tests `integration/device/GateKeeperInAcceptanceTest`, `GateKeeperOutAcceptanceTest`.
- `shared/web/ApiExceptionHandler` and `ApiResponseValidationAdvice` cover `de.schaffbar.core_pos.domain` – a new
  controller in `domain/workshop_usage/web/` is covered without a change.
- **ArchUnit** `architecture/ReadFacadeArchitectureTest.controllersUseTheReadFacadeNamedAfterThem`: every
  `@RestController` uses **exactly one** read facade named after it; every controller today has one. A controller
  with only commands breaks it – question 1 (answered: B).
- Migrations up to `V15__wlan_relais_type_shelly_1_gen3.sql`; enum columns are `VARCHAR(50)` (V5).
- Bruno: `core-pos/api/workshop session/` (`Close workshop session.bru`, `Open workshop session.bru`); no folder
  for workshop usages.
- **Data checked** (read-only `GET` against the running backend, 2026-12-20): `/api/v1/dashboard/active-users`
  returns one running visit (since 2026-11-10). After the migration it has `entrySource = GATE`, `exitSource = null`,
  and gets its `exitSource` when it is checked out. The closed visits were not counted (no endpoint lists them).

**Portal** (`schaffbar-portal/src/app/`)

- `users/pages/user-detail/user-detail.component.html` – header: badges, "Bearbeiten", reload, ⋯ menu; no check-in /
  check-out. `user-detail-dialogs.service.ts` opens the dialogs of the page (`assignRfidTag` binds store signals
  into an open dialog with `inputBinding` / `outputBinding` – the precedent for a dialog that follows a request).
- `users/pages/user-detail/user-detail.store.ts` – `_openSessionResource` (`openWorkshopSessionResource`),
  `openSession`, `canCloseWorkshopSession`; mutations via `shared/state/mutation.ts` (`onSuccess`, optional
  `onError`, `successMessage`, `isPending`; no per-call outcome).
- `users/workshop-session.model.ts` – `isInWorkshop(session)`, `canCloseWorkshopSession`, `hasRunningUsage`.
- `users/components/user-session-banner/` – "In der Werkstatt seit …" from the session start (users/README,
  2026-11-09, kept on 2026-12-20, issue #8 question 2); the hint while checked in is
  `users.pages.userDetails.session.closeAfterCheckout` = „Abrechnen geht erst nach dem Auschecken am Ausgang.“
- `core/http/error.interceptor.ts` shows **every** failed request in a snackbar (`shared.errors.<CODE>`, else
  `saveFailed` / `loadFailed` / `serverUnreachable`); skill `portal-api`, "Errors from the backend": "nothing else in
  the portal handles HTTP errors". There is no way for a request to opt out – question 4 (answered: b).
- `public/i18n/de.json` / `en.json` already have `shared.errors.CUSTOMER_ALREADY_IN_WORKSHOP`,
  `NO_RUNNING_WORKSHOP_USAGE_FOUND`, `NO_OPEN_WORKSHOP_SESSION`.
- `shared/api/workshop-sessions/workshop-session.api-model.ts` – `workshopUsageSchema` without a source.

**Prototype** (`docs/prototype/`, synced 19.12.2026, `sha256sum -c sync.sha256` passes; whether the artifact has
changed since was not checked – no browser)

- `UserDetail.dc.html` – header buttons „Einchecken …“ (when not checked in: no session, or a session without a
  running visit) and „Auschecken …“ (when checked in), before „Bearbeiten“; banner hint while checked in „Abrechnen
  geht erst nach dem Auschecken.“, while a tool runs „Abrechnen geht erst, wenn kein Werkzeug mehr läuft.“ (as today).
  Not in the ⋯ menu (`UserRowMenu` unchanged).
- `CheckInDialog.dc.html` – title „{{name}} jetzt einchecken?“, text „Für den Fall, dass es am Tor am Eingang nicht
  geht – das Tor ist gestört oder der Tag fehlt. Die Zeit in der Werkstatt läuft ab jetzt und wird abgerechnet.“, a
  box „Eingecheckt um {{now}}“ with „Startet eine neue Sitzung“ / „Kommt zur offenen Sitzung dazu (seit {{start}})“;
  state `alreadyIn` (info box „{{name}} ist schon eingecheckt“ / „Vermutlich gerade eben am Tor. Es wurde nichts
  geändert.“, only „Schließen“), state `error` (danger box „Einchecken hat nicht geklappt“ / „Gleich noch einmal
  versuchen – hilft das nicht, die Verbindung zum Server prüfen.“, confirm „Erneut versuchen“), `saving` („Wird
  eingecheckt …“, spinner), then the dialog closes. Confirm „Einchecken“ in accent.
- `CheckOutDialog.dc.html` – title „{{name}} jetzt auschecken?“, text „… am Tor am Ausgang … Der Werkstattbesuch
  endet jetzt und wird abgerechnet.“, box „Ausgecheckt um {{now}}“ / „In der Werkstatt seit {{since}} · {{duration}} ·
  {{units}} Einheiten“ (the **current visit**: 14:05 in the example while the banner says 09:30); warn box „Diese
  Nutzung endet beim Auschecken“ with each running tool „{{name}} · seit {{since}} · {{units}} Einheiten“ and
  „Vorher Bescheid geben, damit die Maschine nicht mitten in der Arbeit stehen bleibt.“; footnote „Danach lässt sich
  die Sitzung mit „Sitzung beenden & abrechnen“ abschließen.“ (not in `alreadyOut` / `error`); states `alreadyOut`
  („{{name}} ist schon ausgecheckt“ / „Vermutlich gerade eben am Tor. Es wurde nichts geändert.“) and `error`
  („Auschecken hat nicht geklappt“ …) as above; confirm „Auschecken“ in navy.
- **Data gap:** the units of the running visit and of a running tool usage are not in the API – `unitsUsed` is `null`
  while a visit or tool usage runs, and the tab „Offene Sitzung“ shows a dash for them for that reason.
  Question 6 (answered: a – the dialog leaves the units out).

### Contract

| Decision | Settled |
| --- | --- |
| Rules of a manual check-in / check-out | Unchanged – WU-1, WU-2, WU-4, WU-5, WU-9 hold as at the gate: the portal calls the same use cases `WorkshopUsageStart` / `WorkshopUsageStop`. Always the current time of the backend, no time in the request (issue #8, WU-8) |
| WU-8 changed | Text as in issue #8: "**WU-8** – Check-in and check-out happen with the RFID tag at the gate keepers (`GATE_KEEPER_IN` / `_OUT`), or by staff in the portal – both always at the current time, a time is never entered". Enforced in: `DeviceController` – `/device/card` finds the person via `DeviceReadFacade.getCustomer(rfidTagId)`; `WorkshopUsageController` – the two endpoints below; both call `WorkshopUsageStart` / `WorkshopUsageStop`. A refusal is `STATE: END` with the message of the code in `ERROR` at the device, `409` with its code in the portal. Why: a gate out of order, a missing tag or no readers at all must not stop the workshop (decided 2026-12-13) |
| WU-10 new | Text as in issue #8: "**WU-10** – A workshop usage records where its check-in and its check-out were made: `entrySource` / `exitSource` = `GATE` (gate keeper) or `PORTAL` (staff); `exitSource` is empty while the usage runs". Enforced in: `WorkshopUsageStart` / `WorkshopUsageStop` – the caller passes the source: `DeviceController` `GATE`, `WorkshopUsageController` `PORTAL`. Why: manual check-ins and check-outs must be told apart later, e.g. for analysis; usages from before are `GATE` (decided 2026-12-20, issue #8 question 1) |
| Source per visit | Entry and exit separately (decided 2026-12-20): a visit can start at the gate and end in the portal |
| Enum | `WorkshopUsageSource` { `GATE`, `PORTAL` } – public enum in `domain/workshop_usage/` (views, API and payloads use it; skill `backend-aggregate`, "Folder"); a table "Enums" in the README |
| Entity | `entrySource` `@NotNull @Enumerated(EnumType.STRING)`, set by `of(…)`; `exitSource` `@Enumerated(EnumType.STRING)`, nullable, set by `stop(exitSource)` together with `exitTime`. README "Attributes" gets both rows |
| Use case signatures | `WorkshopUsageStart.process(@NotNull @Valid CustomerId, @NotNull WorkshopUsageSource entrySource)`, `WorkshopUsageStop.process(@NotNull @Valid CustomerId, @NotNull WorkshopUsageSource exitSource)` – two values each (skill `backend-use-case`, "Shape"). Order of checks unchanged |
| Service commands | `startWorkshopUsage` carries three values (customer, session, source) → a command `StartWorkshopUsageCommand(customerId, workshopSessionId, entrySource)` in a new `WorkshopUsageCommands` (skill `backend-aggregate`, "Commands": a command is worth it for more than one or two values); `stopWorkshopUsage(CustomerId, WorkshopUsageSource exitSource)` keeps value objects. README "Commands" table updated |
| Existing data | Migration `V16__workshop_usage_entry_and_exit_source.sql`: `entry_source VARCHAR(50)`, filled `'GATE'` for every row, then `NOT NULL`; `exit_source VARCHAR(50)`, filled `'GATE'` where `exit_time IS NOT NULL`, `NULL` for the running visit (1 row on 2026-12-20). A comment in the migration says why (WU-10) |
| Event payloads | Question 3 = a (20.12.2026): `WorkshopUsageEnteredPayload` gets `@NotNull WorkshopUsageSource entrySource`, `WorkshopUsageLeftPayload` gets `@NotNull entrySource` and `@NotNull exitSource` (enums as enums, skill `backend-aggregate`, "A new event"). The stored events are **not** rewritten – V16 touches only `workshop_usage`. The README's "Domain Events" stays "Usage snapshot"; below WU-10 the "Why" adds: events from before carry no source and stay as written – an event records what was known then, nothing reads the payloads yet, no old value breaks (decided 2026-12-20) |
| Endpoints | Question 2 = 1 (20.12.2026), as proposed in issue #8: `PUT /api/v1/workshop-usages/{customerId}/check-in` → `WorkshopUsageStart.process(customerId, PORTAL)`, `PUT /api/v1/workshop-usages/{customerId}/check-out` → `WorkshopUsageStop.process(customerId, PORTAL)`; no body, `@PathVariable @NotNull @Valid CustomerId customerId` (the converter exists), `204`. This deviates from the table of skill `backend-rest-api` (a create is `POST /`, a path verb is the entity command) – the skill records it as an exception with its reason: question 8 |
| Controller | Question 1 = B (20.12.2026): `WorkshopUsageController` in `domain/workshop_usage/web/`, `@RequestMapping(path = "/api/v1/workshop-usages")`, only the two use cases, **no read facade** and no `…ApiModel` (no body, no response). ArchUnit `controllersUseTheReadFacadeNamedAfterThem` becomes "at most one read facade, named after the controller"; the skills `backend-use-case` / `backend-rest-api` and `ddd-overview.md` say so, with the reason: a controller that only changes has nothing to read, and the purpose of the rule – one facade per controller, never shared – stays (decided 2026-12-20) |
| Errors of the endpoints | `ProblemDetail` as in skill `backend-rest-api`: `404` `RESOURCE_NOT_FOUND` (`CUSTOMER`); `409` `CUSTOMER_ALREADY_IN_WORKSHOP` (WU-1, check-in); `409` `NO_RUNNING_WORKSHOP_USAGE_FOUND` (WU-2, check-out); `409` `NO_OPEN_WORKSHOP_SESSION` (WU-9, check-out); `400` for an invalid customer id. No new exception, no new code |
| Error texts | None new – the three codes keep their translations (other actions still show them). The two dialogs show none of them: they show their hints and their error box, and the snackbar is off for their requests (questions 4 and 5) |
| API change of the session | `WorkshopUsageApiDto` gets `@NotNull WorkshopUsageSource entrySource` and `WorkshopUsageSource exitSource` (nullable, `null` while running) – in `GET /workshop-sessions/{customerId}/open` (issue #8: "Die Felder kommen in die Antworten mit Werkstattbesuchen"). The portal's `workshopUsageSchema` mirrors them (`z.enum(WorkshopUsageSource)`, `exitSource` `.nullable()`), the enum in `shared/models/workshop-usage-source.ts`, the fixture `workshopUsageFixture` gets both; the feature model and mapper do **not** take them – the portal does not show the source yet (decided 2026-12-20, issue #8: a display is an issue of its own with a design) |
| Devices | No change of the firmware contract or of `DeviceMessages` (no new code); `DeviceController.checkIn` / `checkOut` pass `GATE`. The device tests prove that a gate check-in / check-out stores `GATE` |
| Portal: header buttons | „Einchecken …“ (icon `login`) while the person is not checked in – no open session, or an open session without a running visit; „Auschecken …“ (icon `logout`) while a visit runs (`isInWorkshop`). Outlined, before „Bearbeiten“, as in `UserDetail`. Not in the ⋯ menu. The decision is a function of the feature model (`canCheckIn` / `canCheckOut` in `users/workshop-session.model.ts`) used by a computed of the store (skill `portal-feature`) |
| Portal: banner hint | `users.pages.userDetails.session.closeAfterCheckout` → „Abrechnen geht erst nach dem Auschecken.“ / "Billing is possible after checking out." (prototype `UserDetail`; checking out is no longer only at the exit). Session start in the banner stays (users/README 2026-11-09, confirmed 2026-12-20) |
| Portal: dialog „Einchecken“ | As `CheckInDialog`: texts word for word from the artboard; „Eingecheckt um“ the current time (the artboard: "always now: the time cannot be changed"); „Startet eine neue Sitzung“ without an open session, „Kommt zur offenen Sitzung dazu (seit …)“ with the session's `startTime` otherwise (WU-4) – from the page's data. While the request runs: „Wird eingecheckt …“ with spinner, confirm disabled. On success the dialog closes and the page reloads the open session |
| Portal: dialog „Auschecken“ | As `CheckOutDialog`: texts word for word; „seit“ = the `entryTime` of the running visit (the artboard: 14:05, not the session start), the duration from it until now; the warn box lists the running tool usages (name, „seit“ start) and is left out without one (Tweak `tools` = `none`); the footnote except in `alreadyOut` / `error`. **No units** (question 6 = a, 20.12.2026): „In der Werkstatt seit 14:05 · 1 h 23 min“ and „Drechselbank · seit 14:40“ – the backend sends no units for a running visit or tool usage, and the portal computes no billing (WU-7, TU-13); the artboard `CheckOutDialog` follows, a follow-up issue for the units if the maintainer wants one. The dialog **loads the open session itself** when it opens (container, like `close-session-dialog`): its warning about running tools is a consequence of the action and must be current – the page does not poll the session (skill `portal-dialog`, "Decide first"). When the loaded session has no running visit any more, or there is no open session, the dialog opens in the state `alreadyOut` (the same fact as the `409`, learned earlier – confirmed by the maintainer 20.12.2026; not in the artboard). While the request runs: „Wird ausgecheckt …“; on success it closes and the page reloads the open session |
| Portal: states `alreadyIn` / `alreadyOut` | `409` `CUSTOMER_ALREADY_IN_WORKSHOP` on check-in → `alreadyIn`; `409` `NO_RUNNING_WORKSHOP_USAGE_FOUND` and `409` `NO_OPEN_WORKSHOP_SESSION` on check-out → `alreadyOut` (issue #8; `NO_OPEN_WORKSHOP_SESSION`: question 5 = a, 20.12.2026 – the visit ended and the session was closed since the page loaded, the same fact for the staff) – an info box instead of an error, only „Schließen“; the page reloads the open session at once (the page was out of date; like `cancelRfidTagAssignment`'s `onError`). The mapping from the error to the state is a pure function in the feature model (skill `portal-feature`), not in a component |
| Portal: state `error` | Every other failure of the request (a `404`, a `500`, no answer): the danger box of the artboard, confirm „Erneut versuchen“, the dialog stays open |
| Portal: no snackbar for the two requests | Question 4 = b (20.12.2026): the check-in and the check-out request carry an `HttpContextToken` that turns the error interceptor's snackbar off for **every** error of that request; the dialog explains every outcome itself – the hint for the codes above, the error box for everything else. One message instead of two (issue #4). It is the one way a request opts out of the interceptor; skill `portal-api` ("Errors from the backend") records it with this reason. All other requests, also the dialog's load of the open session, keep the snackbar |
| Portal: success message | The dialog closes at once on success, so the mutation declares a success message (skill `portal-feature`, "Store"; skill `portal-design`, UX 12): `users.messages.checkIn` „{{name}} eingecheckt“ / "{{name}} checked in", `users.messages.checkOut` „{{name}} ausgecheckt“ / "{{name}} checked out" |
| Portal: focus | Question 7 = a (20.12.2026): „Einchecken“ focuses its confirm button; „Auschecken“ focuses „Abbrechen“ (`cdkFocusInitial`) – checking out switches running tools off, an accidental Enter must not stop a machine in the middle of work |
| Portal: phone | The header buttons wrap like the other header actions (`schbar-page-header`, skill `portal-design`, phone); the dialogs as every dialog (`DIALOG_WIDTH`) |

### Scope

**Backend** (role `implement-backend`, from `schaffbar-backend/core-pos/`)

- `domain/workshop_usage/`: `WorkshopUsageSource` (new), `WorkshopUsageCommands` (new, `StartWorkshopUsageCommand`),
  `WorkshopUsage` (`of(StartWorkshopUsageCommand)`, `stop(WorkshopUsageSource)`, two fields),
  `WorkshopUsageService` (`startWorkshopUsage(command)`, `stopWorkshopUsage(customerId, exitSource)`),
  `WorkshopUsageViews.WorkshopUsageView` (`@NotNull entrySource`, `exitSource`),
  `shared/event/payload/WorkshopUsageEventPayload` (`entrySource` in both payloads, `exitSource` in `_LEFT` – the
  `WorkshopUsagePayloadMapper` maps them by name), `README.md` (Attributes, Enums, Commands, WU-8, WU-10 with the
  "Why" on the stored events).
- `domain/workshop_usage/web/WorkshopUsageController` (new): `PUT /{customerId}/check-in`, `PUT /{customerId}/check-out`,
  no read facade, no `…ApiModel`; a comment above each handler names WU-8 / WU-10 (`PORTAL`).
- `use_case/WorkshopUsageStart`, `WorkshopUsageStop` – the source parameter; `web/device/DeviceController` passes
  `GATE`.
- `domain/workshop_session/web/WorkshopSessionApiModel.WorkshopUsageApiDto` – the two fields.
- `src/main/resources/db/migration/V16__workshop_usage_entry_and_exit_source.sql`.
- Bruno: a new folder `core-pos/api/workshop usage/` – `folder.bru`, `Check in.bru`, `Check out.bru`.
- Tests as skill `backend-testing` says – what issue #8 asks for in "Fertig, wenn": check-in with a new and with an
  open session, check-out with and without a running tool, the two `409` (`CUSTOMER_ALREADY_IN_WORKSHOP`,
  `NO_RUNNING_WORKSHOP_USAGE_FOUND`), the stored source (gate / portal) on check-in and check-out, the source in the
  payloads; a controller test `WorkshopUsageControllerTest` for both endpoints (`204`, `404`, `400`, each `409`, the
  use case called with `PORTAL`). Existing tests that
  change with the signatures: `WorkshopUsageTest`, `WorkshopUsageServiceTest`, `WorkshopUsageStartTest`,
  `WorkshopUsageStopTest`, `GateKeeperInAcceptanceTest`, `GateKeeperOutAcceptanceTest`,
  `WorkshopSessionControllerTest` (the new response fields), the integration fixture if it starts visits.
- Docs: `core-pos/docs/ddd-overview.md` – "Workshop access tracking" (a usage is no longer only "from the gate at the
  entrance to the gate at the exit"), the rows of `WorkshopUsageStart` / `WorkshopUsageStop` (the source, WU-10),
  and the sentence "Every controller reads through the one read facade named after it" in section 5 and "Every query
  goes through the read facade of its controller" in "Bounded Context" (a controller without queries has none).
- `AGENTS.md` (repo root), glossary row "Werkstattbesuch": "one stay from the gate at the entrance to the gate at
  the exit" → from check-in to check-out, at the gate or in the portal (a consequence of WU-8; nothing else in
  `AGENTS.md` changes).
- `src/test/java/de/schaffbar/core_pos/architecture/ReadFacadeArchitectureTest`
  (`controllersUseTheReadFacadeNamedAfterThem` → at most one read facade, named after the controller) together with
  the skills `.agents/skills/backend-use-case/SKILL.md` (read facade "Shape", the ArchUnit table, the first bullet
  "A controller knows only use cases and its read facade") and `.agents/skills/backend-rest-api/SKILL.md`
  ("Where and what": "its read facade and its use cases", the ArchUnit table) – a changed ArchUnit rule changes its
  skill in the same step (`schaffbar-backend/AGENTS.md`). Reason in one sentence, as in the contract row
  "Controller" (decided 2026-12-20).
- `.agents/skills/backend-rest-api/SKILL.md`, "Paths and methods": the paths of check-in / check-out as a recorded
  exception to "create one: `POST /`" and "the verb is the entity command", with the reason question 8 settles.
- **Pitfalls:**
  - `ReadFacadeArchitectureTest` fails for a controller without a read facade until the rule is changed – change
    rule and skills first; the rule stays strict for every controller with a read facade (exactly the one named
    after it), no exception for one class.
  - `WorkshopSessionApiModel` maps `WorkshopUsageView` → `WorkshopUsageApiDto` by name with
    `unmappedTargetPolicy = ERROR`: the two dto fields need the view fields; the enum maps as enum (no `String`).
  - `ddl-auto: validate` – entity annotations and migration must match (`VARCHAR(50)`, `NOT NULL` only on
    `entry_source`).
  - `ApiResponseValidationAdvice` checks `@NotNull entrySource` on every session response – the migration must fill
    the old rows before the backend answers, or the session of the running visit answers `500`.
  - No constraint on the clock in the `…ApiDto` (skill `backend-rest-api`).
- **For the deploy:** a migration (V16) and a restart; backend and portal together (the portal sends to the new
  endpoints).

**Portal** (role `implement-portal`, from `schaffbar-portal/`)

- `shared/models/workshop-usage-source.ts` (new enum), `shared/api/workshop-sessions/workshop-session.api-model.ts`
  and `workshop-session.api-fixtures.ts` (the two fields), `shared/api/workshop-usages/workshop-usages.api-service.ts`
  (new: `WorkshopUsagesApiService` with the two commands `PUT /workshop-usages/{customerId}/check-in` and
  `…/check-out`, no body, each request with the context token of the contract row "Portal: no snackbar for the two
  requests").
- `users/workshop-session.model.ts` – `canCheckIn`, `canCheckOut`, `CheckInCommand` / `CheckOutCommand`
  (`{ userId }`), the function that maps a failed check-in / check-out to the dialog state.
- `users/pages/user-detail/user-detail.store.ts` – mutations `checkIn` / `checkOut` (reload the open session on
  success and on the `409` of `alreadyIn` / `alreadyOut`; no snackbar on error comes from the interceptor for these
  two), computeds for the buttons, the outcome the open dialog shows.
- `users/pages/user-detail/user-detail.component.{html,ts}`, `user-detail-dialogs.service.ts` – the buttons and
  opening the dialogs.
- `users/components/check-in-dialog/` (modal + service; it uses the page's data) and
  `users/components/check-out-dialog/` (container + modal + service; the container loads the open session and
  opens in `alreadyOut` without a running visit) – dialogs of one feature (skill `portal-dialog`), texts under
  `users.dialogs.checkIn.*` / `users.dialogs.checkOut.*`; focus as the contract row "Portal: focus".
- `users/components/user-session-banner/` – only the text of `closeAfterCheckout` changes (de and en); the comment
  "last exit at the gate" on `checkedOutAt` becomes "last check-out".
- `public/i18n/de.json`, `en.json` – dialog texts, `users.messages.checkIn` / `checkOut`, the banner hint.
- `core/http/error.interceptor.ts` (+ its spec) – the `HttpContextToken` (default: snackbar on) and the skip;
  `.agents/skills/portal-api/SKILL.md` ("Errors from the backend" – the one way a request opts out, and why: a dialog
  that stays open and shows every outcome of its own request itself, one message instead of two; decided
  2026-12-20), and the sentence "errors come from the error interceptor" in `.agents/skills/portal-design/SKILL.md`
  (UX 12) and "Errors are shown by the error interceptor" in `.agents/skills/portal-feature/SKILL.md` ("Store") – a
  short "except …" pointing to `portal-api`.
- `users/README.md` – the decisions of this task under "User detail" with date 2026-12-20 (buttons, dialogs, the
  hints instead of an error and `NO_OPEN_WORKSHOP_SESSION` as `alreadyOut`, no snackbar in the two dialogs, the
  check-out dialog loading the session and opening in `alreadyOut`, no units in the check-out dialog, the focus).
- `docs/prototype/CheckOutDialog.dc.html` – the units go (question 6): „In der Werkstatt seit {{since}} ·
  {{duration}}“ and „{{t.name}} · seit {{t.since}}“; `sync.sha256` is not touched – publishing to the artifact is
  the maintainer's (skill `prototype-sync`, role `implement-portal`).
- **Pitfalls:**
  - `mutation()` reports no outcome per call (`onError` is one callback for the store) – the open dialog has to learn
    "saving / done / alreadyIn / error" from the store (a state of the store bound into the dialog like
    `assignRfidTag`'s `inputBinding`s), and the dialog closes only on success. Do not change `mutation()` without
    naming it in the report – it is used by every store.
  - The dialog must show the same person's data the page shows; `CUSTOMER_ALREADY_IN_WORKSHOP` and
    `NO_RUNNING_WORKSHOP_USAGE_FOUND` are not errors here (issue #8).
  - The portal computes no billing units (WU-7, TU-13 live in the backend) – the check-out dialog shows none.
  - The context token must reach only the two commands – the dialog's load of the open session and every other
    request keep the snackbar.
- **Browser check** (role `verify`): the user page with and without an open session, checked in and checked out;
  both dialogs in every state – `alreadyIn` / `alreadyOut` and `error` by `route.fulfill` with the `409` codes and a
  `500`, nothing written to the database; desktop and phone (issue #8).

**Not in this task**

- Showing the source of a visit in the portal – an issue of its own with a design (decided 2026-12-20).
- The duration in the banner (issue #14) – the banner keeps its text apart from the hint.
- A time entered by hand, checking out someone else's forgotten visit at a past time – never (WU-8).
- Who of the staff checked in – the portal has no login yet (issue #41).
- „am Ausgang“ / „am Eingang“ in `shared.dialogs.closeSession.…runningUsage` („Abrechnen geht erst, wenn die
  Person am Ausgang ausgecheckt hat …“) and in the empty state of the dashboard („Wer am Eingang eincheckt, erscheint
  hier.“) – the prototype keeps them (`SessionCloseDialog`, `Main`); a change would be a design change, worth a note
  to the maintainer, not part of this work.
- Units "until now" for running visits and tool usages – neither in the check-out dialog nor in the tab „Offene
  Sitzung“ (question 6 = a); a follow-up issue only if the maintainer wants one.

### Open questions

- [x] **1. A controller with commands only.** ArchUnit `controllersUseTheReadFacadeNamedAfterThem` demands exactly
  one read facade per controller; `WorkshopUsageController` has no query. Options: **A** – a
  `WorkshopUsageReadFacade` with a query the portal does not need (an unused endpoint, against "no unused methods");
  **B** – change the rule to "at most one read facade, named after the controller" and the skills
  `backend-use-case` / `backend-rest-api` and `ddd-overview.md` with it; **C** – put the two endpoints on
  `WorkshopSessionController` (`/workshop-sessions/{customerId}/…`) – the path would name the session, not the
  visit that is changed (skill `backend-rest-api`, "Paths and methods"). Recommendation: **B** – a controller that
  only changes has nothing to read, and the rule's purpose (one facade per controller, no shared facades) stays.
  Answer (pkrantz in the chat, 20.12.2026): B (pkrantz: „1 - B“)
- [x] **2. The paths.** Options: **1** – as proposed in issue #8: `PUT /api/v1/workshop-usages/{customerId}/check-in`
  and `PUT /api/v1/workshop-usages/{customerId}/check-out`, both without body, `204`; **2** – as the table of skill
  `backend-rest-api`: check-in creates a visit → `POST /api/v1/workshop-usages` with body `{ "customerId": … }`
  (`204` – there is no `GET /{id}`; like `POST /rfid-tag-assignments`), check-out → `PUT
  /api/v1/workshop-usages/{customerId}/stop` (the entity command, like `…/close`, `…/cancel`), `204`.
  Recommendation: **2** – the skill says "an aggregate that is created … has no id in the path" and a create is
  `POST /`; option 1 is a deviation the skill would have to record. (Option 1 reads more like the UI; if you prefer
  it, the skill gets the exception with its reason.)
  Answer (pkrantz in the chat, 20.12.2026): 1 (pkrantz: „2 - 1“)
- [x] **3. The source in the events.** The README calls the payloads of `WORKSHOP_USAGE_ENTERED` / `_LEFT` a "usage
  snapshot". Options: **a** – `entrySource` in both payloads, `exitSource` in `_LEFT`; the stored events stay as
  written; **b** – as a, and V16 also writes `"entrySource": "GATE"` (and `exitSource` in `_LEFT`) into the stored
  payloads, like V14 / V15 rewrote stored events; **c** – no change of the payloads. Recommendation: **a** – the
  source is part of the change the event records, so a new event carries it; an old event is a record of what was
  known then, nothing reads the payloads yet (no outbox relay), and unlike V14 / V15 no old value breaks.
  Answer (pkrantz in the chat, 20.12.2026): a (pkrantz: „3 - a“)
- [x] **4. Errors in the two dialogs and the snackbar.** Today the error interceptor shows a snackbar for every
  failed request, and nothing can opt out; the issue says the hints `alreadyIn` / `alreadyOut` come from the dialog,
  not the interceptor, and the artboards show the error inside the dialog. Options: **a** – an `HttpContextToken`
  on these two requests that names the codes the dialog shows itself (`CUSTOMER_ALREADY_IN_WORKSHOP` resp.
  `NO_RUNNING_WORKSHOP_USAGE_FOUND`); every other error shows the snackbar **and** the dialog's error box; **b** – the
  token turns the snackbar off for every error of these two requests; the dialog shows the hint for those codes and
  its error box for everything else; **c** – no change: the snackbar appears in addition to every hint and error
  box. Recommendation: **b** – the dialog stays open and explains every outcome of its own request, one message
  instead of two (the double message is issue #4's complaint); the skill `portal-api` records the one exception with
  its reason.
  Answer (pkrantz in the chat, 20.12.2026): b (pkrantz: „4 - b“, after the options were explained in the chat with an example per option)
- [x] **5. `NO_OPEN_WORKSHOP_SESSION` on check-out.** It comes when the visit was ended and the session closed since
  the page was loaded (the button is shown only while a visit runs). Options: **a** – the state `alreadyOut`
  („{{name}} ist schon ausgecheckt … Es wurde nichts geändert.“ – true in that case); **b** – the state `error`
  („Gleich noch einmal versuchen …“ – retrying cannot help). A `404` (the person was deleted) stays `error` in both.
  Recommendation: **a** – it is the same fact for the staff, and the reload shows the page without a session.
  Answer (pkrantz in the chat, 20.12.2026): a (pkrantz: „5 - a“)
- [x] **6. Units in the dialog „Auschecken“.** The artboard shows units of the running visit („· 2 Einheiten“) and of
  each running tool („· 8 Einheiten“); the backend sends `null` for both while they run. Options: **a** – leave the
  units out in this task: „In der Werkstatt seit 14:05 · 1 h 23 min“ and „Drechselbank · seit 14:40“; the artboard
  follows, a follow-up issue if wanted; **b** – the backend sends the units until now for a running visit and tool
  usage (new fields in the session response, `getBillableDurationUntil(now)` exists) – more backend work and a
  contract change; **c** – the portal computes started hours / started 6 minutes itself – a copy of WU-7 and TU-13 in
  the portal. Recommendation: **a** – what the backend does not deliver is left out, not faked (skill
  `portal-design`), and the tab „Offene Sitzung“ shows a dash for the same rows; the duration is a clock difference,
  not a billing value.
  Answer (pkrantz in the chat, 20.12.2026): a (pkrantz: „6 - a“)
- [x] **7. Initial focus.** Skill `portal-dialog`: focus on cancel for destructive or irreversible actions.
  Options: **a** – „Einchecken“ focuses the confirm button, „Auschecken“ focuses „Abbrechen“ (checking out switches
  running tools off, which cannot be undone); **b** – both focus the confirm button (neither is a deletion; one can
  check in again); **c** – both focus „Abbrechen“. Recommendation: **a** – an accidental Enter must not stop a
  machine in the middle of work, while a wrong check-in is harmless and visible at once.
  Answer (pkrantz in the chat, 20.12.2026): a (pkrantz: „7 - a“)
- [x] **Own call of the spec, put to the maintainer by the main session:** the dialog „Auschecken“ opens in the
  state `alreadyOut` when the session it loads has no running visit any more (Contract, row „Portal: dialog
  „Auschecken““) – not in the artboard.
  Answer (pkrantz in the chat, 20.12.2026): „alreadyOut beim Öffnen passt so“ – confirmed.
- [x] **8. The reason for the paths in the skill (follow-up of question 2).** `PUT /workshop-usages/{customerId}/check-in`
  and `…/check-out` deviate from two rules of skill `backend-rest-api` ("create one: `POST /`", the path verb is the
  entity command – here `stop()`); a convention is recorded in its skill with its reason in one sentence
  (`AGENTS.md`, "Decisions"). Options: **a** – record the exception with the reason "check-in and check-out are the
  pair of actions the counter and the gates do for a person – named as in the UI, the person in the path like
  `PUT /workshop-sessions/{customerId}/close`, although check-in creates the visit"; **b** – another reason in your
  words; **c** – no entry in the skill, only a comment in `WorkshopUsageController` (the next endpoint would not know
  whether the exception is meant to be repeated). Recommendation: **a** – the skill is where the next endpoint looks,
  and the wording names both rules it departs from.
  Answer (pkrantz in the chat, 20.12.2026): a (pkrantz: „8 - Grund in den Skill wie empfohlen“)

### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->

Released on 20.12.2026 (pkrantz in the chat, entered by the main session)

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

### Changed

Backend root: `schaffbar-backend/core-pos/`, Java under `src/main/java/de/schaffbar/core_pos/`.

- **Rules** (`domain/workshop_usage/README.md`): **WU-8** changed word for word as in the contract (Enforced in
  `DeviceController` and `WorkshopUsageController`, Why 2026-12-13); **WU-10** new, word for word, with its Why –
  including the sentence on the stored events (question 3 = a). Attributes `entrySource` / `exitSource`, a section
  "Enums" (`WorkshopUsageSource`), Commands table (`StartWorkshopUsageCommand`; check-out without a command:
  customerId, exitSource). "Domain Events" unchanged ("Usage snapshot").
- **Exceptions / codes:** none new.
- **Classes**
  - `domain/workshop_usage/WorkshopUsageSource` (new, public enum `GATE`, `PORTAL`)
  - `domain/workshop_usage/WorkshopUsageCommands` (new, `StartWorkshopUsageCommand(customerId, workshopSessionId,
    entrySource)`, all `@NotNull`)
  - `WorkshopUsage`: fields `entrySource` (`@NotNull @Enumerated(STRING)`), `exitSource` (`@Enumerated(STRING)`,
    nullable); `of(StartWorkshopUsageCommand)`; `stop(WorkshopUsageSource exitSource)` sets it with `exitTime`
  - `WorkshopUsageService`: `startWorkshopUsage(@NotNull @Valid StartWorkshopUsageCommand)`,
    `stopWorkshopUsage(@NotNull @Valid CustomerId, @NotNull WorkshopUsageSource exitSource)`
  - `WorkshopUsageViews.WorkshopUsageView`: `@NotNull entrySource`, `exitSource` (null while running)
  - `shared/event/payload/WorkshopUsageEventPayload`: `WorkshopUsageEnteredPayload` + `@NotNull entrySource`;
    `WorkshopUsageLeftPayload` + `@NotNull entrySource`, `@NotNull exitSource` (enums; mapped by name)
  - `use_case/WorkshopUsageStart.process(CustomerId, WorkshopUsageSource entrySource)`,
    `use_case/WorkshopUsageStop.process(CustomerId, WorkshopUsageSource exitSource)` – order of checks unchanged
  - `web/device/DeviceController`: `checkIn` / `checkOut` pass `GATE` (no change of the firmware answers)
  - `domain/workshop_usage/web/WorkshopUsageController` (new): the two endpoints, no read facade, no `…ApiModel`
  - `domain/workshop_session/web/WorkshopSessionApiModel.WorkshopUsageApiDto`: `entrySource`, `exitSource`
- **Migration** `src/main/resources/db/migration/V16__workshop_usage_entry_and_exit_source.sql` – as in the contract
  (`entry_source VARCHAR(50)` filled `GATE`, then `NOT NULL`; `exit_source VARCHAR(50)` `GATE` where `exit_time IS
  NOT NULL`), comment with WU-10; `outbox_event` untouched.
- **ArchUnit** `src/test/java/.../architecture/ReadFacadeArchitectureTest.controllersUseTheReadFacadeNamedAfterThem`:
  "use at most one read facade, named after the controller" – still strict for every controller with a facade. Tried
  once against a deliberate violation (`WorkshopUsageController` depending on `DashboardReadFacade`): it failed, then
  reverted.
- **Skills / docs:** `.agents/skills/backend-use-case/SKILL.md` (first bullet, read facade "Shape" – a new bullet with
  the reason of question 1, ArchUnit table), `.agents/skills/backend-rest-api/SKILL.md` ("Where and what", "Paths and
  methods" – the check-in / check-out exception with the reason of question 8 option a, ArchUnit table),
  `core-pos/docs/ddd-overview.md` (Workshop access tracking, Bounded Context, rows `WorkshopUsageStart` /
  `WorkshopUsageStop`, section 5), `AGENTS.md` (glossary row "Werkstattbesuch").
- **Bruno:** `core-pos/api/workshop usage/` – `folder.bru` (seq 13, after the last folder), `Check in.bru`,
  `Check out.bru`.

### Contract

As in the spec. For the portal:

- `PUT /api/v1/workshop-usages/{customerId}/check-in` and `PUT /api/v1/workshop-usages/{customerId}/check-out` – no
  body, `204` with an empty body. Errors as `ProblemDetail`: `404` `RESOURCE_NOT_FOUND` with `resource: "CUSTOMER"`;
  check-in `409` `CUSTOMER_ALREADY_IN_WORKSHOP`; check-out `409` `NO_RUNNING_WORKSHOP_USAGE_FOUND` and `409`
  `NO_OPEN_WORKSHOP_SESSION`; `400` (no `code`) for an invalid customer id. No new code, no new text.
- `GET /api/v1/workshop-sessions/{customerId}/open`, each element of `workshopUsages`: new `entrySource` –
  `"GATE" | "PORTAL"`, never `null`; new `exitSource` – `"GATE" | "PORTAL" | null` (`null` while the visit runs).
  Visits from before V16 answer `entrySource: "GATE"`, finished ones `exitSource: "GATE"`.
- Devices: unchanged answers.

### Tests

`mvn -q test` (Docker running), counted from `target/surefire-reports/`: **761 tests, 0 failures, 0 errors, 0
skipped** (93 classes).

- Entity `WorkshopUsageTest`: `of` stores the entry source (both values, exit source empty); `stop` stores the exit
  source and the `WORKSHOP_USAGE_LEFT` payload carries both sources (both values); the guard leaves exit time and
  source unchanged.
- `WorkshopUsageServiceTest`: start stores the source and `WORKSHOP_USAGE_ENTERED` carries it (both values); stop
  stores the exit source (both values); the WU-1 / WU-2 rejections unchanged.
- `WorkshopUsageStartTest` / `WorkshopUsageStopTest`: the source reaches the service (new and open session; with the
  tools stopped first), each for `GATE` and `PORTAL`; rejections unchanged.
- `WorkshopUsageControllerTest` (new): both endpoints `204` calling the use case with `PORTAL`, `404`, `400` (invalid
  id, use case not called), `409` with each code.
- `WorkshopSessionControllerTest`: `entrySource` / `exitSource` of a running visit (exit `null`) and of a finished one
  (new test `getOpenWorkshopSession_finishedVisit_isSentWithItsEntryAndExitSource`).
- Acceptance `integration/WorkshopUsageAcceptanceTest` (new), through the new endpoints:
  `wu4_wu8_…` check-in starts the session, check-out, the next check-in joins it; `wu1_wu8_…` `409`
  `CUSTOMER_ALREADY_IN_WORKSHOP` after the gate, allowed after checking out; `wu2_wu8_…` `409`
  `NO_RUNNING_WORKSHOP_USAGE_FOUND` on a second check-out; `wu9_wu8_…` `409` `NO_OPEN_WORKSHOP_SESSION` before any
  check-in; `wu5_wu8_…` checking out in the portal stops the running tool; `wu10_…` in at the gate / out in the portal,
  in in the portal (exit source `null`), out at the gate.
- Device tests: `GateKeeperInAcceptanceTest.card_notInTheWorkshop_checksInWithTheEntryTime` and
  `GateKeeperOutAcceptanceTest.card_inTheWorkshop_checksOutWithEntryAndExitTime` check `GATE` (WU-10).
- Changed with the signatures: `WorkshopUsageRepositoryIntegrationTest`, `OutboxEventStoreIntegrationTest`,
  `builder/CommandBuilder` (`startWorkshopUsageCommand()`), `builder/ViewBuilder` (running visit `PORTAL` in;
  finished `GATE` in, `PORTAL` out), fixture `SchaffbarApi` (`checkIn`, `checkOut`, section "workshop usages") and
  `ThenFixture` (`expectLastVisitFrom(customerId, entrySource, exitSource)`).
- V16 on old data: checked once by hand in a throwaway `postgres:16.3` container (not the real database) – a finished
  row got `GATE` / `GATE`, a running row `GATE` / `NULL`, `entry_source` is `NOT NULL`. The Testcontainers database is
  empty when V16 runs, so the build does not cover the data part.

### For the deploy

- Migration **V16** (Flyway at the start of the backend) and a restart. Backend and portal go together: the portal
  calls the new endpoints, and the new fields are in the session response (the current portal's zod schema ignores
  unknown fields, so an old portal still reads the session).
- Before the migration the running visit (1 row on 2026-12-20) answers fine; after it, it has `entrySource: "GATE"`,
  `exitSource: null`.

### Not done, not checked, open questions

- Nothing in `schaffbar-portal/` (portal role).
- Not checked: Bruno requests run against a backend (no running backend touched); the data of the real database
  (the closed visits were not counted, see section 1).
- Question 8 is answered in section 1, but its checkbox is still `[ ]` – section 1 is not mine to change.
- No open questions.

### Fix after the review

21.12.2026, findings 1 and 2 of section 5.

1. `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/domain/workshop_usage/WorkshopUsageTest.java`
   (`of_startsARunningUsageWithItsEntrySource`): the wrapped lines `.entrySource(entrySource) //` and `.build();` now
   have the continuation indent 8.
2. `.agents/skills/backend-aggregate/SKILL.md`, "How a check is written": the guard example is now
   `public List<SchaffbarEvent> stop(WorkshopUsageSource exitSource) {`, and the body with `…` stays. I did not change
   the other mentions of the name in the skills (`WorkshopUsage.stop()` at line 234, "the command is `stop()`" at line
   337, `backend-rest-api` "the entity command (`stop()`)"). They name the method, they do not quote its signature.

`mvn -q test`, counted from `target/surefire-reports/`: **761 tests, 0 failures, 0 errors, 0 skipped** (93 classes).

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

Portal root: `schaffbar-portal/`, code under `src/app/`.

- **API layer**
  - `shared/models/workshop-usage-source.ts` (new) – `WorkshopUsageSource` { `Gate` = `GATE`, `Portal` = `PORTAL` }.
  - `shared/api/workshop-sessions/workshop-session.api-model.ts` – `workshopUsageSchema` gets `entrySource`
    (`z.enum(WorkshopUsageSource)`) and `exitSource` (`.nullable()`); `workshop-session.api-fixtures.ts` –
    `workshopUsageFixture` with both (`GATE` / `GATE`). Feature model and mapper do not take them (contract).
  - `shared/api/workshop-usages/workshop-usages.api-service.ts` (new) – `WorkshopUsagesApiService.checkInCustomer(customerId)`
    / `checkOutCustomer(customerId)`: `PUT /workshop-usages/{customerId}/check-in` / `…/check-out`, body `{}`, each with
    `withoutErrorSnackbar()`.
  - `shared/api/error-snackbar.ts` (new) – the `HttpContextToken` `SHOW_ERROR_SNACKBAR` (default `true`) and
    `withoutErrorSnackbar()` (the request options with it set to `false`).
  - `shared/api/problem-code.ts` (new) – `problemCodeOf(error)`: the `code` of a problem detail or `null`; the
    interceptor's own extraction moved here (same regex), so interceptor and store read the code the same way.
  - `core/http/error.interceptor.ts` – no snackbar when `request.context.get(SHOW_ERROR_SNACKBAR)` is `false`; the
    error is still passed on.
- **Feature `users/`**
  - `workshop-session.model.ts` – `canCheckIn(session | null)`, `canCheckOut(session | null)`, the types
    `CheckInResult` (`checkedIn` / `alreadyIn` / `failed`) and `CheckOutResult` (`checkedOut` / `alreadyOut` / `failed`),
    `toFailedCheckInResult(problemCode)` (`CUSTOMER_ALREADY_IN_WORKSHOP` → `alreadyIn`, else `failed`),
    `toFailedCheckOutResult(problemCode)` (`NO_RUNNING_WORKSHOP_USAGE_FOUND`, `NO_OPEN_WORKSHOP_SESSION` → `alreadyOut`,
    else `failed`), commands `CheckInUserCommand` / `CheckOutUserCommand` (`{ userId }`); the comments of
    `isInWorkshop` / `canCloseWorkshopSession` no longer say "at the exit".
  - `pages/user-detail/user-detail.store.ts` – state `checkInResult` / `checkOutResult` (`null` before a request),
    `clearCheckInResult()` / `clearCheckOutResult()`, computeds `canCheckIn` / `canCheckOut` (false while the open
    session is not loaded – `hasValue()`), mutations `checkInUser` / `checkOutUser`: success → result
    `checkedIn` / `checkedOut`, reload of the open session only, success message; error → result from
    `toFailed…Result(problemCodeOf(error))`, reload of the open session only for `alreadyIn` / `alreadyOut`.
  - `pages/user-detail/user-detail.component.{html,ts}` – „Einchecken …“ (`login`) / „Auschecken …“ (`logout`),
    outlined, before „Bearbeiten“, by `canCheckIn` / `canCheckOut`; not in the ⋯ menu.
  - `pages/user-detail/user-detail-dialogs.service.ts` – `checkInUser()` / `checkOutUser()`: clear the result, open
    the dialog with a `computed` state (`isPending` → `saving`, else the result, else `confirm`) and a callback that
    runs the mutation with the command; the check-out reloads the open session when its dialog closes without a
    check-out (it loaded the session itself).
  - `components/check-in-dialog/` (new) – modal + service. Modal: inputs `viewModel` (`userName`,
    `openSessionStart` – `null` = new session) and `state` (`confirm` / `saving` / `checkedIn` / `alreadyIn` /
    `failed`), outputs `confirmed` / `cancelled`; „Eingecheckt um“ is the current time, refreshed every 10 s; focus on
    „Einchecken“. Service `open(viewModel, state, checkInConfirmed)`: binds them and closes the dialog when `state`
    becomes `checkedIn` (an `effect` destroyed in `afterClosed()`).
  - `components/check-out-dialog/` (new) – container + modal + service. Container: inputs `customerId`, `userName`,
    `state`, output `confirmed`; loads `GET /workshop-sessions/{customerId}/open` itself, maps the running visit
    (`entryTime`) and the running tools (name, start of the running usage) to the view model; without a running visit
    or without a session the modal gets `alreadyOut`; closes with `true` when `state` becomes `checkedOut`, with `false`
    on cancel. Modal: „Ausgecheckt um“ now, „In der Werkstatt seit {{time}} · {{duration}}“ (no units), the warn box
    of the running tools (left out without one), the footnote except in `alreadyOut` / `failed`, spinner and load error
    of its own load; focus on „Abbrechen“; confirm `nav-button`. Service `open(customerId, userName, state,
    checkOutConfirmed): Observable<boolean>`.
  - `components/user-session-banner/user-session-banner.component.ts` – comment of `checkedOutAt`: "last check-out".
- **Translations** (`public/i18n/de.json`, `en.json`): `users.actions.checkIn` / `checkOut`, `users.dialogs.checkIn.*`
  and `users.dialogs.checkOut.*` (texts of the artboards word for word, units left out; plus `durationHours` /
  `durationMinutes` like the dashboard), `users.messages.checkInUser` / `checkOutUser` („{{name}} eingecheckt“ /
  „… ausgecheckt“), `users.pages.userDetails.session.closeAfterCheckout` → „Abrechnen geht erst nach dem Auschecken.“ /
  "Billing is possible after checking out."
- **`shared/state/mutation.ts`** – only the comment on `onError` (the interceptor's snackbar can be turned off);
  `mutation()` itself is unchanged.
- **Skills:** `portal-api` ("Errors from the backend" – the one way out of the snackbar, with the reason),
  `portal-design` (UX 12 – "except …"), `portal-feature` ("Store" – "except …"), and `portal-dialog` – a new section
  "A dialog that waits for its request" (store result + `isPending` → state, `effect` closes on success); not named in
  the scope, but the effect that closes a dialog is a new way of building one and belongs in its skill.
- **Prototype:** `docs/prototype/CheckOutDialog.dc.html` – the units are gone (line of the visit, tool rows, script);
  `sync.sha256` untouched – publishing to the artifact is the maintainer's.

### Decisions

In `src/app/users/README.md`, "User detail", 2026-12-20: Einchecken / Auschecken in the portal (buttons, no time,
banner hint, session start kept); the two dialogs show every outcome themselves (hints instead of an error,
`NO_OPEN_WORKSHOP_SESSION` = „schon ausgecheckt“, no snackbar, success snackbar); the check-out dialog loads the
session, opens in „schon ausgecheckt“ without a running visit, „seit“ = current visit, no units; the focus.

### Tests

- `users/workshop-session.model.spec.ts` – `canCheckIn` / `canCheckOut` (no session, after checking out, inside),
  `toFailedCheckInResult` / `toFailedCheckOutResult` per code.
- `users/pages/user-detail/user-detail.store.spec.ts` – buttons per session state, neither after a load error of the
  session; check-in / check-out: URL, body `{}`, the context token `false`, only the open session reloaded, the result,
  the success message; `409 CUSTOMER_ALREADY_IN_WORKSHOP` → `alreadyIn` + reload; `409 NO_RUNNING_WORKSHOP_USAGE_FOUND`
  and `NO_OPEN_WORKSHOP_SESSION` → `alreadyOut` + reload; `500` / no answer → `failed`, no reload, no snackbar; clear.
- `user-detail-dialogs.service.spec.ts` – both actions: cleared result, the arguments (view model with and without
  open session), the state mapping, the callback runs the mutation with the command, reload after closing the
  check-out dialog without check-out, nothing before the user is loaded.
- `user-detail.component.spec.ts` – „Einchecken …“ / „Auschecken …“ before „Bearbeiten“ and their clicks, neither
  without a known session.
- `check-in-dialog-modal.component.spec.ts`, `check-in-dialog.service.spec.ts` (real `MatDialog`: bindings follow the
  state, confirm keeps it open, closes itself on `checkedIn`, not on `alreadyIn`).
- `check-out-dialog-modal.component.spec.ts`, `check-out-dialog-container.component.spec.ts` (running visit and only
  running tools, `alreadyOut` without running visit / without session, load error, closes with `true` on
  `checkedOut`), `check-out-dialog.service.spec.ts`.
- `core/http/error.interceptor.spec.ts` – no snackbar for a request with `withoutErrorSnackbar()` (409 and no
  answer), error still passed on; `shared/api/problem-code.spec.ts`.
- `npm run check` (lint, Prettier, spec types, all tests, build): **passes – 126 test files, 759 tests**.

### For the browser check

All on the user page `/users/<id>` (desktop; the phone is deferred, issue #9 – the header buttons wrap with the other
actions). Nothing may be written: simulate the two `PUT`s with `route.fulfill`, never let them reach the backend.

- **Header buttons:** a person without an open session → „Einchecken …“ before „Bearbeiten“; with an open session and
  no running visit (all `exitTime` set) → „Einchecken …“; with a running visit (`exitTime: null`) → „Auschecken …“,
  banner hint „Abrechnen geht erst nach dem Auschecken.“. The states can be made by fulfilling
  `GET /api/v1/workshop-sessions/{id}/open` (`null` body / a session; the response now needs `entrySource` and
  `exitSource` per visit – `GATE` / `PORTAL`, `exitSource: null` while running).
- **Dialog „Einchecken“** (click „Einchecken …“):
  - `confirm` without a session: „Startet eine neue Sitzung“; with a session: „Kommt zur offenen Sitzung dazu (seit
    …)“ (the session's `startTime`); „Eingecheckt um“ the current time; focus on „Einchecken“ (green).
  - `saving`: delay the fulfilled `PUT …/workshop-usages/{id}/check-in` → spinner, „Wird eingecheckt …“, disabled.
  - success: `204` → the dialog closes, snackbar „{{name}} eingecheckt“, the page reloads the session (fulfill the
    reload with a running visit → „Auschecken …“).
  - `alreadyIn`: `409` `{ "code": "CUSTOMER_ALREADY_IN_WORKSHOP" }` → info box „… ist schon eingecheckt“, only
    „Schließen“, **no snackbar**, the page reloads the session.
  - `error`: `500` (and `404` `RESOURCE_NOT_FOUND`, or an aborted request) → danger box „Einchecken hat nicht
    geklappt“, „Erneut versuchen“, **no snackbar**; a click retries.
- **Dialog „Auschecken“** (click „Auschecken …“; the dialog sends its own `GET …/workshop-sessions/{id}/open`):
  - `confirm` with a running tool (a summary `running: true` with a usage `endTime: null`) → „In der Werkstatt seit
    {{entry of the running visit}} · {{duration}}“ (no units; not the banner's session start), warn box with „{{tool}} ·
    seit {{start}}“, the footnote „Danach lässt sich …“, focus on „Abbrechen“, confirm navy; without a running tool
    the warn box is gone.
  - loading (delay the dialog's GET) → spinner; its GET failing (`500`) → „Die Daten konnten nicht geladen werden.“
    in the dialog, confirm disabled (this GET keeps the snackbar).
  - opens in `alreadyOut` when the dialog's GET returns a session without a running visit, or `null` → info box, no
    line of the visit, only „Schließen“.
  - `saving` / success: delay / `204` on `PUT …/workshop-usages/{id}/check-out` → „Wird ausgecheckt …“, then closes,
    snackbar „{{name}} ausgecheckt“, page reloads the session.
  - `alreadyOut`: `409` with `NO_RUNNING_WORKSHOP_USAGE_FOUND` and with `NO_OPEN_WORKSHOP_SESSION` → info box „… ist
    schon ausgecheckt“, warn box and footnote gone, only „Schließen“, no snackbar, the page reloads.
  - `error`: `500` / no answer → danger box „Auschecken hat nicht geklappt“, „Erneut versuchen“, no footnote, no
    snackbar.
- Dark mode of both dialogs (tokens only).

### Deviations, not done, open questions

- **Names** (no change of what the user sees): the spec names `CheckInCommand` / `CheckOutCommand` and the keys
  `users.messages.checkIn` / `checkOut`; built as `CheckInUserCommand` / `CheckOutUserCommand`, mutations
  `checkInUser` / `checkOutUser`, keys `users.messages.checkInUser` / `checkOutUser`, API methods `checkInCustomer` /
  `checkOutCustomer` – skills `portal-feature` / `portal-api`: commands and API commands are verb + entity, the message
  key is named after the mutation.
- **Place of the token** (no change of what the user sees): `SHOW_ERROR_SNACKBAR` lives in `shared/api/error-snackbar.ts`,
  not in `core/http/error.interceptor.ts` – `shared/` may not import from `core/` (ESLint), and the API service sets it.
- **My calls inside the contract**, recorded in the README: neither header button while the open session is not loaded
  (first load, load error) – the portal does not know then whether the person is in; the check-out dialog opened in
  `alreadyOut` shows no line of the visit (there is no running visit to show); a visit under an hour reads „23 min“
  (like the dashboard), from an hour „1 h 23 min“; „Eingecheckt / Ausgecheckt um“ refreshes every 10 s while the
  dialog is open.
- **Prototype:** only the units were removed from `CheckOutDialog`; the state `alreadyOut` on opening (no line of the
  visit) is not drawn there – the README records it.
- Not checked: the browser (role `verify`); against the real backend (no request sent).
- No open questions.

Decision pkrantz (in the chat, 20.12.2026): the new section "A dialog that waits for its request" in the
skill `portal-dialog` stays, although the scope did not name the skill.

### Fix after the browser check

- **Keyboard focus after confirming** (finding 1, decision „Fokus zurückgeben“) – both modals move the focus once the
  request has ended: to „Schließen“ in `alreadyIn` / `alreadyOut`, to „Erneut versuchen“ in `failed` (an
  `afterRenderEffect` on the `state` input, the two buttons as `viewChild` with `read: ElementRef`; nothing in
  `saving` / `confirm`, the initial focus stays with `cdkFocusInitial`). The check-out dialog opened in `alreadyOut`
  focuses „Schließen“ as before. Files: `users/components/check-in-dialog/check-in-dialog-modal.component.{ts,html}`,
  `users/components/check-out-dialog/check-out-dialog-modal.component.{ts,html}`; specs: two tests per modal
  (`document.activeElement` after `saving` → `alreadyIn` / `alreadyOut` and → `failed`). Changes what the user sees:
  only where the keyboard focus is.
- **Duration of a long visit** (finding 2, decision „Lange Besuche ab 24 h in Tagen anzeigen“) – in the dialog
  „Auschecken“ a duration of 24 h or more reads in days and hours, without minutes: „1 Tag 1 h“, „40 Tage 2 h“ /
  "1 day 1 h", "40 days 2 h" (`users.dialogs.checkOut.durationDays.one` / `.other`, de and en); below 24 h unchanged
  („23 h 59 min“, „23 min“). The wording is mine – the decision left it open; the minutes are dropped because at that
  length they add nothing. Files: `check-out-dialog-modal.component.ts` (`toDuration`, `MINUTES_PER_DAY`),
  `public/i18n/de.json`, `en.json`; spec: 23 h 59 min, exactly one day, eight days. Changes what the user sees: yes,
  the duration from 24 h on. Recorded in `users/README.md` (dialog „Auschecken“, and the focus under „Focus in the two
  dialogs“); the artboard `CheckOutDialog` shows only a short visit, so it is not changed.
- `npm run check`: **passes – 126 test files, 766 tests**.

### Fix after the review

- **Finding 3** (decision „Auf timeWithDay umstellen“) – „Eingecheckt um“ / „Ausgecheckt um“ use `now() | timeWithDay`
  instead of `date: 'shortTime'`; `DatePipe` left both modals. Files:
  `users/components/check-in-dialog/check-in-dialog-modal.component.{ts,html}`,
  `users/components/check-out-dialog/check-out-dialog-modal.component.{ts,html}`. What the user sees: unchanged ("now"
  is always today, so `timeWithDay` shows the time only).
- **Finding 4** – the `viewChild` queries `cancelButton` / `confirmButton` moved above `now`, before the `computed`s
  (`schaffbar-portal/AGENTS.md`, "File sections"), in both modal `.ts` files. What the user sees: unchanged.
- **Finding 5** – `check-out-dialog-modal.component.spec.ts` gets the case exactly 24 h before now („1 Tag 0 h“) next
  to 23 h 59 min, 25 h 23 min („1 Tag 1 h“) and eight days; the report above ("exactly one day") was wrong until now.
  What the user sees: unchanged.
- **Title of the running tools** (note "Not findings", decision „Plural jetzt beheben“) – the title follows the number
  of running tools: `users.dialogs.checkOut.runningTools.title.one` „Diese Nutzung endet beim Auschecken“ / "This usage
  ends when checking out", `.other` „Diese Nutzungen enden beim Auschecken“ / "These usages end when checking out"
  (`check-out-dialog-modal.component.html`, `public/i18n/de.json`, `en.json`); spec: two tools → `.other`, one tool →
  `.one`. The artboard `docs/prototype/CheckOutDialog.dc.html` follows: title `{{toolsTitle}}` from the number of
  tools, the Tweak `tools` gets the option `several` (lathe and band saw); `sync.sha256` untouched. Recorded in
  `users/README.md` (dialog „Auschecken“, 2026-12-21; the entry rewrapped, so its line over 120 characters is gone).
  What the user sees: yes – the plural with two or more running tools.
- `npm run check`: **passes – 126 test files, 768 tests**.

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

20.12.2026, Playwright MCP, Chromium, dev server started for the check (stopped afterwards), the real local backend.
In every call: `unrouteAll`, then every request to `127.0.0.1:5000` except `GET` intercepted – the two `PUT`s
answered by `route.fulfill` (or aborted), everything else aborted. The request log of the route shows only
`PUT …/workshop-usages/{id}/check-in` / `check-out`, each fulfilled; nothing reached the backend. Screenshots in
`/tmp/claude-1000/s/187833991465/scratchpad/` (`v01-…` to `v29-…`).

### Looked at

All on `/users/<id>`, desktop 1440 × 1000; no sideways scrolling on any page state (`scrollWidth` measured).

- **Header buttons**
  - no open session (Erika Musterfrau, real `GET`, empty body) → „Einchecken …“ (`login`) before „Bearbeiten“, outlined
    (`v01-user-no-session.png`);
  - open session without a running visit (Hans Schmidt, real data; and simulated) → „Einchecken …“, banner
    „Ausgecheckt um … – bereit zum Abrechnen“ (`v02-user-session-no-visit.png`);
  - running visit plus a running tool (simulated session) → „Auschecken …“ (`logout`), banner keeps the session start
    („seit 15:22“) and shows „Abrechnen geht erst nach dem Auschecken.“ (`v10-user-checked-in-running-tool.png`);
  - the page's session `GET` answering `500` → neither button, only „Bearbeiten“, reload, ⋯
    (`v23-user-session-load-error.png`);
  - real data with the new fields: Jan Bauer (running visit, `GATE`) and Paul Becker (visits with `entrySource` /
    `exitSource` `PORTAL`, tab „Offene Sitzung“) load without a zod error (`v22-…`).
- **Dialog „Einchecken“**
  - `confirm` with an open session: „Kommt zur offenen Sitzung dazu (seit 10.11.26, 17:50)“, „Eingecheckt um“ the
    current time, focus on „Einchecken“ (accent green), texts word for word as `CheckInDialog`, content does not
    scroll (`v03b-…`); without a session: „Startet eine neue Sitzung“ (`v04-…`);
  - `saving` (`PUT` delayed 2.5 s): spinner, „Wird eingecheckt …“, disabled, `aria-busy="true"` (`v05-…`);
  - success (`204`, the next `GET` with a running visit): dialog closes, snackbar „Erika Musterfrau eingecheckt“, the
    open session reloaded once, header shows „Auschecken …“, banner „In der Werkstatt seit 20:21“ (`v06-…`);
  - `alreadyIn` (`409 CUSTOMER_ALREADY_IN_WORKSHOP`): info box „… ist schon eingecheckt“ / „Vermutlich gerade eben am
    Tor. Es wurde nichts geändert.“, only „Schließen“, no snackbar, the page behind reloaded at once (header switched to
    „Auschecken …“) (`v07-…`, `v07b-…`);
  - `error`: `500`, `404 RESOURCE_NOT_FOUND`, aborted request – each the danger box „Einchecken hat nicht geklappt“,
    „Erneut versuchen“, dialog stays open, no snackbar, no reload (`v08-…`); „Erneut versuchen“ retries („Wird
    eingecheckt …“, `v09-…`) and closes on `204`.
- **Dialog „Auschecken“**
  - `confirm` with a running tool: „Ausgecheckt um“ now, „In der Werkstatt seit 18:59 · 1 h 23 min“ (the current
    visit, not the banner's 15:22), no units, warn box „Diese Nutzung endet beim Auschecken“ with only the running tool
    („Drechselbank · seit 19:42“, the stopped „Bandsäge“ left out), footnote, focus on „Abbrechen“, confirm navy
    (`rgb(7, 16, 33)`); the dialog sent its own `GET` (`v11-…`, `v11b-…`); without a running tool: no warn box,
    „seit 20:00 · 23 min“ (`v12-…`);
  - loading (dialog `GET` delayed): spinner, „Auschecken“ disabled (`v13-…`); dialog `GET` `500`: „Die Daten konnten
    nicht geladen werden.“ in the dialog, confirm disabled, plus the interceptor's snackbar (contract: this `GET` keeps
    it) (`v14-…`);
  - opens in `alreadyOut`: dialog `GET` returning a session without a running visit, and returning no session – info
    box, no line of the visit, only „Schließen“ (focused); after closing the page reloads and shows „Einchecken …“
    (`v15-…-noRunningVisit.png`, `v15-…-noSession.png`, `v16-…`);
  - `saving` / success: „Wird ausgecheckt …“ disabled (`v17-…`), on `204` the dialog closes, snackbar „Hans Schmidt
    ausgecheckt“, page reloads → „Einchecken …“, banner „bereit zum Abrechnen“ (`v18-…`);
  - `alreadyOut` after the request: `409 NO_RUNNING_WORKSHOP_USAGE_FOUND` and `409 NO_OPEN_WORKSHOP_SESSION` – info
    box, warn box and footnote gone, only „Schließen“, no snackbar, the page behind reloaded at once (`v19-…`);
  - `error`: `500` and an aborted request – danger box „Auschecken hat nicht geklappt“, warn box stays, footnote gone,
    „Erneut versuchen“, no snackbar (`v20-…`);
  - a real visit since 10.11. (Jan Bauer, only opened and cancelled): „seit 10.11.26, 18:11 · 962 h 13 min“ (`v21-…`).
- **Dark mode** (`color-scheme: dark` on `html`): check-out `confirm` / `error` / `alreadyOut`, check-in `confirm` /
  `alreadyIn`, the page – all colours from tokens, readable (`v24-…` to `v29-…`).
- **Console:** only the browser's „Failed to load resource“ lines of the simulated `409` / `500` / `404` / aborted
  responses; no zod and no Angular error.
- Texts German throughout, no translation keys on screen.

### Findings

- **should** – keyboard focus is lost after confirming. Both dialogs, desktop 1440: the clicked confirm button is
  disabled while saving, so the focus drops to `<body>` and stays there in `alreadyIn` / `alreadyOut` (where the
  confirm button is removed) and in `error` (measured: `document.activeElement` = `BODY`; Enter does nothing, one Tab
  brings it back to „Schließen“ / the first button). Skill `portal-design` UX 13 (keyboard / visible focus) – expected:
  the focus moves to „Schließen“ in `alreadyIn` / `alreadyOut` and to „Erneut versuchen“ in `error`. Screenshot
  `v07-checkin-already-in.png` (focus not visible).
  Decision pkrantz (in the chat, 20.12.2026): „Fokus zurückgeben“ – fix it as expected above; sent back to the role
  portal by the main session.
  State: fixed (role portal, called again, 20.12.2026 – "Fix after the browser check" in section 3)
- **should (no rule broken – a question for the maintainer)** – the duration of a long visit reads „962 h 13 min“
  (Jan Bauer, real visit since 10.11., `v21-checkout-real-long-visit.png`). A forgotten check-out is exactly the case
  where staff check out by hand; days („40 T 2 h“) or the date alone could be clearer. The contract only says „the
  duration from it until now“, the format is like the dashboard.
  Decision pkrantz (in the chat, 20.12.2026): „Lange Besuche ab 24 h in Tagen anzeigen“ – in the dialog „Auschecken“,
  a duration of 24 h or more is shown in days (the exact wording, de and en, as the skills say); below 24 h it stays
  as it is. Changes the contract row „Portal: dialog „Auschecken““; sent back to the role portal by the main session.
  State: fixed (role portal, called again, 20.12.2026 – "Fix after the browser check" in section 3); the wording
  „1 Tag 1 h“ / „40 Tage 2 h“ (en „1 day 1 h“ / „40 days 2 h“) confirmed by pkrantz in the chat, 20.12.2026
  („Wortwahl passt“); no second browser check (pkrantz: „direkt mit der Review weiter“)

Notes, not findings against the page:

- After a `409` the time box „Eingecheckt um …“ / „Ausgecheckt um … · In der Werkstatt seit …“ stays above „Es wurde
  nichts geändert.“ (`v07-…`, `v19-…`) – as drawn in `CheckInDialog` / `CheckOutDialog` (the box is outside the
  state's `sc-if`). The check-out dialog opened in `alreadyOut` hides the line of the visit (README 2026-12-20), so the
  two `alreadyOut` look different. A design point for the artboards, if the maintainer wants it changed.
- A failed load of the check-out dialog shows the same text twice (in the dialog and in the snackbar, `v14-…`) – as the
  contract says (the dialog's `GET` keeps the snackbar).
- The real database already holds portal visits from today: Paul Becker, session since 2026-12-20 18:42 UTC, two
  visits with `entrySource` / `exitSource` `PORTAL`, one still running – not written by this check (nothing but `GET`
  reached the backend).

### Not checked

- The phone – deferred (skill `portal-design`, „Phone“, issue #9).
- „Abbrechen“ while the request is still running (it is enabled during `saving`) – the contract says nothing about it.
- The English texts (`en.json`) on screen.
- Whether the Claude artifact of the prototype differs from `docs/prototype/` (compared against the files only).

## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

20.12.2026, first run. Reviewed: `git diff 462f002` (no commits since the base – all of it is in the working tree,
staged and unstaged) and every new file from `git status`, against section 1, `AGENTS.md`, `schaffbar-backend/AGENTS.md`,
`schaffbar-portal/AGENTS.md`, the skills `backend-{aggregate,use-case,rest-api,testing}`,
`portal-{api,feature,component,dialog,design}`, the artboards `CheckInDialog` / `CheckOutDialog` and
`users/README.md`. Neither `mvn -q test` nor `npm run check` was run (no finding depends on them), so the test counts
in sections 2 and 3 were not recounted.

### Findings

1. **should** – `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/domain/workshop_usage/WorkshopUsageTest.java:33-34`
   – the wrapped builder chain (`.entrySource(entrySource) //`, `.build();`) is indented 4 instead of the continuation
   indent 8 (`schaffbar-backend/AGENTS.md`, "Formatting": "code written outside the IDE must look as if it had been
   formatted with it", "continuation indent 8"). Change: indent both lines by 8, like `WorkshopUsageStartTest`. State:
   open.
   State: fixed (role backend, called again, 21.12.2026 – "Fix after the review" in section 2)
2. **should** – `.agents/skills/backend-aggregate/SKILL.md:137` – the guard example in "How a check is written" still
   shows `public List<SchaffbarEvent> stop() {`. Since this change the entity's command is
   `stop(WorkshopUsageSource exitSource)`, so the skill quotes a signature that no longer exists (`schaffbar-backend/AGENTS.md`,
   "Skills": a skill holds every rule of its topic, as documentation of the team). Change: write the example as
   `stop(WorkshopUsageSource exitSource)` (the body with `…` can stay). State: open.
   State: fixed (role backend, called again, 21.12.2026 – "Fix after the review" in section 2)
3. **should** – `schaffbar-portal/src/app/users/components/check-in-dialog/check-in-dialog-modal.component.html:13` and
   `check-out-dialog/check-out-dialog-modal.component.html:22` – „Eingecheckt um“ / „Ausgecheckt um“ format the time
   with `date: 'shortTime'`; skill `portal-design`, "Building blocks" says that times of a session always use
   `timeWithDay`, not `date: 'shortTime'` (the only exception named there is the close-session table). The text looks
   the same, because "now" is always today. Change: use `now() | timeWithDay`, or, if "now" is meant to be an
   exception, record it in the skill next to the existing one. State: open.
   Decision pkrantz (in the chat, 21.12.2026): „Auf timeWithDay umstellen“ – use `timeWithDay`, no exception in the
   skill; sent back to the role portal by the main session.
   State: fixed (role portal, called again, 21.12.2026 – "Fix after the review" in section 3)
4. **should** – `check-in-dialog-modal.component.ts:61-62`, `check-out-dialog-modal.component.ts:84-85` – the
   `viewChild` queries come after the `computed`s. `schaffbar-portal/AGENTS.md`, "File sections" sets the order of a
   component as injected services, inputs, outputs, signals, form, `computed`, constructor, and the existing queries
   come before the `computed`s (`user-list.component.ts:80`, `rfid-tag-list.component.ts:78`). Change: move both
   queries above `now`. State: open.
   State: fixed (role portal, called again, 21.12.2026 – "Fix after the review" in section 3)
5. **should** – `check-out-dialog/check-out-dialog-modal.component.spec.ts:120-122` against section 3 ("Fix after the
   browser check": "spec: 23 h 59 min, exactly one day, eight days") – no case covers exactly one day. The middle case
   is 25 h 23 min („1 Tag 1 h“), so the boundary from the other side (1440 min → „1 Tag 0 h“, `days > 0` in
   `toDuration`) is not tested, and the report claims a test the code does not have (role `review`, "The reports").
   Change: add a case with an entry exactly 24 h before "now". State: open.
   State: fixed (role portal, called again, 21.12.2026 – "Fix after the review" in section 3)

Findings 1 and 2 sent back to the role backend, 4 and 5 to the role portal by the main session (21.12.2026) – no
decision needed, they ask for what the skills already say.

No **must**: every contract row was found as decided – paths, `204`, the codes and their mapping to `alreadyIn` /
`alreadyOut` / `failed`, the two fields in the entity, view, payloads, `…ApiDto` and zod schema (not in the feature
model), V16 with its comment, the ArchUnit rule "at most one read facade" with both skills and `ddd-overview.md`, the
path exception in `backend-rest-api` with its reason, WU-8 and WU-10 word for word with "Enforced in" true, Bruno, the
glossary row, the token that only the two commands set, the buttons, both dialogs with the texts of the artboards,
the focus, the success messages and the decisions in `users/README.md`. The tests cover every side the scope asks for:
both sources at entity, service, use case and controller level, the payloads, every `409` / `404` / `400` of the
controller, the acceptance tests `wu1` / `wu2` / `wu4` / `wu5` / `wu9` / `wu10` through the new endpoints with both
sides, and the device tests with `GATE`.

### Not findings – for the maintainer

- The names `CheckInUserCommand` / `checkInUser` / `users.messages.checkInUser` (contract: `CheckInCommand`,
  `users.messages.checkIn`) follow skill `portal-feature` (verb + entity, the key named after the mutation). Section 3
  reports it and nothing visible changes. Accept it, or change the contract wording next time.
- `users.dialogs.checkOut.runningTools.title` „Diese Nutzung endet beim Auschecken“ is singular, as in the artboard,
  which only draws one tool. With two running tools (TU-1 allows more than one) the singular reads wrong. This is a
  design point for `CheckOutDialog`, not a rule.
  Decision pkrantz (in the chat, 21.12.2026): „Plural jetzt beheben“ – the title follows the number of running tools
  (singular for one, plural for more; de and en), and the artboard `CheckOutDialog` follows; sent back to the role
  portal by the main session.
  State: fixed (role portal, called again, 21.12.2026 – "Fix after the review" in section 3; artboard `CheckOutDialog`
  with the new Tweak option `tools` = `several`)
- `src/app/users/README.md:54` is 125 characters long, the only README line over 120 (no rule for feature READMEs;
  Prettier keeps prose as written).
