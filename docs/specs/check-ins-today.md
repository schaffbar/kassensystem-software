# Visitors today on the overview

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

- **Source:** GitHub issue [#18 – "Kennzahl auf der Übersicht: Wie viele Personen waren heute schon in der Werkstatt?"](https://github.com/schaffbar/kassensystem-software/issues/18)
- **Branch:** `18-visitors-today`
- **State:** review done
- **Base commit:** `bd2efd477597ddfafef4d54b258f4518ea555038` (`main`, branch `18-visitors-today`)

## 1. Spec

### Task

Add a "Visitors today" key figure to the overview so counter staff can see how many distinct people have been in the
workshop today and how many of them have already left. A person counts once even if the person enters and leaves more
than once during the day.

### Today

- GitHub issue #18 decides the follow-up contract: "Besucher heute" counts distinct people with at least one
  `WorkshopUsage` today. The text under the metric says how many of those people have already gone. The issue keeps
  the overview as the place for the metric; the dedicated endpoint is retained from the answered prior contract.
- A workshop stay is a `WorkshopUsage`, with `entryTime` and nullable `exitTime`; check-in and check-out at the gate
  are covered by WU-8. See `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/domain/workshop_usage/README.md`,
  `WorkshopUsage.java`, `WorkshopUsageService.java`, and `WorkshopUsageRepository.java`.
- The implemented follow-up base already has `GET /api/v1/dashboard/check-ins-today`, returning usage-based
  `totalCheckIns` and `checkedOutCheckIns` counts. It is served by `DashboardController` and `DashboardReadFacade`.
  It also has `GET /api/v1/dashboard/active-users` and `GET /api/v1/dashboard/active-tools`.
  See `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/web/dashboard/DashboardController.java`,
  `DashboardApiModel.java`, and `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/read_facade/DashboardReadFacade.java`.
- "Today" for the workshop is the fixed `Europe/Berlin` day, not the server's default zone (ADR 0004,
  `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/shared/time/WorkshopTime.java`).
- The portal overview currently has the "In der Werkstatt" and "Werkzeuge in Benutzung" statistic tiles and refreshes
  its resources every minute and on demand. Its README says "Check-ins heute" is shown when the backend delivers it.
  The implemented tile currently uses that old label and usage-based response fields.
  See `schaffbar-portal/src/app/dashboard/README.md`, `dashboard.store.ts`,
  `pages/dashboard/dashboard.component.html`, and `shared/api/dashboard/dashboard.api-service.ts`.
- No live backend data was checked for this follow-up. GitHub issue #18 makes the accepted title and prototype part
  explicit: the tile title must be "Besucher heute" and the acceptance criterion requires updating artboard `Main`
  (`Tweak load = loaded`). No maintainer answer excluded the prototype. This follow-up could not inspect the `Main`
  artboard source or the Claude artifact in the tools available here, and it did not edit or claim to sync either side.
  The repository prototype is documented in `docs/prototype/README.md`; its artifact is synced with
  `prototype-sync`, which requires the artifact owner and Claude Code tools that this client may not have.

### Contract

