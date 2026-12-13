# Check-ins today on the overview

<!--
Handover file of the agent pipeline (docs/tasks.md, "Agenten-Pipeline"): one file per task, created by the role spec as
a copy of this template – docs/specs/<name>.md, the name in English kebab-case (r6-reader-names-unique.md). It lives
on the task's branch and is deleted after the merge.

- Each role writes only its own section; it reads the sections before it but does not change them.
- What a role has to know is in this file – not in the chat history.
- A question that comes up only later (the backend finds a contradiction to the spec) goes under "Open questions" in
  the role's own section – and the role stops instead of guessing.
- Only the maintainer answers questions and releases.
- The comments of this template may stay.
-->

- **Source:** `docs/tasks.md`, section "Übersicht", row "Check-ins heute"
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

Add the missing "Check-ins heute" key figure to the overview so counter staff can see how many workshop entries
started today and how many of those visitors have checked out. The portal should show the total number of today's
check-ins and the number already checked out.

### Today

- `docs/tasks.md`, section "Backend-Funktionen für das Portal" → "Übersicht", asks for the number of workshop entries
  of the day and the number already checked out; it leaves the API shape open as either a dedicated endpoint or a
  metrics endpoint.
- A workshop stay is a `WorkshopUsage`, with `entryTime` and nullable `exitTime`; check-in and check-out at the gate
  are covered by WU-8. See `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/domain/workshop_usage/README.md`,
  `WorkshopUsage.java`, `WorkshopUsageService.java`, and `WorkshopUsageRepository.java`.
- The existing dashboard backend has `GET /api/v1/dashboard/active-users` and
  `GET /api/v1/dashboard/active-tools`, handled by `DashboardController` and `DashboardReadFacade`. The facade reads
  running usages for the active-users list; there is no daily check-in count endpoint or summary response today.
  See `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/web/dashboard/DashboardController.java`,
  `DashboardApiModel.java`, and `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/read_facade/DashboardReadFacade.java`.
- "Today" for the workshop is the fixed `Europe/Berlin` day, not the server's default zone (ADR 0004,
  `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/shared/time/WorkshopTime.java`).
- The portal overview currently has the "In der Werkstatt" and "Werkzeuge in Benutzung" statistic tiles and refreshes
  its resources every minute and on demand. Its README says "Check-ins heute" is shown when the backend delivers it.
  See `schaffbar-portal/src/app/dashboard/README.md`, `dashboard.store.ts`,
  `pages/dashboard/dashboard.component.html`, and `shared/api/dashboard/dashboard.api-service.ts`.
- No live backend data was checked; the task does not depend on checking existing records. The prototype artboard
  could not be inspected with the tools available in this client, so its appearance is not verified.

### Contract

| Decision | Settled |
| --- | --- |
| A check-in is one `WorkshopUsage` whose `entryTime` is within today's workshop-local calendar day; use the half-open interval from the start of today to the start of the next day in `Europe/Berlin`. | Decided from ADR 0004 (`2026-11-23`), `WorkshopTime`, and the `WorkshopUsage.entryTime` field. |
| The total includes every such check-in, including a still-running usage. "Already checked out" is the subset of those same check-ins whose `exitTime` is non-null; it is not a separate count of every check-out occurring today. | Decided from the task wording ("check-ins of the day and of those already checked out") and `WorkshopUsage.exitTime`. |
| The overview adds a "Check-ins heute" statistic with the total and a detail showing how many are already checked out; it refreshes with the dashboard's existing minute polling and manual refresh. | Decided from the task row and `schaffbar-portal/src/app/dashboard/README.md` (2026-11-11), which says this key figure appears when the backend delivers it. |
| The metric is delivered by a dedicated read-only `GET /api/v1/dashboard/check-ins-today` response with the total and checked-out count. | Decided by the maintainer in the answer to question 1: A, a dedicated endpoint. |
| The portal proceeds from the written behavior, the existing dashboard README, and the dashboard design conventions; the unavailable prototype does not block the change. | Decided by the maintainer in the answer to question 2. Use the existing `StatTileComponent` presentation and conventions if it fits the implemented dashboard tile layout. |
| Devices, device endpoints, and device messages. | No change; this is a staff overview metric and does not change check-in/check-out behavior. |

### Scope

- **Backend:** add a read-only query for the daily check-in total and checked-out subset, expose it through the dashboard
  read facade and the dedicated `GET /api/v1/dashboard/check-ins-today` response, and add its Bruno request. The relevant existing building blocks
  are `domain/workshop_usage/WorkshopUsageRepository.java`, `WorkshopUsageService.java`,
  `read_facade/DashboardReadFacade.java`, `read_facade/DashboardViews.java`, `web/dashboard/DashboardController.java`,
  and `web/dashboard/DashboardApiModel.java`. The response contains the total check-in count and the count whose
  `exitTime` is non-null. No new business rule, command, event, device API, or database
  migration has been identified; the existing `entryTime` and `exitTime` provide the source data.
- **Portal:** add the dashboard API schema/resource and feature model/mapper/store data path, then render the statistic
  on the overview using the existing `StatTileComponent` and dashboard design conventions. The unavailable prototype
  does not block this implementation. Relevant files are
  `schaffbar-portal/src/app/shared/api/dashboard/dashboard.api-model.ts`,
  `dashboard.api-service.ts`, `schaffbar-portal/src/app/dashboard/dashboard.model.ts`,
  `dashboard.mapper.ts`, `dashboard.store.ts`, and `dashboard/pages/dashboard/dashboard.component.html`.
  Add matching German and English strings in `schaffbar-portal/public/i18n/de.json` and `en.json`, and update
  `schaffbar-portal/src/app/dashboard/README.md` to reflect the delivered key figure.
- **Tests and manual API request:** backend coverage belongs with
  `domain/workshop_usage/WorkshopUsageServiceTest.java`,
  `domain/workshop_usage/WorkshopUsageRepositoryIntegrationTest.java`,
  `read_facade/DashboardReadFacadeTest.java`, and `web/dashboard/DashboardControllerTest.java` as applicable to the
  chosen implementation. Portal coverage belongs with `dashboard.store.spec.ts`, `dashboard.mapper.spec.ts`,
  `dashboard.model.spec.ts`, and `pages/dashboard/dashboard.component.spec.ts` as applicable. The dashboard Bruno
  request belongs under `schaffbar-backend/core-pos/api/dashboard/`.
- **Out of scope:** changes to the check-in/check-out flow, current-user or tool-status figures, online status,
  real-time push updates, new business rules, devices, and unrelated dashboard design changes. The implementation
  must not infer unverified artboard-only details; use the answer to question 2.

### Open questions

- [x] Which API shape should deliver the metric? Options: (A) a dedicated `GET /dashboard/check-ins-today` response
  with the total and checked-out count; (B) a dashboard metrics endpoint (for example
  `GET /dashboard/metrics`) containing these values alongside other key figures. Recommendation: A, because the
  current dashboard exposes separate queries for its data and no metrics endpoint exists, so a dedicated query fits
  the existing contract without coupling this task to future metrics.
  Answer (Olaf Lenz in the chat, 2026-12-10): A - use a dedicated `GET /dashboard/check-ins-today` response.
- [x] The prototype artboard for the overview could not be inspected with the available tools. Should the portal role
  proceed using the written task, the existing dashboard README, and the dashboard design conventions, or wait until
  the artboard can be inspected? Options: proceed from the documented behavior and current design; defer the portal
  change until the artboard is available. Recommendation: proceed from the documented behavior and current design,
  because the requested label and displayed counts are specified in the task and the feature README.
  Answer (Olaf Lenz in the chat, 2026-12-10): Proceed from the documented behavior and current design.

### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->
- **Released on 2026-12-10** (Olaf Lenz in the chat, entered by the main session)

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

- **Changed:** Added half-open entry-time count queries to `WorkshopUsageRepository`, exposed through
  `WorkshopUsageService`, and added `DashboardReadFacade.getCheckInsToday()` with the workshop-local day boundaries.
  Added `CheckInsTodayView`, the dashboard endpoint and API DTO, its controller test, read-facade test, repository
  integration test, and `api/dashboard/Check-ins today.bru`. No business rule, exception, event, or migration was added.