| Decision | Settled |
| --- | --- |
| “Today” is the half-open workshop-local calendar interval `[start of today, start of tomorrow)` in `Europe/Berlin`; an entry belongs to today only when its `entryTime` is in that interval. | Decided from GitHub issue #18 and ADR 0004 (`2026-11-23`) / `WorkshopTime`. |
| The total is the number of distinct people (`customerId`) who have at least one `WorkshopUsage` starting in today's interval. If the same person has several usages today, the person counts once. | Decided from issue #18: "Zahl der Personen, die heute mindestens einmal eingecheckt haben – wer zweimal kommt, zählt einmal." |
| "Already checked out" is the number of distinct people in today's total who are no longer checked in at the time of the read. A person with no running usage is gone; a person with a running usage is still in the workshop. This is not a count of every exit today and not a raw count of usages with `exitTime` set. | Decided from issue #18: "wie viele davon schon wieder gegangen sind" / "die gerade nicht mehr eingecheckt sind". WU-1 allows at most one running usage per customer, so one running-usage check is sufficient. |
| The overview tile title is definitively "Besucher heute". Its detail text is "N bereits ausgecheckt" in German. The English translation may say "N already checked out". | Decided by issue #18; this supersedes the old prototype label "Check-ins heute". |
| The metric refreshes with the dashboard's existing minute polling and manual refresh. It uses the existing `StatTileComponent` presentation and conventions. | Decided from the prior implementation contract and `schaffbar-portal/src/app/dashboard/README.md`; no real-time push or separate refresh behavior is requested. |
| The existing dedicated read-only endpoint remains `GET /api/v1/dashboard/check-ins-today`. The compatibility field names remain `totalCheckIns` and `checkedOutCheckIns`, but their values use the distinct-person semantics above: both counts are non-negative integers. | Decided as the minimal compatible amendment of the answered prior API contract. The issue does not request an endpoint or JSON rename. |
| Devices, device endpoints, and device messages do not change. | Decided: this is a staff overview metric and does not change WU-8 check-in/check-out behavior. |
| The maintainer/owner is responsible for the required `Main` artboard sync and publication. The in-repository prototype change may be prepared for the maintainer, but the maintainer/owner runs the two-sided `prototype-sync` workflow and publishes the repository/artifact change through that workflow. | Decided from the maintainer answer (Olaf Lenz, 2026-12-20): option A. |

### Scope

- **Backend:** replace the usage-count implementation in `WorkshopUsageRepository`, `WorkshopUsageService`,
  `DashboardReadFacade`, `DashboardViews`, `DashboardController`, and `DashboardApiModel` with distinct-person counts:
  distinct `customerId` values with at least one entry today, and distinct values among those without a running usage.
  Preserve `GET /api/v1/dashboard/check-ins-today`, `totalCheckIns`, and `checkedOutCheckIns` as compatibility names
  and correct their values to the amended semantics. Update the existing Bruno request and backend tests. No new
  business rule, command, event, device API, or database migration is identified.
- **Portal:** replace the old "Check-ins heute" label and usage-oriented feature/README wording with "Besucher heute"
  and "N bereits ausgecheckt"; keep the existing API resource and field names as compatibility fields. Relevant files are
  `schaffbar-portal/src/app/shared/api/dashboard/dashboard.api-model.ts`,
  `dashboard.api-service.ts`, `schaffbar-portal/src/app/dashboard/dashboard.model.ts`,
  `dashboard.mapper.ts`, `dashboard.store.ts`, and `dashboard/pages/dashboard/dashboard.component.html`.
  Update matching German and English strings in `public/i18n/de.json` and `en.json`, and update
  `schaffbar-portal/src/app/dashboard/README.md` to record the distinct-person decision.
- **Tests and manual API request:** backend coverage belongs with
  `domain/workshop_usage/WorkshopUsageServiceTest.java`,
  `domain/workshop_usage/WorkshopUsageRepositoryIntegrationTest.java`,
  `read_facade/DashboardReadFacadeTest.java`, and `web/dashboard/DashboardControllerTest.java`. Tests must prove
  distinct counting for repeat visits, that a running usage remains not checked out, and the Berlin-day boundary.
  Portal coverage belongs with `dashboard.store.spec.ts`, `dashboard.mapper.spec.ts`,
  `dashboard.model.spec.ts`, and `dashboard/pages/dashboard/dashboard.component.spec.ts`. The existing
  `schaffbar-backend/core-pos/api/dashboard/Check-ins today.bru` request stays in place.
- **Prototype:** update the `Main` artboard in `docs/prototype/Main.dc.html` for the `load = loaded` state so the
  agreed tile title is "Besucher heute" (with "N bereits ausgecheckt" in its detail). Follow
  `prototype-sync` for the two-sided workflow: check repository and artifact checksums first, pull any artifact-only
  change before editing, and publish the repository change only when the artifact owner and Claude Code artifact tools
  are available. The maintainer/owner has chosen to perform this workflow in Claude Code and publish the repository
  change; the implementation roles do not need to and must not bypass the artifact-owner workflow. If the repository
  and artifact changed the same artboard differently, stop for a maintainer decision rather than merging it. The
  implementation also keeps `docs/prototype/canvas.json` and `sync.sha256` consistent if the sync workflow requires a
  changed or published file.