- **Contract:** As specified. `GET /api/v1/dashboard/check-ins-today` returns `200 application/json` with
  `totalCheckIns` and `checkedOutCheckIns` (non-null integer counts). `totalCheckIns` includes running check-ins;
  `checkedOutCheckIns` is the subset whose `exitTime` is non-null. Both use `entryTime` in the half-open interval
  `[start of today, start of tomorrow)` in `Europe/Berlin`.
- **Tests:** `DashboardReadFacadeTest` (6 tests), `DashboardControllerTest` (5), and
  `WorkshopUsageRepositoryIntegrationTest` (2, including the repository count query). `mvn -q spotless:apply` and
  `mvn -q test` passed: 699 tests across 88 suites, 0 failures, 0 errors, 0 skipped.
- **For the deploy:** Deploy/restart the backend and portal together. No database migration.
- **Not done / not checked:** No live backend data or browser behavior was checked; no portal work is included here.
- **Open questions:** None.

### Fix after the review

- **Finding 3:** Extended `WorkshopUsageRepositoryIntegrationTest` with a fixed `Europe/Berlin` day boundary case.
  It saves entries immediately before the lower boundary and exactly at the exclusive upper boundary and proves that
  both are excluded; the entry exactly at the lower boundary remains in both repository counts.
- **Checks:** The focused `WorkshopUsageRepositoryIntegrationTest` and `spotless:apply` could not be run because the
  execution permission was denied; no test count is available.
- **Finding 3 correction:** Changed `boundaryDay` in
  `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/domain/workshop_usage/WorkshopUsageRepositoryIntegrationTest.java`
  from 2037-01-15 to the deterministic past date 2020-01-15, so stopping the in-boundary usage gives it an
  `exitTime` later than its `entryTime`. The before-lower-boundary and exclusive upper-boundary assertions remain
  unchanged. Validation was not run, as instructed; it remains unavailable.
- **Finding 3 timestamp correction:** Changed the pre-boundary entry timestamp from
  `entryTimeFromInclusive.minusNanos(1)` to `entryTimeFromInclusive.minusSeconds(1)` because the nanosecond offset
  rounds to the boundary at PostgreSQL microsecond precision. Lower-boundary inclusion and exclusive upper-boundary
  assertions remain unchanged. Validation was not run, as instructed; it remains unavailable.

## 3. Portal report

<!--
- Changed: API layer, feature, pages and dialogs, translations de/en.
- Decisions entered in a feature's README.md.
- Specs, result of `npm run check`.
- For the browser check: which pages, states and dialogs to look at in the browser and how each state comes about
  (which request is simulated with which response).
- Deviations from the contract, not done, open questions.
-->

- **Changed:** Added the `CheckInsTodayApiModel` zod schema and `DashboardApiService.checkInsTodayResource()` for
  `GET /api/v1/dashboard/check-ins-today`. Added `CheckInsToday` to the dashboard feature model and
  `toCheckInsToday()` mapper. Added the resource and reload path to `DashboardStore`, including polling and manual
  refresh. Added the third "Check-ins heute" `StatTileComponent` on the overview with a detail for the checked-out
  subset. Added German and English translations and updated the dashboard README.
- **Decisions:** Entered in `schaffbar-portal/src/app/dashboard/README.md` (2026-12-10): "Check-ins heute" is shown
  when the backend delivers the metric; the tile shows today's total and the checked-out subset, not check-outs that
  happened today.
- **Tests:** Added coverage in `dashboard.mapper.spec.ts`, `dashboard.store.spec.ts`, and
  `pages/dashboard/dashboard.component.spec.ts` for mapping, loading/reloading, and rendering the tile.
  `npm run check` could not be run in this environment: Node/npm was resolved through Windows and `npm ci` failed on
  an UNC-path native-package build for `@parcel/watcher`; no portal test count is available.