- **Out of scope:** changes to the check-in/check-out flow, current-user or tool-status figures, online status,
  real-time push updates, new business rules, devices, unrelated dashboard design changes, or any prototype changes
  beyond the agreed `Main` title and existing detail. The implementation must not rely on the old usage-count meaning
  or old label.

### Open questions

- [x] Who has access to sync and publish the required `Main` artboard update? Options: (A) the maintainer/owner runs
  the `prototype-sync` workflow in Claude Code with the Claude artifact tools and publishes the repository change;
  (B) repository changes are prepared here but publication is left to another holder of artifact-owner access.
  Recommendation: A, because `prototype-sync` requires the artifact owner and Claude Code tools, and this client cannot
  verify or publish the artifact change here.
  Answer (Olaf Lenz in the chat, 2026-12-20): A. The maintainer/owner is responsible for running the sync and publishing
  the `Main` artboard update.

### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->
- **Prior release history:** Released on 2026-12-10 (Olaf Lenz in the chat, entered by the main session). That release
  applied to the old usage-count and "Check-ins heute" contract. It does not release this amended follow-up contract.
- **Released on 2026-12-20** (Olaf Lenz in the chat, entered by the main session).

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

- **Prior implementation report (2026-12-10; preserved):**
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

- **Amended follow-up report (2026-12-20):**
- **Changed:** Changed `WorkshopUsageRepository` to count distinct `customerId` values with entries in the requested
  interval and, for the checked-out subset, distinct values among that total that have no running `WorkshopUsage`.
  `WorkshopUsageService` now forwards both distinct-count queries. `DashboardReadFacade.getCheckInsToday()` keeps
  `Europe/Berlin` `[start of today, start of tomorrow)` boundary calculation and supplies the two compatibility fields.
  `DashboardApiModel.CheckInsTodayApiDto` constrains both values with `@PositiveOrZero`. Updated
  `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/domain/workshop_usage/README.md` and the existing
  `schaffbar-backend/core-pos/api/dashboard/Check-ins today.bru` with the amended meaning. No aggregate rule,
  exception, event, device endpoint, or migration was added.
- **Contract:** As specified; no deviation. `GET /api/v1/dashboard/check-ins-today` remains
  `200 application/json` with non-null integer compatibility fields `totalCheckIns` and `checkedOutCheckIns`.
  `totalCheckIns` is the count of distinct customers with at least one `WorkshopUsage.entryTime` in the
  half-open Europe/Berlin workshop day; repeat visits count once. `checkedOutCheckIns` is the count of distinct
  customers in that total who have no `exitTime == null` usage. A repeat visitor with a running usage remains not
  checked out. No endpoint or field rename was made and no device contract changed.
- **Tests:** Extended `WorkshopUsageServiceTest` with distinct total and checked-out forwarding cases and
  `WorkshopUsageRepositoryIntegrationTest` with repeat-visit semantics, running-usages, and the fixed Berlin-day lower
  and exclusive-upper boundaries. Existing `DashboardReadFacadeTest` verifies the workshop-local interval and both
  returned counts; existing `DashboardControllerTest` verifies the HTTP 200 JSON fields. Available Surefire evidence
  in `schaffbar-backend/core-pos/target/surefire-reports/` records `mvn -q test` as 745 tests across 91 suites,
  0 failures, 0 errors, 0 skipped. This handoff did not rerun tests; the 745-test result was reported by the backend
  role and matched the available report files.
- **For the deploy:** Restart/deploy the backend and portal together. No database migration.
- **Not done / not checked:** No live backend data was checked. No portal implementation or browser behavior is
  included in this backend handoff.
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

### Amended follow-up portal report (2026-12-20)
- **Changed:** Updated the dashboard overview tile wording to the amended contract. The tile now uses
  "Besucher heute" in German and "Visitors today" in English. Its detail now uses
  "{{count}} bereits ausgecheckt" in German and "{{count}} already checked out" in English. The API resource,
  compatibility fields `totalCheckIns` / `checkedOutCheckIns`, feature mapping and store implementation were retained
  as the prior report described; no endpoint or JSON field names changed.
- **Decisions:** Updated `schaffbar-portal/src/app/dashboard/README.md` (2026-12-20) to state that "Besucher heute"
  counts distinct people, a repeat visitor counts once, and the detail is the number of those people with no running
  usage. The in-repository prototype was not changed and is left to the maintainer/owner according to the prototype
  ownership decision in this spec.
- **Tests:** Existing coverage in `dashboard.mapper.spec.ts`, `dashboard.store.spec.ts`, and
  `dashboard/pages/dashboard/dashboard.component.spec.ts` still covers mapping, the two non-negative integer counts,
  loading/reloading/polling, and tile rendering. No new failing behaviour was found in these specs.
  `cd schaffbar-portal && npm run check` passed: lint, Prettier, spec types, 701 tests in 120 test files, and build.
- **For the browser check:** On `/` desktop and phone, check the overview after
  `GET /api/v1/dashboard/check-ins-today` returns
  `{"totalCheckIns":12,"checkedOutCheckIns":7}`: the third tile shows "Besucher heute" / "Visitors today" with
  `12` and "7 bereits ausgecheckt" / "7 already checked out". Check manual reload and scheduled polling with
  `{"totalCheckIns":20,"checkedOutCheckIns":13}` and
  `{"totalCheckIns":30,"checkedOutCheckIns":25}`; each request must update the same tile without changing the other
  dashboard resources. Check `500` and schema-invalid negative/fractional counts: no metric tile and the existing
  load-error state. German and English translations must both show the amended title and detail.
- **Deviations, not done, open questions:** No implementation deviation or open question. The `Main` artboard in
  `docs/prototype/Main.dc.html` was not edited, per the recorded maintainer/owner workflow. Browser verification is for
  the next role; this portal report does not claim that the amended title/detail were observed in a browser.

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

### Browser check by the verify role — 2026-12-20

- **Setup:** The portal dev server was started on `http://localhost:4200`; the backend was already answering its
  read-only dashboard endpoint and was not started, restarted, or migrated. Before navigating, all prior browser
  routes were cleared and a route was installed that aborted every non-`GET` request to the backend. The metric
  endpoint was simulated with the responses below; supporting dashboard/customer/tool/reader list GETs returned
  empty arrays. No write request was sent and no database write occurred.
- **Looked at:** The overview on desktop at 1440×1000. With
  `{"totalCheckIns":12,"checkedOutCheckIns":7}`, the tile showed “Besucher heute”, `12`, and “7 bereits
  ausgecheckt”. Manual “Neu laden” applied `{"totalCheckIns":20,"checkedOutCheckIns":13}` to the same tile.
  Scheduled polling applied `{"totalCheckIns":30,"checkedOutCheckIns":25}` without changing the other mocked
  dashboard resources. The English locale was also selected in the running portal; the tile showed “Visitors
  today”, `12`, and “7 already checked out”. Screenshot: `/tmp/check-ins-today-desktop.png` (outside the repo).
- **Error states:** A simulated metric `500`, a negative count
  `{"totalCheckIns":-1,"checkedOutCheckIns":1}`, and a fractional count
  `{"totalCheckIns":1,"checkedOutCheckIns":1.5}` each removed the metric tile and showed the existing load-error
  state. The console showed the expected simulated HTTP 500 and Zod validation messages (at `totalCheckIns` and
  `checkedOutCheckIns`); no Angular error was observed.
- **Layout / findings:** No horizontal overflow and no desktop finding. No must or should findings.
- **Not checked:** Phone layout (deferred by the portal-design skill), live backend data, and the maintainer-owned
  `Main` prototype artboard/artifact. No other states or behaviors beyond those listed above.
- **State:** Browser check complete; no must findings. Header state set to `checked`.
- **Duration / token usage:** Not available from the tool telemetry.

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

- **Final pipeline review (2026-12-20):** Reviewed the complete follow-up working-tree diff and status against follow-up base commit `27dfcb98bd734e751040f04391d94a7111f3ce8d`; all 13 modified files were considered, and `git status --porcelain=v1 --untracked-files=all` showed no untracked files. I reviewed the contract and scope, backend and portal AGENTS/rules and relevant skills, implementation and tests, translations, README decisions, and Bruno request. Findings: **0 must**, **0 should**, **0 open**. No open finding in this follow-up diff. Open questions: none. Items not reviewed: the maintainer-owned `Main` prototype artboard/artifact sync and live backend data. Browser verification for desktop success/error/polling/manual-refresh states was already recorded in section 4 and showed no desktop finding. No test command was rerun because no finding depended on a build result. Duration and token usage: not available from the tool telemetry.