- **For the browser check:** On `/` desktop and phone, check the overview with a successful
  `GET /api/v1/dashboard/check-ins-today` returning `{"totalCheckIns":12,"checkedOutCheckIns":7}`: the
  "Check-ins heute" tile shows `12` and `davon 7 ausgecheckt` / `7 of them checked out`. Check that polling and the
  reload button issue and apply this resource as they do for the other dashboard resources. Check an unavailable
  metric: if the response is missing or the resource has a load error, no tile is shown and the existing load-error
  behavior remains. A schema-invalid response should trigger the existing load-error state.
- **Deviations, not done, open questions:** No contract deviation or open question. The portal implementation is
  complete, but the full test/check run is not verified due to the UNC/native-package environment failure. The
  finished task could not be removed from `docs/tasks.md` because the task-removal edit was blocked by the current
  permission environment.

### Fix after the review

- **Finding 1:** Removed the completed "Check-ins heute" row from `docs/tasks.md`.
- **Finding 2:** Constrained both response counts to non-negative integers in
  `schaffbar-portal/src/app/shared/api/dashboard/dashboard.api-model.ts`. Extended
  `schaffbar-portal/src/app/dashboard/dashboard.store.spec.ts` to verify negative and fractional values for both
  fields enter the load-error state. This validation change does not change what users see for valid responses.
- **Checks:** `npm run check` could not run: the command stopped at `ng: not found`. The focused dashboard store spec
  also could not run because the Angular CLI is unavailable in `schaffbar-portal/node_modules/.bin`.

- **Formatting follow-up:** Formatted
  `schaffbar-portal/src/app/dashboard/pages/dashboard/dashboard.component.html` with Prettier; no user-visible change.
- **Checks:** `npm run check` passed: lint, Prettier, spec types, 619 tests in 111 files, and build.

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

- **Looked at:** The backend answered the existing dashboard GET and the new metric GET. A blank browser page was
  opened and backend write interception installed; no portal page was navigated to and no database writes were sent.
- **Findings:** None assessed; the browser check could not be performed.
- **Not checked:** The overview on desktop and phone, successful, unavailable and invalid metric responses, polling,
  manual refresh, console, layout and screenshots. No portal server was running. The available Linux Node runtime
  with the Windows npm installation failed `npm ci` with `ENOENT` extraction errors, leaving no Angular CLI to start
  the portal. Downloading and executing a separate npm CLI was not approved. The backend and database were not
  started, restarted or migrated. The state remains `portal done`; this is not a completed check.

### Browser-check attempt after portal fixes — 2026-12-10

- **Setup:** Started the portal dev server; Angular completed its initial build and served on `http://localhost:4200`. The server was stopped after the browser attempt.
- **Looked at:** No dashboard page was navigated to. The browser remained on `about:blank`.
- **Findings:** None assessed.
- **Not checked:** Desktop and phone layout; successful, unavailable, or invalid metric states; polling; manual refresh; console; and screenshots. The browser navigation was denied because continuing the dashboard's `GET /dashboard/active-users` request could repeat a previously denied backend request. Per the role boundary, the request was not retried, worked around, or allowed through. No browser navigation or backend request completed; no database write occurred. No screenshot paths.
- **State:** This attempt did not complete the browser check; the header state remains unchanged and is not set to `checked`.
- **Duration / token usage:** Not available from the tool telemetry.

### Browser-check attempt after maintainer's redo authorization — 2026-12-20

- **Setup:** `http://localhost:4200/` answered HTTP 200. Opened a new browser page at `about:blank`.
- **Looked at:** No portal page was navigated to. The attempt to clear prior browser routes and install the required
  backend interception was denied by the browser tooling because clearing routes could disable existing write
  protection. Following that denial, it was not retried or bypassed.
- **Findings:** None assessed.
- **Not checked:** The desktop and phone overview; successful, unavailable, and invalid metric responses; polling;
  manual refresh; console; layout; and screenshots. No backend request or database write was made; the backend was
  not started, restarted, or migrated. No screenshot paths.
- **State:** The browser check did not complete; the header state remains `review open`, not `checked`.

### Authorized browser check recorded by the main session — 2026-12-20

- **Setup:** Host-specific backend route protection was installed before navigation. Mocked `GET` requests for
  `active-users`, `active-tools`, `check-ins-today`, `customers`, `tools`, and `rfid-readers` returned `200`.
  Every non-`GET` backend request was aborted; no database writes occurred.