### Review of PR #45 by the main session (2026-12-23) – findings and the maintainer's decisions

PR #45 (branch `checkins-today`) was reviewed in the chat against `main` at `bd2efd4` (issue #8 merged). The change now
lives on branch `18-visitors-today`, base commit `bd2efd477597ddfafef4d54b258f4518ea555038`.

- **must** — the branch did not contain #8: after a merge, `WorkshopUsageRepositoryIntegrationTest` did not compile
  (`WorkshopUsage.of(StartWorkshopUsageCommand)`, `stop(WorkshopUsageSource)`).
  Decision pkrantz (in the chat, 2026-12-23): squash #45 onto `main` on a new branch `18-visitors-today`, new PR
  replacing #45.
  State: fixed (main session on the maintainer's word, 2026-12-23 – commit `6f55c53`).
- **must** — `schaffbar-portal/package.json` (`allowScripts`) and `package-lock.json` (Angular CLI/build 22.2.2 →
  22.3.1) changed without relation to the task.
  Decision pkrantz (in the chat, 2026-12-23): left as on `main`.
  State: fixed (commit `6f55c53`).
- **must** — artboard `Main` still showed "Check-ins heute".
  State: fixed (main session on the maintainer's word, prototype-sync publish, artifact version `1798039933-f65a`,
  2026-12-23).
- **should** — the names say check-ins, the values are people; "compatibility fields" for an endpoint never on `main`.
  Decision pkrantz (in the chat, 2026-12-23): **this replaces the contract rows on the endpoint and its fields** –
  `GET /api/v1/dashboard/visitors-today` with `{ visitors, checkedOut }` (non-negative integers, same meaning as in the
  contract); backend `VisitorsTodayView` / `VisitorsTodayApiDto`, Bruno "Visitors today"; portal schema, resource,
  model `VisitorsToday { visitors, checkedOut }`, store, mapper, i18n key `dashboard.stats.visitorsToday` (text
  unchanged).
  State: fixed (commit `7911332`).
- **should** — two JPQL count queries in `WorkshopUsageRepository` and two count methods in `WorkshopUsageService`,
  made for the dashboard only.
  Decision pkrantz (in the chat, 2026-12-23): one derived query
  `findByEntryTimeGreaterThanEqualAndEntryTimeLessThan`, one general service query
  `getWorkshopUsagesStartedBetween(LocalDate from, LocalDate until)` (days of the workshop, half-open);
  `DashboardReadFacade.getVisitorsToday` counts. New rule in skill `backend-aggregate`: an aggregate does not know who
  reads it. Section "Dashboard count" removed from the `workshop_usage` README.
  State: fixed (commit `7911332`).
- **should** — `dashboard/README.md` "Two key figures" contradicted the new tile.
  State: fixed (commit `7911332`).

### Full review of branch `18-visitors-today` (review role, 2026-12-23)

Reviewed against base commit `bd2efd477597ddfafef4d54b258f4518ea555038` (`main`): commits `6f55c53`, `7911332`,
`35a5ee9` and the working tree (`git status`: only this spec modified, no untracked files) – all 30 changed files
read completely. The contract is section 1 with the rows on the endpoint, its fields and the service query replaced
by the maintainer's decisions above. Rules read: `AGENTS.md`, `schaffbar-backend/AGENTS.md`,
`schaffbar-portal/AGENTS.md`, skills `backend-aggregate`, `backend-use-case`, `backend-rest-api`, `backend-testing`,
`portal-api`, `portal-feature`, `portal-component`, `portal-testing`, the `workshop_usage` README,
`dashboard/README.md`, `ddd-overview.md`. Run because the reports carry no result for the current code (finding 4):
`mvn -q test` passed – 766 tests in 93 suites, 0 failures, 0 errors, 0 skipped; `npm run check` passed – lint,
Prettier, spec types, 773 tests in 126 files, build.

Holds as decided: `GET /api/v1/dashboard/visitors-today` with `{ visitors, checkedOut }` (`@PositiveOrZero` in
`VisitorsTodayView` and `VisitorsTodayApiDto`, `int().nonnegative()` in the zod schema); one derived query
`findByEntryTimeGreaterThanEqualAndEntryTimeLessThan`, one service query `getWorkshopUsagesStartedBetween(LocalDate,
LocalDate)` in `WorkshopTime.ZONE`, counting in `DashboardReadFacade.getVisitorsToday` (distinct `CustomerId`s, a
repeat visitor with a running usage not checked out); Bruno "Visitors today"; `ddd-overview.md`; the new rule with
its "Why" and the checklist line in `backend-aggregate`; portal resource in `_resources` (minute polling and reload),
`VisitorsToday` model and mapper, tile "Besucher heute" / "N bereits ausgecheckt" and "Visitors today" /
"N already checked out" under `dashboard.stats.visitorsToday` / `checkedOut`; `dashboard/README.md`; artboard `Main`
with "Besucher heute" and `sync.sha256` equal to the file. No old name (`check-ins-today`, `totalCheckIns`,
`CheckInsToday`) is left in code, Bruno, docs or prototype; no device code changed.

1. **should** — `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/web/dashboard/DashboardControllerTest.java:120-133`,
   skill `backend-rest-api` ("Tests": a constraint of an `…ApiDto` is proven in the controller test of its endpoint,
   cf. `getOpenWorkshopSession_usageClosedInItsFirstSecond_isSent`): the only success test sends 12 / 7 and would
   pass with `@Positive` too, yet 0 is the normal value every morning (nobody gone yet) and a wrong constraint would
   answer `500`. Add a controller test that sends `visitors` and `checkedOut` 0 and expects `200`.
   State: fixed (main session on the maintainer's word, 2026-12-23 – `getVisitorsToday_nobodyYet_sendsZero`; fails
   with `@Positive` on `visitors`, checked once).
2. **should** — `schaffbar-portal/src/app/dashboard/dashboard.mapper.spec.ts:80-87`, skill `portal-feature`
   ("Mapper … spec per function"): `describe('toVisitorsToday')` is nested inside `describe('toRfidReader')`. Move
   it one level up, next to the other functions' `describe` blocks.
   State: fixed (main session on the maintainer's word, 2026-12-23).
3. **should** — `docs/specs/check-ins-today.md` sections 2–4 and the header, role `review` ("The reports"): no report
   covers `7911332` / `35a5ee9`; sections 2–3 describe what no longer exists (`CheckInsTodayView`, `totalCheckIns`,
   the two count queries, the service test "distinct total and checked-out forwarding", the repository test
   "repeat-visit semantics" and `boundaryDay` 2020-01-15), the browser check in section 4 simulated
   `GET /dashboard/check-ins-today`, not `/dashboard/visitors-today`, and the header still names the follow-up base
   `27dfcb9`. Add a short entry for the rename and the general query (what changed, the test results above) and
   either a browser check against `/dashboard/visitors-today` or the statement that the visible tile is unchanged
   and the path is proven by `DashboardControllerTest` and `dashboard.store.spec.ts`; update the base commit.
   Decision pkrantz (in the chat, 2026-12-23): no new browser check – only this note.
   State: fixed – note by the main session (2026-12-23): sections 2–4 describe PR #45 before the rename and stay as
   written. What changed after them is listed in the block "Review of PR #45 by the main session" above (commits
   `6f55c53`, `7911332`, `35a5ee9`); the test results of the current code are those of the full review above. The
   visible tile is unchanged ("Besucher heute", "N bereits ausgecheckt"); the new path `/dashboard/visitors-today` and
   its fields are proven by `DashboardControllerTest` and `dashboard.store.spec.ts`. The base commit of the branch is
   `bd2efd477597ddfafef4d54b258f4518ea555038` (header).

Findings: **0 must**, **3 should**, 3 open. Not reviewed: the Claude artifact of the prototype (only the repository
side and its checksum), the browser, live backend data; the earlier entries of this section were not re-checked
beyond what the current diff shows.