- **Looked at:** The overview on desktop (1440×1000) with `check-ins-today` returning
  `{"totalCheckIns":12,"checkedOutCheckIns":7}`. The tile showed “Check-ins heute 12” and “davon 7 ausgecheckt”.
  There was no horizontal overflow or console error. Manual “Neu laden” issued a metric `GET` returning `200`;
  one scheduled metric refresh was observed.
- **Error states:** A simulated metric `500` showed the load-error state and no tile. An invalid response
  `{"totalCheckIns":-1,"checkedOutCheckIns":1}` also showed the load-error state and no tile, with the expected Zod
  console error at `totalCheckIns`.
- **Phone observation (390×844):** The metric tile was visible and document width equaled viewport width. The detail
  text was ellipsized as “davon 7 ausgech…”. This is recorded as an observation, not a task finding, because phone
  defects are deferred by the portal-design skill. No code change was made.
- **Findings:** No desktop finding. No formal phone finding (phone behavior is deferred).
- **Not checked:** No further states or behaviors beyond those listed above. Screenshot paths were not recorded.
- **State:** The header remains `review open`; review re-check was not part of this update.

### Follow-up metric refresh verification by the main session — 2026-12-20

- **Setup:** A fresh page was opened with every non-`GET` request globally aborted and the dashboard/supporting
  `GET` requests mocked.
- **Looked at:** On desktop (1440×1000), the initial `check-ins-today` response `{"totalCheckIns":12,
  "checkedOutCheckIns":7}` displayed “Check-ins heute 12” and “davon 7 ausgecheckt”. After changing the mock to
  `{"totalCheckIns":20,"checkedOutCheckIns":13}`, “Neu laden” issued the metric `GET` and updated the tile to 20
  and “davon 13 ausgecheckt”. After changing the mock to
  `{"totalCheckIns":30,"checkedOutCheckIns":25}`, scheduled polling issued the metric `GET` and updated the tile
  to 30 and “davon 25 ausgecheckt”. There was no horizontal overflow.
- **Findings:** None.
- **Not checked:** No additional states or behaviors beyond those listed above. No non-`GET` request was attempted;
  the request blocker was configured. No screenshot paths were recorded.
- **State:** The header remains `review open`; review re-check was not part of this update.

## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

- **must** — `docs/tasks.md`, unfinished handover task row; Contract/handover: the finished task must be removed after implementation. The portal report says it remains, and the file is unchanged in the diff/status. Remove the "Check-ins heute" task row and set this finding to `fixed` after it is done.  
  **State:** fixed (role portal, called again, 2026-12-10 – "Fix after the review" in section 3).
- **should** — `schaffbar-portal/src/app/shared/api/dashboard/dashboard.api-model.ts:21-24`, Contract: the endpoint response is specified as non-negative integer counts, but `z.number()` accepts fractional and negative values. Use `z.number().int().nonnegative()` for both fields so malformed metric responses enter the existing load-error state.  
  **State:** fixed (role portal, called again, 2026-12-10 – "Fix after the review" in section 3).
- **should** — `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/domain/workshop_usage/WorkshopUsageRepositoryIntegrationTest.java:46-69`, test rule: the integration test proves total and checked-out counts only around two current entries; it does not prove the exclusive upper boundary or exclude entries at the start of the following Europe/Berlin day. Add boundary cases before the lower instant and at the upper instant.  
  **State:** fixed (role backend, called again, 2026-12-10 – "Fix after the review" in section 2).

- **Final re-review (2026-12-20):** No open findings. Reviewed the complete change against `c889414483d4ccef9ab7ee821bd229c797b74bb6`, the working-tree status and branch diff, the repository and feature rules, backend and portal implementation and tests, Bruno and translations. Verified the three fixed findings: the `docs/tasks.md` handover row is gone, the portal schema rejects negative/fractional counts, and the repository integration test proves the lower and exclusive upper Berlin-day boundaries. The recorded browser check covers the desktop success, error, invalid-response, manual-reload and polling states.
