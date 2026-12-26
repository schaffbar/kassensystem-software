# Staff see the current state of a WLAN relay on its detail page and can test its connection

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

- **Source:** issue #50 "Verbindung des WLAN-Relais testen und Zustand anzeigen" (second sub-issue of #28 "WLAN-Relais
  als eigenes Feature (WifiRelay)", phase 1, step 2 of "Vorgehen"; #49 is merged, commit `f65468d`, its finished spec
  `docs/specs/wifi-relays.md`); artboard `WifiRelayDetail` – Tweaks `assigned` = `false`; `relay` = `on` / `off` /
  `unreachable`; `test` = `testing` / `online` / `offline` (the six screenshots of the issue downloaded and looked at)
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

The detail page of a WLAN relay shows today only what is stored about it. Staff are to see what the relay itself
says: its current state (on / off / does not answer), asked live when the page opens, and a button "Verbindung testen"
that asks the relay without switching it and answers "Online · antwortet in … ms" or "Antwortet nicht" with what to
check. For this the backend talks to a relay itself for the first time – the ground for #51 (switch off before
deleting) and #7.

### Today

**Backend** (`schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`)

- Aggregate `domain/wifi_relay/` from #49: `WifiRelay` (type, IP address, socket name), `WifiRelayType`
  (`SHELLY_1`, `SHELLY_2` → `/relay/0?` `turn=on|off`; `SHELLY_1_GEN3` → `/rpc/Switch.Set?` `id=0&on=true|false` –
  protocol, path, on and off only; no state path), `WifiRelayViews.WifiRelayView`, `WifiRelayService`; rules WR-1 …
  WR-4 in `domain/wifi_relay/README.md` – WR-4 says "nothing in the backend reads them yet". Next free rule id: **WR-5**.
- `domain/wifi_relay/web/WifiRelayController` (`/api/v1/wifi-relays`: list, by id, create, update),
  `read_facade/WifiRelayReadFacade` (forwards `getWifiRelays`, `getWifiRelay`).
- **No HTTP client anywhere in the backend** (no `RestClient`, `WebClient`, `HttpClient` in `src/` or `pom.xml`) – the
  backend has never called a device; the switch box switches the relay itself with the URLs of `/device/init`
  (tool's `WlanRelaisType`, T-6, T-23).
- A class that calls a relay fits no building block today: `DomainArchitectureTest.aggregatePackagesContainOnlyBuildingBlocks`
  allows only the aggregate, embeddables, enums and `*Commands`, `*Service`, `*Repository`, `*Views`, `*EventFactory`,
  `*PayloadMapper` in `domain/<aggregate>/`; `ReadFacadeArchitectureTest.readFacadePackageContainsReadFacadesAndViews`
  only `*ReadFacade` / `*Views` in `read_facade/`; skill `backend-aggregate` ("Folder": "Something that does not fit
  … is either part of one of them, a use case, or in `shared/`"); `shared/` knows no feature
  (`DependencyArchitectureTest.sharedDoesNotDependOnFeatures`); skill `backend-use-case`: a read facade depends on
  services only. A service command without a database change breaks `serviceCommandsSaveTheirEvents`.
- Properties: one `@ConfigurationProperties` record so far, `job/RfidTagAssignmentProperties`
  (`application.rfid-tag-assignment.waiting-timeout: ${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:3m}`); skill
  `backend-use-case` describes properties only for jobs ("In `job/`, next to the job that reads it").
- ADR 0003 knows three kinds of errors (`404`, `409`, `400`, plus `500` for a bug); ADR 0006 is the precedent for a new
  kind of building block ("the first change … that neither a human nor a device triggers. Until then there was neither
  `@Scheduled` nor a place for it").
- Bruno: `api/wifi relay/` (list, by id, create, update); `api/shelly/` (requests straight to a mock: Switch
  status / on / off / toggle, device info, Gen1 on / off – no Gen1 status request).

**Shelly mock** (`infrastructure/shelly-mock/`, profile `dev`): three containers `shelly-1` … `shelly-3` at
`172.28.10.10` / `.11` / `.12` (port 80; from Windows `localhost:8090` … `8092`), each answers both APIs – Gen1
`GET /relay/0` → `{"ison": …}` and RPC `GET /rpc/Switch.GetStatus?id=0` → `{"id": 0, "output": …}` – so every
`WifiRelayType` can be tried against any mock. Not reachable: `docker compose stop shelly-3`. Its README still speaks
of "the relay IP of a tool" and `WlanRelaisType`.

**Portal** (`schaffbar-portal/src/app/`)

- `wifi-relays/pages/wifi-relay-detail/`: header (icon, IP address as mono title, type badge, socket name,
  „Bearbeiten“, reload icon button), one column `.detail-layout` (`max-width: 800px`) with the card „Einstellungen“
  (`components/wifi-relay-settings/`); not-found card. `WifiRelayDetailStore`: `_wifiRelayResource`, `wifiRelay`,
  `isLoading`, `isNotFound`, `hasLoadError`, `reloadWifiRelay()`, `updateWifiRelay` (mutation, reloads the relay).
- `components/wifi-relay-commands/` – „Ein:“ / „Aus:“, used by the settings card and both dialogs;
  `wifi-relay.model.ts` `wifiRelayCommands(type, ipAddress)` with `COMMAND_TEMPLATES` (WR-4).
- `shared/api/wifi-relays/` – `wifiRelaysResource`, `wifiRelayResource(id)`, `createWifiRelay`, `updateWifiRelay`.
- `wifi-relays/README.md` (2026-12-25, issue #49): "Aktueller Zustand" and "Verbindung testen" come with #50;
  "Commands only „Ein“ and „Aus“ … #50 decides how the state is read"; everything that names a tool or the assignment
  is left out until #28 step 4 (column and card „Werkzeug“, badge „Nicht zugeordnet“, hints to the tab "Hardware").
- Translations under `wifiRelays.pages.wifiRelayDetails.*`, `wifiRelays.shared.commands.*` in `public/i18n/de.json`,
  `en.json`.

**Prototype** (`docs/prototype/WifiRelayDetail.dc.html`, synced 25.12.2026) and the six screenshots of the issue: the
target design of #28 – two columns (cards „Aktueller Zustand“, „Einstellungen“, „Gefahrenzone“ | card „Werkzeug“).
Card „Aktueller Zustand“: subtitle „Live abgefragt beim Öffnen, 15:40“, „Neu abfragen“ (while querying „Wird abgefragt
…“), „Relais ausschalten …“ (only `on`), tile „WLAN-Relais“ (`Eingeschaltet` in `--info` / `Ausgeschaltet` in
`--text-2` / `Antwortet nicht` in `--danger`; sub line „Relais 0 · Strom an|aus“ for Gen1, „Schalter 0 · …“ for Gen3,
„Zustand unbekannt“), tile „Werkzeug“ („Keins zugeordnet / Niemand wird abgerechnet“), then a comparison line
(`off`: „Das Relais ist aus – passt, solange es keinem Werkzeug zugeordnet ist.“; `on`: warning „Relais ist
eingeschaltet, aber keinem Werkzeug zugeordnet“), or with `unreachable` the hint „Ob das Relais ein- oder
ausgeschaltet ist, lässt sich gerade nicht sagen. Mit „Verbindung testen“ nach der Ursache suchen.“ The test: header
button „Verbindung testen“ / „Wird getestet …“; full-width banners above the columns – `testing` (info) „Verbindung
wird getestet … Das Relais wird nur angefragt, nicht geschaltet.“, `online` (accent-soft) „Online · antwortet in 38 ms
· getestet um 15:42“, `offline` (danger-soft, `role="alert"`) „Antwortet nicht · getestet um 15:42“, the effect line
„Das Relais ist keinem Werkzeug zugeordnet – es fällt nichts aus.“, three steps and „Erneut testen“. An offline result
turns the tile to „Antwortet nicht“; an online result leaves the tile as it was. The commands show a third line
„Zustand:“ (`http://<IP>/relay/0` / `http://<IP>/rpc/Switch.GetStatus?id=0`); the dialog `WifiRelayEditDialog` shows
only „Ein“ / „Aus“. The canvas note of the row calls the test "fragt nur an, schaltet nicht (T-19)" – an id of the
prototype only, not in any README.

**Data** (read-only, 25.12.2026): `GET /api/v1/wifi-relays` → three relays `192.168.10.41`, `.42`, `.43`, all
`SHELLY_1_GEN3` (not the types and socket names of `data/seed.mjs` – created by hand); none points at a mock, so in
development all three will answer "Antwortet nicht". `GET …/{id}/state` → `404` (no such endpoint yet). The mocks
answer (`GET localhost:8090/rpc/Switch.GetStatus?id=0`, `localhost:8091/relay/0`, `172.28.10.12/relay/0` – only reads,
nothing switched). Example data `data/seed.mjs` / `users.sql`: `192.168.10.41` `SHELLY_1_GEN3`, `.42` `SHELLY_1`,
`.43` `SHELLY_2` – no mock address. Nothing is stored by this task, so no existing data can break a rule.

### Contract

| Decision | Settled |
| --- | --- |
| **Two endpoints, both only read** – `GET /api/v1/wifi-relays/{wifiRelayId}/state` (the current state) and `GET /api/v1/wifi-relays/{wifiRelayId}/connection-test` (the test with response time), in `WifiRelayController`, both queries of `WifiRelayReadFacade` (`@Query`); no use case, no event, nothing stored | decided – issue #50 "Backend" ("Endpunkte für den aktuellen Zustand und den Verbindungstest (mit Antwortzeit); beide lesen nur, ohne Event"); `GET /{id}/<part>` from skill `backend-rest-api` ("Queries"); ADR 0002 applies to database changes only |
| **Responses** – `WifiRelayStateApiDto(@NotNull WifiRelayState state, @NotNull Instant queriedAt)`; `WifiRelayConnectionTestApiDto(@NotNull WifiRelayState state, @PositiveOrZero Long responseTimeInMillis, @NotNull Instant testedAt)` – `responseTimeInMillis` is `null` exactly when `state` is `UNREACHABLE`; enum `WifiRelayState` `ON`, `OFF`, `UNREACHABLE` in `domain/wifi_relay/` next to `WifiRelayType` (public enum of the aggregate) | decided – skill `backend-rest-api` (enums as enum, `Instant` as ISO string, `@PositiveOrZero` for a number that can be `0` – a mock answers in under 1 ms, nullability by annotation); the times come from the backend, it knows when it asked; the test carries the state, so the tile can take it (question 3 (a)); the enum in the aggregate because the API model and the read facade's view use it and the domain must not depend on `rest.client` (skill `backend-aggregate`, "Folder": enums of the aggregate are public) |
| **Status codes** – `200` for every answer of a relay, also `UNREACHABLE`; `404` `RESOURCE_NOT_FOUND` / `resource: WIFI_RELAY` for an unknown id, before any relay is asked; `400` for an id that is not a UUID | decided – ADR 0003 (three kinds of errors – a relay that does not answer is none of them: it is what the page shows), skill `backend-rest-api` ("never a `ResponseEntity` with an error status built by hand", `404` from the read facade's `Optional` in the controller) |
| **How the state is read** – `SHELLY_1`: `GET http://<ip>/relay/0`, boolean field `ison` of the JSON answer; `SHELLY_1_GEN3`: `GET http://<ip>/rpc/Switch.GetStatus?id=0`, boolean field `output`; `true` → `ON`, `false` → `OFF`. How the state is asked lives per type in `WifiRelayClient` (question 12): one private method per type, the public `getState(wifiRelay)` chooses with a `switch` on `wifiRelay.type()`; `WifiRelayType` has no state path and no field. **WR-4** stays „The protocol, the path and the on/off commands of a WLAN relay follow from its `WifiRelayType` – not stored per relay, not user-settable“ (the on/off commands stay in the enum until #51); the README names the two state queries in WR-5's "Enforced in" (`WifiRelayClient`). `WlanRelaisType` of the tool is not changed | decided – issue #50 "Backend" (both APIs and fields named); #49 question 2 (a), pkrantz 25.12.2026 ("the line „Zustand“ comes with #50, whose backend asks the relay for its state over exactly that URL"); question 12, pkrantz 26.12.2026 (replaces the state path and field in `WifiRelayType` of 25.12.2026) |
| **Two types only** – `WifiRelayType` has `SHELLY_1` and `SHELLY_1_GEN3`; `SHELLY_2` is removed (backend enum, README enum table, tests, Bruno, the portal's enum, its type options, translations and specs); a request with `SHELLY_2` answers `400` like any unknown value; **existing data:** no Flyway migration – the database has no relay of type `SHELLY_2` (pkrantz) – a row with it would no longer be readable; the README gets a "Why" below WR-1: „Shelly 2 removed – the workshop uses only Shelly 1 and Shelly 1 Gen3; no relay of that type exists, so no migration (decided 2026-12-26, issue #50)“; the tool's `WlanRelaisType` keeps `SHELLY_2` and everything of the tool stays (#28 step 5) | decided – question 11, pkrantz 26.12.2026 |
| **WR-5** – „Reading the state and testing the connection only ask a WLAN relay – they never switch it and change nothing in the backend“ – **condition:** only a `GET` without body on the state URL of its type (row "How the state is read"), never an on/off path; no event, no row; **checked:** on every state query and test; **existing data:** none; **where it lives:** `rest.client.WifiRelayClient` – its private method per type (question 12); **exception, code, error text:** none – nothing is rejected; **devices:** none | decided – issue #50 ("das Relais anfragen, ohne zu schalten", "beide lesen nur, ohne Event"); the canvas note "fragt nur an, schaltet nicht"; the next free id of the README |
| **WR-6** – „A WLAN relay that does not connect within the connect timeout or does not answer within the read timeout does not answer“ – **condition:** the connection must be made within `application.rest.client.wifi-relay.connect-timeout` (`WIFI_RELAY_CONNECT_TIMEOUT`), the complete answer must arrive within `application.rest.client.wifi-relay.read-timeout` (`WIFI_RELAY_READ_TIMEOUT`); no connection (refused, no route to the address) counts the same; an answer that is not a state (an HTTP error status such as `401` or `404`, a body that is not JSON or lacks the boolean field of the type) counts the same, and the backend logs the reason; **result:** `UNREACHABLE`, no response time; **checked:** on every state query and test; **where it lives:** `rest.client.WifiRelayClient` (question 1), the timeouts from `rest/client/WifiRelayProperties` (question 9); **exception, code, error text:** none; **the rule and every document name no number of seconds** – the default values stand only in `application.yaml` (question 9); **"Why"** below the rule: „The connect timeout and the read timeout are properties of their own, so the workshop can change them on the server without a build – a Shelly in the workshop WLAN answers in milliseconds, and the detail page must not hang (decided 2026-12-24, issue #50; two timeouts of their own instead of one limit, decided 2026-12-26); an answer that is not a state counts as no answer – for staff both mean the relay cannot be switched from here (decided 2026-12-25, issue #50)“ | decided – issue #50 "Offene Fragen" (pkrantz, 24.12.2026), "Fertig, wenn" ("ein nicht erreichbares Relais hält die Detailseite nicht auf"); question 2 (a), pkrantz 25.12.2026; question 9, pkrantz 26.12.2026 (replaces the single limit of questions 5 (b) and 7 (b)); a value decided for the backend goes as "Why" below its rule (`AGENTS.md`, "Decisions") |
| **Response time** – measured by the backend from sending the request until the answer is complete, in whole milliseconds; only in the test's answer | decided – issue #50 ("„Online · antwortet in … ms“") |
| **Where the call to the relay lives** – a new building block: package `de.schaffbar.core_pos.rest.client`, class `WifiRelayClient` (`@Component`), built on Spring's `RestClient`; one public method `getState(wifiRelay)` with a `switch` on `wifiRelay.type()` to one private method per type (`SHELLY_1`: Gen1 API, `SHELLY_1_GEN3`: RPC API) – each knows its path and its field; what all types share stays in one place: the `RestClient` with the connect and read timeout (WR-6), the response time, every failure turned into `UNREACHABLE`; it returns the state (and the time); used by read facades (here `WifiRelayReadFacade`) and later by use cases (#51) – never by services, the domain outside `web/`, controllers or jobs; ArchUnit rules, skills and ADR 0011 as in Scope | decided – question 1 (a) with the package `rest.client` and `RestClient`, pkrantz 25.12.2026; follow-ups: questions 7, 8 and 9; the method per type: question 12, pkrantz 26.12.2026 |
| **A relay that does not answer is a result** – ADR 0011 says it next to the building block: calls to devices go through a client in `rest.client`; a device that does not answer is an answer of the query (`200`), not a fourth kind of error of ADR 0003 | decided – question 1 (a), pkrantz 25.12.2026 (the ADR named in the recommendation) |
| **How the timeouts are set on the `RestClient`** – two properties: `application.rest.client.wifi-relay.connect-timeout: ${WIFI_RELAY_CONNECT_TIMEOUT:…}` and `application.rest.client.wifi-relay.read-timeout: ${WIFI_RELAY_READ_TIMEOUT:…}` (the defaults the maintainer gave stand in `application.yaml` only); record `rest/client/WifiRelayProperties` (`@Validated`, `@ConfigurationProperties("application.rest.client.wifi-relay")`, `@NotNull Duration connectTimeout`, `@NotNull Duration readTimeout`); the client sets the connect timeout and the read timeout as they are – nothing is halved; `application.wifi-relay.timeout` and `WIFI_RELAY_TIMEOUT` are removed (never deployed) | decided – question 9, pkrantz 26.12.2026 (replaces question 7 (b) and the property of question 5 (b)) |
| **How the `RestClient` is built** – `spring-boot-starter-restclient` added to `pom.xml`; `WifiRelayClient` gets the auto-configured `RestClient.Builder` injected and sets its own connect and read timeouts (from `WifiRelayProperties`, question 9) on it; the global `spring.http.clients.*` properties are not set, so no other client takes over the relay's timeouts | decided – question 8 (b), with the relay's own timeouts, pkrantz 25.12.2026 |
| **Devices** – none: `/device/init` still sends the tool's `WlanRelaisType` URLs, the switch box is unchanged | decided – #28 "Vorgehen", phase 1 (pkrantz, 24.12.2026) |
| **Unchanged** – `Tool` and its relay fields, `WlanRelaisType`, the events, the list page (no state column) | decided – #28 ("Aktueller Zustand … vorerst nur auf der Detailseite"), phase 1 |
| **Portal API** – zod schemas for both answers (`responseTimeInMillis` `.nullable()`), `wifiRelayStateResource(id)` (`httpResource`, `parseWith(…, 'GET /wifi-relays/{wifiRelayId}/state')`); the test as the skill `portal-api` says for displayed data (hint in Scope) | decided – skill `portal-api` ("Queries → `httpResource`"; "If you are unsure → it is displayed data → resource") |
| **Layout of the detail page** – header actions „Bearbeiten“, „Verbindung testen“ (both outlined), then the reload icon button; below the header one column (`.detail-layout`, 800 px): the test banner (when there is one), the card „Aktueller Zustand“, the card „Einstellungen“ | decided – artboard order of the actions and cards; skill `portal-design` ("Detail page": reload after the actions); one column because the card „Werkzeug“ is left out (#49, README "The whole feature"); the banner inside the column so it is as wide as the cards (#49 browser check, the not-found card) |
| **Card „Aktueller Zustand“** – `h2` „Aktueller Zustand“, below it the time line „Live abgefragt um {{time}}“ (`HH:mm`, the time of whatever asked last – opening, „Neu abfragen“, reload, edit, a test), right the button „Neu abfragen“ (outlined; while a query runs disabled with a small spinner and „Wird abgefragt …“); during the first query the tile shows „Wird abgefragt …“ with a small spinner in place of the icon and no sub line, and the time line waits for the answer; during a later query the tile keeps the last state and only the button says „Wird abgefragt …“; one tile: power icon, label „WLAN-Relais“, value and sub line – `ON` „Eingeschaltet“ (`--info`), „Relais 0 · Strom an“ for `SHELLY_1`, „Schalter 0 · Strom an“ for `SHELLY_1_GEN3`; `OFF` „Ausgeschaltet“ (`--text-2`), „… · Strom aus“; `UNREACHABLE` „Antwortet nicht“ (`--danger`), „Zustand unbekannt“; the icon in the colour of the value; below the tile, while it shows `UNREACHABLE`, no offline test result is shown and no test runs: „Ob das Relais ein- oder ausgeschaltet ist, lässt sich gerade nicht sagen. Mit „Verbindung testen“ nach der Ursache suchen.“ | decided – artboard `WifiRelayDetail`, Tweaks `relay` = `on` / `off` / `unreachable`, `assigned` = `false` (texts, colours, `unknownHint`); status as icon + text (skill `portal-design`); the time line and the first query: question 4 (a), pkrantz 25.12.2026 (instead of the artboard's „Live abgefragt beim Öffnen, 15:40“); the hint hidden while a test runs: section 4, finding 2, pkrantz 26.12.2026 („ja, beide Empfehlungen“) |
| **Left out in #50** – the tile „Werkzeug“ and the comparison line below the tiles (the `off` line „Das Relais ist aus – passt, …“ and the `on` warning „Relais ist eingeschaltet, aber keinem Werkzeug zugeordnet …“); „Relais ausschalten …“ and its hint; the card „Werkzeug“, the badge „Nicht zugeordnet“, the danger zone; in the offline banner the effect line „Das Relais ist keinem Werkzeug zugeordnet – es fällt nichts aus.“ | decided – issue #50 "Was noch fehlt" (tile „Werkzeug“ and the comparison: #28 step 6; „Relais ausschalten …“: #51); `wifi-relays/README.md` "The whole feature" (2026-12-25: everything that names a tool or the assignment is left out until #28 step 4) – the effect line names the assignment, and it could be wrong in phase 1: a tool may still switch the same relay over its old fields (`Tool.ipAddress`, WR-3 "Why") |
| **When the state is asked** – when the page opens, together with the relay (the page shows the relay without waiting for the state); again on „Neu abfragen“, on the reload icon button, and after a saved edit; never on a timer | decided – #28 / issue #50 ("beim Laden der Detailseite live beim Relais abgefragt, nicht regelmäßig"); "Fertig, wenn" (does not hold up the page); skill `portal-feature` ("a `reload…()` that reloads every resource of the store"); after an edit the shown state must belong to the address and type shown |
| **Loading and errors of the state** – the page's progress bar and red line stay for the relay only; a failed state request (the backend fails, not the relay) shows, in the card instead of the tile, the red line „Die Daten konnten nicht geladen werden.“ (`shared.errors.loadFailed`) – with `500` or no response also the interceptor's snackbar, with an answer that breaks the schema (zod) no snackbar (`parseWith` logs it, the interceptor sees only HTTP errors); „Neu abfragen“ stays | decided – "Fertig, wenn" (the state does not hold up the page); skill `portal-design` ("Loading and errors": the red line until #3), applied to the card; skill `portal-api` ("Errors from the backend", "Queries"); the zod case corrected after section 4, finding 1, pkrantz 26.12.2026 („ja, beide Empfehlungen“) |
| **Connection test** – the header button „Verbindung testen“ (icon as in the artboard); while it runs: disabled, small spinner, „Wird getestet …“, `aria-busy="true"`, and the banner (`--info-soft`, `role="status"`) with a spinner: „**Verbindung wird getestet …** Das Relais wird nur angefragt, nicht geschaltet.“; `ON` / `OFF` → banner (`--accent-soft`, `role="status"`, check icon) „**Online** · antwortet in {{ms}} ms · getestet um {{time}}“; `UNREACHABLE` → banner (`--danger-soft`, `role="alert"`) with the heading „Antwortet nicht · getestet um {{time}}“, the list „1. Stromversorgung und Status-LED am Relais prüfen“, „2. Am Relais nachsehen, ob es die IP-Adresse `<IP>` hat“ (IP in `mono`), „3. WLAN-Empfang am Einbauort prüfen“, and the button „Erneut testen“ (`nav-button`, refresh icon), which runs the test again; time as `HH:mm`; the banner stays until the next test, a saved edit or leaving the page; no success snackbar (the banner says it); a failed request to the backend: the interceptor's snackbar and no banner | decided – artboard Tweak `test` = `testing` / `online` / `offline` (texts, colours, roles, „Erneut testen“); #28 ("„online“ / „antwortet nicht“ gibt es vorerst nur als Ergebnis dieses Tests"); without the effect line (row "Left out"); no `mutation()` – the test changes nothing (skill `portal-feature`, "Every backend change is a `mutation`") |
| **The test and the tile** – the tile takes the state of every test (`ON`, `OFF` or `UNREACHABLE` from the test's answer), and the time line then names the test's time; a later „Neu abfragen“ (or reload) changes the tile and the time line, but leaves the banner – it carries its own time | decided – question 3 (a), pkrantz 25.12.2026 (instead of the artboard, where only an offline result changes the tile) |
| **Command line „Zustand:“** – the card „Einstellungen“ shows a third line „Zustand:“ with `http://<IP>/relay/0` (`SHELLY_1`) or `http://<IP>/rpc/Switch.GetStatus?id=0` (`SHELLY_1_GEN3`); both dialogs keep „Ein“ / „Aus“ only | decided – #49 question 2 (a), pkrantz 25.12.2026; artboards `WifiRelayDetail` (three lines) and `WifiRelayEditDialog` (two); the URL is the one the backend asks (row "How the state is read") |
| **After a saved edit** – the state is asked again and a shown test result is removed | decided – both belong to the address and type shown; a result of the old address would be wrong data |
| **Example data** – the three example relays get the mock addresses: `172.28.10.10` `SHELLY_1_GEN3` (`shelly-1`, off at start), `172.28.10.11` `SHELLY_1` (`shelly-2`, on at start), `172.28.10.12` `SHELLY_1` (`shelly-3`, off; stopped for "Antwortet nicht"); socket names as today (one without) | decided – question 6 (a), pkrantz 25.12.2026; the type of `.12` `SHELLY_1` instead of `SHELLY_2`: question 11, pkrantz 26.12.2026 |

### Scope

**Backend** (`schaffbar-backend/core-pos/`)

- `domain/wifi_relay/WifiRelayType` – `SHELLY_2` removed, no state path, no field (questions 11, 12);
  `WifiRelayTypeTest`.
- `domain/wifi_relay/README.md` – WR-4 changed (text, enum table, "Enforced in"), WR-5, WR-6 with its "Why"; the enum
  `WifiRelayState`; no new event.
- `domain/wifi_relay/WifiRelayState` (`ON`, `OFF`, `UNREACHABLE`).
- New package `rest/client/` (`de.schaffbar.core_pos.rest.client`): `WifiRelayClient` (`@Component`, Spring's
  `RestClient` from the injected `RestClient.Builder`, its own timeouts – questions 8 and 9), `WifiRelayProperties`
  (`connectTimeout`, `readTimeout` – question 9); `application.yaml` – `application.rest.client.wifi-relay.connect-timeout`
  and `…read-timeout` with their environment variables and the defaults the maintainer gave (question 9); a test of the
  client (`rest/client/WifiRelayClientTest`).
- `read_facade/WifiRelayReadFacade` – two queries (state, connection test); a view of its own for them in
  `read_facade/` if the facade combines (skill `backend-use-case`, "Views of its own"); a read facade test (skill
  `backend-testing`: it combines the service and the relay, and has the precondition `404`).
- `domain/wifi_relay/web/WifiRelayController`, `WifiRelayApiModel` – the two endpoints and `…ApiDto`s; controller tests
  for both (each state, `responseTimeInMillis` `null` with `UNREACHABLE`, `queriedAt` / `testedAt` compared with their
  value, `404` with `resource`, `400`).
- Bruno: `api/wifi relay/WLAN relay state.bru`, `api/wifi relay/WLAN relay connection test.bru`;
  `api/shelly/Relay Gen1 - status.bru` (`GET {{shelly_url}}/relay/0` – the Gen1 twin of `Switch - status`).
- `core-pos/docs/ddd-overview.md` – the read facade's queries and the new building block.
- The new building block (question 1 (a)):
  - ADR `docs/adr/0011-…md` ("Calls to devices go through a client in `rest.client`; a device that does not answer is
    a result, not an error") + its row in `docs/adr/README.md`; it names the read-only transaction that waits for the
    relay (hint below) and that `rest.client` is the place for #51's switching too.
  - Skills: `backend-aggregate` ("Folder" / "Nothing else": a call to a device lives in `rest.client`, not in the
    aggregate), `backend-use-case` (read facades and use cases may use a client of `rest.client`; a properties record
    of a client lives next to it – today the skill puts properties only in `job/`), `backend-rest-api` (the intro
    table: the backend also calls devices, through `rest.client`, not through a controller), `backend-testing` (a new
    level "Client": a test against a fake device, what it proves – paths, fields, the timeouts, no switching).
  - ArchUnit: `ArchitectureSupport` gets the package (`..rest.client..`); `DependencyArchitectureTest` – the domain
    outside `web/` and the services do not use `rest.client`; a client depends on no service, use case, read facade or
    repository; `controllersKnowOnlyUseCasesAndReadFacades` and `jobsKnowOnlyUseCases` already keep controllers and
    jobs away. A changed ArchUnit rule changes its skill in the same step (`schaffbar-backend/AGENTS.md`).
  - `schaffbar-backend/AGENTS.md` – the architecture tree gets `rest/client/`.
- `infrastructure/shelly-mock/README.md` – the mocks can be entered as the IP address of a WLAN relay (`/wifi-relays`)
  of any type, the backend asks `GET /relay/0` / `GET /rpc/Switch.GetStatus?id=0`; `docker compose stop shelly-3` for
  "Antwortet nicht".
- Example data (question 6 (a)): `data/seed.mjs`, `data/users.sql`, `data/seed.test.mjs` – the addresses of the
  contract row "Example data"; `node --test core-pos/data/seed.test.mjs` from `schaffbar-backend/`.
- Tests as the skill `backend-testing` and the role say.
- Maven: `pom.xml` gets `spring-boot-starter-restclient` (version from the Boot parent, question 8); no
  `spring.http.clients.*` in `application.yaml`. A fake device for the tests:
  `com.sun.net.httpserver.HttpServer` of the JDK (no dependency); `MockRestServiceServer` (spring-test, present) can
  prove paths and parsing on a `RestClient.Builder`, but not a timeout or a refused connection.
- **Change of 26.12.2026 (question 9), after the backend was built** – the backend role changes what it already wrote:
  - `rest/client/WifiRelayProperties` – `connectTimeout` and `readTimeout` instead of `timeout`, prefix
    `application.rest.client.wifi-relay`; `WifiRelayClient` sets both as they are (no `dividedBy(2)`);
    `application.yaml` – the two properties instead of `application.wifi-relay.timeout`; `WifiRelayClientTest` and
    every other test that builds the properties.
  - Every document of the task without a number of seconds and without the old property – it names the property or
    its environment variable ("within the read timeout"): `domain/wifi_relay/README.md` (WR-6, its "Enforced in" and
    "Why", the enum row `UNREACHABLE`), `docs/adr/0011-device-calls-through-rest-clients.md`, the skills
    `backend-use-case` (the example with `dividedBy(2)`, the properties record, `application.wifi-relay.timeout`) and
    `backend-testing` (the short limit of the client test, "the limit" – now the two timeouts),
    `schaffbar-backend/AGENTS.md`, `core-pos/docs/ddd-overview.md`, the Bruno docs (`api/wifi relay/WLAN relay
    state.bru`, `…connection test.bru`), `infrastructure/shelly-mock/README.md` (the sentence on "Antwortet nicht"
    under "Testing failures"), code comments (`WifiRelayClient`). Default values only in `application.yaml`; a test may
    use values of its own.
  - Its report in section 2 gets a part for this change; "For the deploy" names the two environment variables instead
    of `WIFI_RELAY_TIMEOUT`, without their values.
  - The convention as a rule in the skill `backend-use-case`, where properties are described (question 10 (a)): "A
    document (README, ADR, skill, Bruno docs, `AGENTS.md`, a code comment) names a property or its environment
    variable, never its value – the default stands only in `application.yaml`", with its reason in one sentence (the
    values change at any time, and every document that names one would have to change with them – pkrantz,
    2026-12-26).
- **Change of 26.12.2026 (questions 11 and 12), after the browser check** – the backend role changes what it already
  wrote:
  - `WifiRelayType` without `SHELLY_2`, `statePath` and `stateField`; `WifiRelayTypeTest`.
  - `rest/client/WifiRelayClient` – `getState(wifiRelay)` stays the one public method: a `switch` on
    `wifiRelay.type()` to one private method for the Gen1 API (`SHELLY_1`: `GET /relay/0`, field `ison`) and one for the
    RPC API (`SHELLY_1_GEN3`: `GET /rpc/Switch.GetStatus?id=0`, field `output`); the `RestClient`, the timing and the
    turning of every failure into `UNREACHABLE` stay shared, not copied into both methods. `WifiRelayClientTest` per
    type.
  - Tests and example data that use `SHELLY_2`: `WifiRelayAcceptanceTest`, `WifiRelayClientTest`; `data/users.sql`,
    `data/seed.mjs`, `data/seed.test.mjs` – `172.28.10.12` gets `SHELLY_1` (run `node --test
    core-pos/data/seed.test.mjs`).
  - `domain/wifi_relay/README.md` – the enum table without `SHELLY_2` and without the state columns, the text on how the
    state is read, WR-4 back to its sentence of #49 ("Enforced in: `WifiRelayType`"), WR-5's "Enforced in" names the two
    state queries of `WifiRelayClient`, the "Why" below WR-1 (contract row "Two types only").
  - Where a document says the client reads the state path and field from the enum: skill `backend-aggregate` ("The
    aggregate's enum may describe the device's protocol (`WifiRelayType`: paths and fields) – the client reads it"),
    skill `backend-use-case` (section "Client": "the paths and fields (from the aggregate's enum, `WifiRelayType`)"),
    skill `backend-testing` (the client test, if it names the enum), ADR 0011 (only if it names the enum – "which path,
    which field" stays true of the client), `core-pos/docs/ddd-overview.md`, code comments.
  - `SHELLY_2` of the WLAN relay in documents: root `AGENTS.md` (glossary row „WLAN-Relais“: `WifiRelayType`: Shelly 1,
    Shelly 1 Gen3), `infrastructure/shelly-mock/README.md` (the relay per mock, the state query), Bruno `api/wifi
    relay/Create WLAN relay.bru` (the commented type). `api/shelly/folder.bru` names the tool's `WlanRelaisType`, which
    keeps `SHELLY_2` – it stays, or names both enums apart.
  - Its report in section 2 gets a part for this change.
- Hints:
  - **The `switch`** is an expression over the enum without `default`, so a new type does not compile without its
    method; nothing of the tool (`WlanRelaisType`, `domain/tool/`, `/device/init`) changes.
  - **The timeouts and the `RestClient`.** A connect timeout alone does not stop a relay that accepts the connection and
    never answers; a read timeout alone does not stop an address where nobody answers. Both are set (question 9) –
    test both (a fake server that accepts and never answers ends within the read timeout; a closed port gives
    "refused" at once).
  - The relay's timeouts are set on the injected `RestClient.Builder` only – e.g. a request factory of its own built
    from `WifiRelayProperties` (`requestFactory(…)`, or Boot's `ClientHttpRequestFactoryBuilder` with
    `HttpClientSettings`) – never through `spring.http.clients.*`, which would apply to every `RestClient` (question 8).
    Boot's `RestClient.Builder` bean is a prototype (a new builder per injection point) – check that in Boot 4.2, so a
    change to it does not reach another client.
  - Until now `spring-boot-starter-webmvc` did not bring the module `spring-boot-restclient` (not in the local Maven
    repository) – the starter is the one new dependency of this task; the report names it.
  - **Measure the response time with `System.nanoTime()`**, not with `Instant.now()` differences – WSL's clock jumps
    have already produced negative durations in tests here. `queriedAt` / `testedAt` are `Instant.now()`.
  - `IpAddress` is IPv4 without a port, so production always asks port 80 – the client needs a way for its test to
    reach a fake server on a random port (a package-private constructor taking the `RestClient` or a base URL used only
    by the test), without a public way to send a port from the API.
  - Follow no redirect (the JDK `HttpClient` default `Redirect.NEVER`; check the request factory the `RestClient`
    uses), send no body, only the fixed path of the type.
  - The `RestClient` throws for an error status (`RestClientResponseException`) and for no connection or a timeout
    (`ResourceAccessException`) – the client turns every one of them, and a body without the field, into
    `UNREACHABLE` (WR-6); none may reach `ApiExceptionHandler` as a `500`.
  - The read facade's `@Query` is a read-only transaction: the call to the relay holds a pooled connection for up to
    the connect timeout plus the read timeout. Acceptable for the one counter – named in ADR 0011 – or load the view first and call the relay
    outside; the role chooses and says which.
  - `@IntegrationTest` allows no `@MockitoBean` (skill `backend-testing`): an acceptance test through the endpoint would
    really call the address it is given. The rules WR-5 / WR-6 are proven where they are enforced (the client test);
    an acceptance test is not required.
  - Log a relay that does not answer at `info` with relay id, IP address and the reason (timeout, refused, status,
    body) – staff see only "Antwortet nicht".
  - Shelly authentication is not supported (as the switch box's commands today): a relay with a password answers `401`
    and shows "Antwortet nicht" (question 2 (a)).
- **For the deploy** (in the report): the backend container must reach the relays' network (`192.168.10.x` in the
  workshop); without a route every relay shows "Antwortet nicht".

**Portal** (`schaffbar-portal/`)

- `src/app/shared/api/wifi-relays/` – the two schemas and `…ApiModel`s, `wifiRelayStateResource(id)`, the test (skill
  `portal-api`); `WifiRelayState` where the skill puts an enum of backend values (as `shared/models/wifi-relay-type.ts`).
- `src/app/wifi-relays/` – model (the state URL of the type next to `wifiRelayCommands`, the sub line's "Relais 0" /
  "Schalter 0" by type), mapper, `WifiRelayDetailStore` (state resource, „Neu abfragen“, the test and its result,
  `reloadWifiRelay()` also asks the state again, `updateWifiRelay` also asks the state again and removes the result),
  the detail page, the card „Aktueller Zustand“ and the test banner as dumb components, `wifi-relay-commands` with the
  third line on the detail page only, the settings card; specs (skill `portal-testing`).
- `public/i18n/de.json` and `en.json` – the new texts under `wifiRelays.pages.wifiRelayDetails.…` (and `…shared.commands`
  for „Zustand“).
- `src/app/wifi-relays/README.md` – under "The whole feature" the sentence on #50 replaced; under "Relay detail" the
  decision "Commands only „Ein“ and „Aus“" replaced (both dates) by the line „Zustand“; new: the state card, when the
  state is asked, the test and its banners, the parts left out in #50 (row "Left out", with the reason for the effect
  line), and the answers of 25.12.2026 that the page shows – the time line „Live abgefragt um …“ and the first query
  (question 4), the tile following every test (question 3), an answer that is not a state shown as „Antwortet nicht“
  (question 2).
- **Change of 26.12.2026 (question 11, section 4), after the browser check** – the portal role changes what it
  already wrote: `shared/models/wifi-relay-type.ts` without `Shelly2`, the type options of both dialogs, the
  `COMMAND_TEMPLATES` and the state URLs in `wifi-relay.model.ts` (its comment "WR-4: the URL the backend asks for
  the state" – the state queries are no longer part of WR-4, they are `WifiRelayClient`'s), `wifiRelays.types.SHELLY_2`
  in `de.json` and `en.json`, every spec that uses `SHELLY_2` (`wifi-relay.model.spec.ts`, `wifi-relay.mapper.spec.ts`,
  `wifi-relays.store.spec.ts`, `wifi-relay-commands`, `wifi-relay-list`, `new-…` and `update-wifi-relay-form` specs);
  the hint below the tile hidden while a test runs (section 4, finding 2); the feature README where it names the
  types or the hint.
- Hints:
  - The page's `isLoading` and `hasLoadError` stay for the relay – the state must not start the page's progress bar
    or its red line (it can take as long as the backend's connect and read timeout, by design).
  - No text, spec name or README entry of the portal names a number of seconds (question 9) – the portal does not know
    the timeouts; „Wird abgefragt …“ / „Wird getestet …“ say that it waits.
  - The skill `portal-api` says displayed data is a resource; the test runs only on a click. A resource that only asks
    when triggered (e.g. its request is `undefined` until the first click, then `reload()`) or a one-off observable
    wrapped by the store – the role chooses within the skill and writes why in its report. Whatever it is: no
    `mutation()`, no success snackbar; a `200` with `UNREACHABLE` is a result, not an error, so no snackbar for it.
  - `wifi-relay-commands` is shared with both dialogs – the line „Zustand:“ must not appear there.
- **For the browser check** (in the report): every state and banner can be simulated with `route.fulfill` on `GET
  …/wifi-relays/<id>/state` and `…/connection-test` (`ON`, `OFF`, `UNREACHABLE`; a delayed answer for „Wird
  abgefragt …“ / „Wird getestet …“; a `500` for the error line in the card), or – read-only – against the mocks with a
  relay at `172.28.10.10` … `.12` (only if such a relay already exists – a database seeded with the new example data
  has them; the check writes nothing).

**Docs**

- `docs/prototype/` is not changed – the artboard stays the target design of #28; the deviations go into the
  feature's README (as #49). The changed parts of questions 3 and 4 (the time line, the first query, the tile after an
  online test) are carried into the artboard later by the maintainer (skill `prototype-sync`), not by the roles.

**Not part of this task**

- Asking the state on a timer, a state or "online" column in the list, a heartbeat (#28: "regelmäßig abfragen
  vielleicht später").
- „Relais ausschalten …“, deleting, the ⋯ menu (#51); the tile and card „Werkzeug“, the comparison of tool and relay,
  the switch-over of the tool (#28 steps 4–6); Shelly authentication.
- The skeleton and the error card of #3.
- Neighbouring gaps noticed: the relays in the development database (`192.168.10.41` – `.43`, all `SHELLY_1_GEN3`)
  differ from the example data and point at no mock; the mock README speaks of "the relay IP of a tool" (changed above
  only as far as the WLAN relay is concerned).

### Open questions

- [x] **1. Where the backend's calls to a relay live.** The first call from the backend to a device fits no building
  block (section "Today"). Options: (a) a new package for the clients of devices, e.g. `client/WifiRelayClient`
  (`@Component`): knows `WifiRelayType` and how a relay answers, measures the response time, applies the limit; used
  by read facades (state, test) and later by use cases (#51 switches off before deleting) – never by services,
  controllers or jobs; ArchUnit rules and skills as in Scope, and an ADR 0011 ("Calls to devices go through a client;
  a device that does not answer is a result, not an error"). (b) a generic HTTP helper in `shared/` that knows no relay
  (asks a URL, returns the JSON and the time) – the read facade (and later the use case) builds the URL from
  `WifiRelayType` and reads the field; ADR and skill `backend-use-case` changed. (c) inside the aggregate,
  `domain/wifi_relay/WifiRelayClient` called by `WifiRelayService` – against `aggregatePackagesContainOnlyBuildingBlocks`,
  the service's read transaction would wait for the relay, and #51's switch-off would be a service command without
  an event. – Recommendation: (a) – the knowledge of the relays' protocol stays in one class that #51 and #28 step 4
  reuse and one test against a fake device proves, read facades and use cases stay free of HTTP, and the ADR records
  the new building block as ADR 0006 did for jobs.
  Answer: (a), with the package `rest.client` – class `de.schaffbar.core_pos.rest.client.WifiRelayClient` instead of
  `client/` – built on Spring's `RestClient` – „Ich nehme alle Empfehlungen, bei 1 package sollte
  rest.client.WifiRelayClient sein und das neue RestClient nutzen“ (pkrantz, 25.12.2026, in the chat). Follow-ups:
  questions 7 and 8.
- [x] **2. An answer that is not a state.** The relay answers, but not as its type expects – `401` (a password is
  set), `404` or another body (wrong type chosen, another device at the address), a body without `ison` / `output`.
  Options: (a) it counts as "Antwortet nicht" (`UNREACHABLE`), the same banner and hints; the backend logs the reason;
  (b) a fourth result, e.g. `INVALID_ANSWER` – „Antwortet, aber nicht wie ein Shelly 1“ with the hint „Typ prüfen“ – a
  new value in the API, the tile and the banner, not in the artboard. – Recommendation: (a) – the artboard has two
  results, for staff both mean the relay cannot be switched from here, the hint „ob es die IP-Adresse … hat“ covers
  another device, and the log tells a developer the reason.
  Answer: (a) – „Ich nehme alle Empfehlungen, bei 1 package sollte rest.client.WifiRelayClient sein und das neue
  RestClient nutzen“ (pkrantz, 25.12.2026, in the chat).
- [x] **3. The test and the tile „WLAN-Relais“.** The artboard turns the tile to „Antwortet nicht“ after an offline
  result, but leaves it after an online one – a tile „Antwortet nicht“ next to the banner „Online“ is possible.
  Options: (a) the tile takes the state of every test (its answer carries it, contract row "Responses"), and the time
  line then names the test's time; a later „Neu abfragen“ leaves the banner (it carries its own time); (b) only an
  offline result changes the tile, as the artboard draws; (c) the test never changes the tile. – Recommendation: (a) –
  one request, and the tile and the banner never contradict each other.
  Answer: (a) – „Ich nehme alle Empfehlungen, bei 1 package sollte rest.client.WifiRelayClient sein und das neue
  RestClient nutzen“ (pkrantz, 25.12.2026, in the chat).
- [x] **4. The time line of the card and the tile while asking.** The artboard says „Live abgefragt beim Öffnen,
  15:40“ and draws no state for the first query (up to 2 s). Options: (a) the line says „Live abgefragt um {{time}}“
  (`HH:mm`) – true also after „Neu abfragen“, the reload and a test (question 3 (a)); during the first query the tile
  shows „Wird abgefragt …“ with a small spinner in place of the icon and no sub line, the time line waits for the
  answer; during a later query the tile keeps the last state and only the button says „Wird abgefragt …“; (b) the
  artboard's line as it is, always; (c) „beim Öffnen“ after opening, „um {{time}}“ after a new query. –
  Recommendation: (a) – the line stays true whatever asked last, and staff read why the tile is empty for two seconds.
  Answer: (a) – „Ich nehme alle Empfehlungen, bei 1 package sollte rest.client.WifiRelayClient sein und das neue
  RestClient nutzen“ (pkrantz, 25.12.2026, in the chat).
- [x] **5. Where the 2 seconds are set.** Options: (a) a constant in the code, the reason in the "Why" of WR-6;
  (b) a property `application.wifi-relay.timeout: ${WIFI_RELAY_TIMEOUT:2s}` in a `@ConfigurationProperties` record next
  to the class of question 1 – like `RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT`. – Recommendation: (b) – the WLAN of the
  workshop has not been measured yet; if relays need longer, the value changes on the server without a build (skill
  `backend-use-case`: "A value nobody needs to change without a build … stays in the code" – this one may need it).
  Answer: (b) – „Ich nehme alle Empfehlungen, bei 1 package sollte rest.client.WifiRelayClient sein und das neue
  RestClient nutzen“ (pkrantz, 25.12.2026, in the chat).
  Replaced on 26.12.2026 by question 9: two properties under `application.rest.client.wifi-relay` instead of
  `application.wifi-relay.timeout` – still configurable, as (b) wanted.
- [x] **6. Example data against the mocks.** The three example relays (`192.168.10.41` – `.43`) exist nowhere, so in
  development every one shows "Antwortet nicht" after 2 s. Options: (a) give them the mock addresses – `172.28.10.10`
  `SHELLY_1_GEN3` (`shelly-1`, off at start), `172.28.10.11` `SHELLY_1` (`shelly-2`, on at start), `172.28.10.12`
  `SHELLY_2` (`shelly-3`, off; stop it for "Antwortet nicht") – in `data/seed.mjs`, `data/users.sql`,
  `data/seed.test.mjs`; a database seeded before keeps its rows (the seeder matches by IP address and adds the new
  ones); (b) keep them; a developer edits a relay to a mock address. – Recommendation: (a) – issue #50 says "Lokal
  gegen den Shelly-Mock", and a fresh development database then shows on, off and "Antwortet nicht" at once (reachable
  from the backend container and, with Docker in WSL or Linux, from a backend in the IDE – not with Docker Desktop,
  mock README).
  Answer: (a) – „Ich nehme alle Empfehlungen, bei 1 package sollte rest.client.WifiRelayClient sein und das neue
  RestClient nutzen“ (pkrantz, 25.12.2026, in the chat).
- [x] **7. The 2 seconds on the `RestClient` (follow-up of question 1).** WR-6 says the whole request – connecting
  and the complete answer – ends after 2 s. The `RestClient` itself has no total limit; its request factory has a
  connect timeout and a read timeout (with the JDK `HttpClient`: `HttpClient.connectTimeout` and
  `JdkClientHttpRequestFactory.setReadTimeout`, which becomes the request's timeout – whether that already includes
  connecting is not checked). Options: (a) both timeouts at the full limit (2 s each) – only what the request factory
  offers; a relay that connects slowly and then answers slowly may take up to about 4 s; WR-6 then reads "connecting
  takes at most 2 s, and the answer at most 2 s more"; (b) the limit split – connect timeout and read timeout half of
  `WIFI_RELAY_TIMEOUT` each (1 s + 1 s): the whole request ends within 2 s with only the request factory's settings,
  WR-6 stays as written; a relay that needs more than 1 s to connect or to answer counts as not answering; (c) both
  timeouts at the full limit plus a deadline of the whole call in the client (e.g. the exchange run with a timeout) –
  exactly 2 s whatever happens, more code in the client and its test. – Recommendation: (b) – it keeps the decided
  2 s for the whole wait without code of its own around the `RestClient`, and a Shelly in the workshop WLAN connects
  and answers in milliseconds, so 1 s for each part leaves plenty; the property stays one value (the whole limit).
  Answer (pkrantz in the chat, 25.12.2026): (b) – „Empfehlung für Frage 7 passt“. Connect timeout and read timeout
  each half of `WIFI_RELAY_TIMEOUT` (1 s + 1 s); WR-6 stays as written.
  No longer holds since 26.12.2026 (question 9): connect timeout and read timeout are two properties of their own,
  set as they are – nothing is halved, and WR-6 names the two timeouts instead of one limit. The numbers in questions
  4–7 are the history of the questions; the contract and the scope name none.
- [x] **8. How the `RestClient` is built (follow-up of question 1).** Spring Boot 4 auto-configures a
  `RestClient.Builder` only with its module `spring-boot-restclient` (starter `spring-boot-starter-restclient`), which
  this build does not have; `RestClient.builder()` comes with spring-web, which it has. Options: (a)
  `RestClient.builder()` in `WifiRelayClient` with a request factory it configures itself (`JdkClientHttpRequestFactory`,
  the timeouts of question 7 from `WifiRelayProperties`) – no new dependency; (b) add `spring-boot-starter-restclient`
  to `pom.xml` and take the auto-configured `RestClient.Builder` – Boot's HTTP client settings and observations come
  with it, but its timeout properties then apply to every `RestClient` of the backend and sit next to
  `application.wifi-relay.timeout`. – Recommendation: (a) – one client with its settings in one place
  (`WifiRelayProperties`), nothing new in the build; the starter can follow when a second client needs shared
  settings.
  Answer (pkrantz in the chat, 25.12.2026): (b), with the relay's own timeouts – „Starter mit injiziertem Builder,
  eigene Timeouts nur für den Relais-Client“. `spring-boot-starter-restclient` in `pom.xml`, `WifiRelayClient` takes
  the auto-configured `RestClient.Builder` injected and sets its own connect and read timeouts from
  `WifiRelayProperties` on it; the global `spring.http.clients.*` properties are not set, so other clients do not
  take over the relay's timeouts.
- [x] **9. Change by the maintainer after the release: two timeouts, and no number in the documents.** Not asked by
  this role – pkrantz changed the contract after the backend was built (section 2).
  Answer (pkrantz in the chat, 26.12.2026): „In den properties will ich zwei separate property haben für connect und
  read timeout, so dass ich über config steuern kann. Dazu soll der Pfad sein:
  application.rest.client.wifi-relay.read-timeout.“ – „Vorgabewerte: connect-timeout 1s und read-timeout 3s, sonst
  nehme deine Empfehlungen.“ – „Ich will, dass es nirgendwo 1, 2 oder 3s in Dokumentation steht. Das kann sich
  jederzeit ändern und wir müssen es immer aktualisieren. Wenn du schon erwähnen musst dann so was wie innerhalb des
  Read-Timeouts.“ The recommendations taken with it (the main session's, in the chat): the properties
  `application.rest.client.wifi-relay.connect-timeout` (`WIFI_RELAY_CONNECT_TIMEOUT`) and
  `application.rest.client.wifi-relay.read-timeout` (`WIFI_RELAY_READ_TIMEOUT`), record `WifiRelayProperties` with
  `@ConfigurationProperties("application.rest.client.wifi-relay")`, `@NotNull Duration connectTimeout`, `@NotNull
  Duration readTimeout`; `WIFI_RELAY_TIMEOUT` and `application.wifi-relay.timeout` go away (never deployed); WR-6
  names the two timeouts instead of a number of seconds, the rest of WR-6 stays, its "Why" keeps the reason without a
  number. Carried into the contract (WR-6, "How the timeouts are set on the `RestClient`") and the scope ("Change of
  26.12.2026"); the default values stand only in `application.yaml`.
- [x] **10. Where the convention "no configured value in a document" is recorded.** pkrantz's reason (question 9:
  „Das kann sich jederzeit ändern und wir müssen es immer aktualisieren“) holds for every configured value, not only
  for this task – a convention goes into its skill (`AGENTS.md`, "Decisions"). Options: (a) a rule in the skill
  `backend-use-case`, where properties are described: "A document (README, ADR, skill, Bruno docs, `AGENTS.md`, a
  code comment) names a property or its environment variable, never its value – the default stands only in
  `application.yaml`", with the reason in one sentence; the backend role writes it with the change of question 9;
  (b) the same rule in the root `AGENTS.md` (section "Languages" or a new short section), because it also covers the
  portal's texts and the docs outside the backend; (c) not recorded – only this task follows it. – Recommendation:
  (a) – configured values are properties of the backend, and the skill that describes them is where the next one is
  added; the portal never knows the values (it only waits for the answer), the spec already tells its role.
  Answer (pkrantz in the chat, 26.12.2026): (a) – „Regel in backend-use-case, dann implement-backend starten“.

- [x] **11. Change by the maintainer after the browser check: two types only.** Not asked by this role.
  Answer (pkrantz in the chat, 26.12.2026): „1. Ich will nur zwei WifiRelay Typen haben SHELLY_1 und SHELLY_1_GEN3“ –
  and on the main session's follow-up whether the database needs a migration: „1. es gibt im db keine Einträge mit
  Shelly2, also können wir das skipen“. Taken with it (the main session's recommendations, „2. und 3. deine
  Empfehlung“): `WifiRelayType` loses `SHELLY_2` in backend and portal, no Flyway migration, the example relay at
  `172.28.10.12` gets `SHELLY_1`; the tool's `WlanRelaisType` keeps `SHELLY_2`. Carried into the contract ("Two types
  only", "Example data", the card's sub line, the line „Zustand:“) and the scope (the changes of 26.12.2026 in backend
  and portal).
- [x] **12. Change by the maintainer after the browser check: one method per type instead of a generic client.** Not
  asked by this role.
  Answer (pkrantz in the chat, 26.12.2026): „2. Ich finde das mit dem generischen Client recht kompliziert, vor allem
  jetzt wo wir nur zwei Typen haben. Wieso nicht in WifiRelayClient zwei private methoden für die Typen bauen und
  eine public (so wie heute) mit switch case wifiRelay.type.“ Taken with it (the main session's recommendations):
  `getState(wifiRelay)` stays the one public method and switches on the type to a private method for Gen1 and one for
  Gen3; timing, timeouts and `UNREACHABLE` stay shared; `statePath` and `stateField` leave `WifiRelayType`; WR-4 says
  again only that the protocol and the on/off commands follow from the type (they stay in the enum until #51); the
  skills and ADR 0011 follow where they describe the state path in the enum. Carried into the contract ("How the state
  is read", WR-4, WR-5, "Where the call to the relay lives") and the scope.
### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->

Released on 25.12.2026 (pkrantz in the chat, entered by the main session)

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

### Changed

**Rules** (`domain/wifi_relay/README.md`)

- **WR-4** changed as the contract says (text; enum table with the columns "State path" and "State field"; "Enforced in:
  `WifiRelayType`; the state path and field are read by `WifiRelayClient` …, the on/off paths by nothing in the backend
  yet").
- **WR-5** new – "Enforced in: `WifiRelayClient.getState()` – only a `GET` without body on the state path of the type, no
  redirect followed; `WifiRelayReadFacade` (`@Query`, no event, no row)".
- **WR-6** new with its "Why" (2026-12-24 / 2026-12-25, issue #50) as given in the contract.
- New enum table `WifiRelayState` (`ON`, `OFF`, `UNREACHABLE`, not stored). No event, no migration, no exception, no new
  error code.

**Classes** (`schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`)

- `domain/wifi_relay/WifiRelayType` – new fields `statePath` (`/relay/0`, `/relay/0`, `/rpc/Switch.GetStatus?id=0`) and
  `stateField` (`ison`, `ison`, `output`).
- `domain/wifi_relay/WifiRelayState` – new public enum `ON`, `OFF`, `UNREACHABLE`.
- `rest/client/WifiRelayClient` – new building block (`@Component`). Takes Boot's injected `RestClient.Builder` and sets a
  request factory of its own on it: `ClientHttpRequestFactoryBuilder.jdk()` with `HttpClientSettings` – connect timeout
  and read timeout each half of `application.wifi-relay.timeout`, `HttpRedirects.DONT_FOLLOW` (Boot's default would
  follow). One public method `getState(WifiRelayView)` → nested record `WifiRelayAnswer(WifiRelayState state, Long
  responseTimeInMillis)` (`answered(…)` / `unreachable()`); every `RestClientException` (timeout, refused, `4xx`/`5xx`,
  unreadable or non-JSON body) and every body without the boolean field of the type → `UNREACHABLE`, logged at `info`
  with relay id, IP address, URL and reason. Response time with `System.nanoTime()`, floored to whole ms, measured until
  the body is read. A package-private constructor takes the port for the test (`-1` = default port 80 in production).
  Checked in Boot 4.2.0: `RestClientAutoConfiguration.restClientBuilder` is `@Scope("prototype")`, so the settings
  reach no other client.
- `rest/client/WifiRelayProperties` – `@Validated @ConfigurationProperties("application.wifi-relay")`,
  `@NotNull Duration timeout`.
- `read_facade/WifiRelayReadFacade` – new queries `getWifiRelayState(WifiRelayId)` and
  `getWifiRelayConnectionTest(WifiRelayId)`, both `@Query`, returning `Optional` (empty for an unknown id – the relay is
  then not asked); the time (`queriedAt` / `testedAt`) is `Instant.now()` taken once before the relay is asked.
- `read_facade/WifiRelayStateViews` – new views `WifiRelayStateView`, `WifiRelayConnectionTestView` (it combines the
  aggregate and the relay).
- `domain/wifi_relay/web/WifiRelayController` – `GET /{wifiRelayId}/state`, `GET /{wifiRelayId}/connection-test`;
  `WifiRelayApiModel` – `WifiRelayStateApiDto`, `WifiRelayConnectionTestApiDto` and their mappings.
- `src/main/resources/application.yaml` – `application.wifi-relay.timeout: ${WIFI_RELAY_TIMEOUT:2s}` after
  `rfid-tag-assignment`; no `spring.http.clients.*`.
- `pom.xml` – `spring-boot-starter-restclient` (version from the Boot parent, 4.2.0) – the one new dependency; it brings
  `spring-boot-restclient` and `spring-boot-http-client`.

**Transaction (the hint's choice):** the relay is called inside the read facade's `@Query`, so the read-only transaction
waits up to the limit – named in ADR 0011. Reason: with `open-in-view: true` the request holds its database connection
until it ends anyway, so loading the view first and calling the relay outside would free nothing, and every public
method of a read facade must be `@Query` (ArchUnit).

**Architecture and docs**

- ArchUnit: `ArchitectureSupport.REST_CLIENT` (`..rest.client..`); `DependencyArchitectureTest` new section "rest
  clients": `restClientsAreUsedOnlyByReadFacadesAndUseCases` (only `rest.client`, `read_facade`, `use_case` may depend on
  a client – covers the domain outside `web/`, the services, controllers and jobs) and
  `restClientsKnowNoServicesUseCasesReadFacadesOrRepositories`; `sharedDoesNotDependOnFeatures` also forbids
  `rest.client`. Each rule was tried once against a deliberate violation (a service, a client using a service, a class
  in `shared/` using the properties) – all three failed, the violations were removed.
- ADR `docs/adr/0011-device-calls-through-rest-clients.md` + its row in `docs/adr/README.md` (the building block, used by
  read facades and use cases only, own settings on the prototype builder, a device that does not answer is a result,
  the transaction that waits, the place for #51's switching).
- Skills: `backend-use-case` (new section "Client", the dependencies of use cases and read facades, the properties
  record next to its client, reference row, ArchUnit rows, checklist, description), `backend-aggregate` ("Folder": a
  call to a device lives in `rest.client`), `backend-rest-api` (intro: the backend also calls devices; an unreachable
  device is a `200` result), `backend-testing` (new level "Client", "Which tests a change needs", checklist).
- `schaffbar-backend/AGENTS.md` – `rest/client/` in the architecture tree; `core-pos/docs/ddd-overview.md` – the client
  in "Bounded Context", the read facade row with both queries, `WifiRelayStateViews`.
- Bruno: `api/wifi relay/WLAN relay state.bru`, `api/wifi relay/WLAN relay connection test.bru`,
  `api/shelly/Relay Gen1 - status.bru`.
- `infrastructure/shelly-mock/README.md` – the mocks as the IP address of a WLAN relay of any type, what the backend
  asks, the example relays, `docker compose stop shelly-3` for "Antwortet nicht".
- Example data: `core-pos/data/seed.mjs`, `users.sql`, `seed.test.mjs` – `172.28.10.10` `SHELLY_1_GEN3`
  (`relay-fraese`), `172.28.10.11` `SHELLY_1` (`relay-kreissaege`), `172.28.10.12` `SHELLY_2` (no socket name).

### Contract

As in the spec. For the portal:

- `GET /api/v1/wifi-relays/{wifiRelayId}/state` → `200` `{ "state": "ON" | "OFF" | "UNREACHABLE", "queriedAt":
  "<ISO instant>" }` – both never `null`.
- `GET /api/v1/wifi-relays/{wifiRelayId}/connection-test` → `200` `{ "state": "ON" | "OFF" | "UNREACHABLE",
  "responseTimeInMillis": <number ≥ 0> | null, "testedAt": "<ISO instant>" }` – `responseTimeInMillis` is `null` exactly
  when `state` is `UNREACHABLE` (the key is present with `null`), `0` is possible.
- Unknown id: `404`, `code: RESOURCE_NOT_FOUND`, `resource: WIFI_RELAY` – no relay is asked. Not a UUID: `400`. A relay
  that does not answer is never an error status. No new error code, so no translation.
- Either request takes up to about 2 s (`WIFI_RELAY_TIMEOUT`) when the relay does not answer.
- The 404 comes from the read facade's `Optional` in the controller (contract row "Status codes"); the read facade test
  proves the precondition as "empty and no relay asked".

### Tests

- `rest/client/WifiRelayClientTest` (new, 25) – fake relay with the JDK `HttpServer` / a `ServerSocket` on loopback:
  path and field per type, `ON` / `OFF`, response time present; only `GET` without body to the state path (WR-5); `401`,
  `404`, `500`, a non-JSON body, broken JSON, the field of the other type, a non-boolean / `null` field, a JSON array,
  `null`, an empty body, a redirect (not followed, one request only) → `UNREACHABLE` without response time; accepted
  but never answered, and an answer that stops after the headers → `UNREACHABLE` within the limit (1 s limit, both end
  after about 0.5 s); refused (closed port) → `UNREACHABLE` at once (WR-6).
- `read_facade/WifiRelayReadFacadeTest` (new, 8) – state and connection test for `ON` / `OFF`, `UNREACHABLE` (no response
  time), times bracketed, unknown id → empty and the client never called.
- `domain/wifi_relay/web/WifiRelayControllerTest` (+11) – each state for `/state` with `queriedAt` compared to its
  value; `/connection-test` for `ON` / `OFF` with `responseTimeInMillis` and `testedAt`, `UNREACHABLE` with
  `responseTimeInMillis` `null`, `0` sent (`@PositiveOrZero`); `404` with `resource`, `400` for both.
- `domain/wifi_relay/WifiRelayTypeTest` (+3) – state URL and field per type.
- No acceptance test (the hint: `@IntegrationTest` would call a real address); the integration context starts with the
  client and binds `WifiRelayProperties`.
- `mvn -q test` (Docker running): **849 tests, 0 failures, 0 errors, 0 skipped** in 100 classes (counted from
  `target/surefire-reports/`). `node --test core-pos/data/seed.test.mjs`: 9 passed.

### For the deploy

- Backend and portal together; a rebuild of the backend image (new dependency `spring-boot-starter-restclient`) and a
  restart. No migration.
- Optional environment variable `WIFI_RELAY_TIMEOUT` (default `2s`).
- The backend container must reach the relays' network (`192.168.10.x` in the workshop); without a route every relay
  shows "Antwortet nicht".
- The example data changed only for a newly seeded database; an existing one keeps its relays (in development all
  three `192.168.10.41` – `.43` `SHELLY_1_GEN3`, which point at no mock).

### Not done, not checked, open questions

- Not tested: a connect timeout against an address where nobody answers (no route / dropped SYN) – environment
  dependent; the connect timeout is set and the "accepts but never answers" and "refused" cases are tested. Not checked
  against a real Shelly or the running mocks through the backend (the running backend was not touched).
- Not done: Shelly authentication (a relay with a password answers `401` → `UNREACHABLE`, as decided).
- Open questions: none.

### Change of 26.12.2026 (question 9)

Replaces in the report above everything on the single limit (`application.wifi-relay.timeout`, `WIFI_RELAY_TIMEOUT`,
"half of the limit", numbers of seconds); the rest stays.

- **Code:** `rest/client/WifiRelayProperties` – `@ConfigurationProperties("application.rest.client.wifi-relay")`,
  `@NotNull Duration connectTimeout`, `@NotNull Duration readTimeout`; `WifiRelayClient` sets both as they are
  (`withTimeouts(connectTimeout, readTimeout)`, no `dividedBy(2)`); `application.yaml` – `application.rest.client.wifi-relay.connect-timeout:
  ${WIFI_RELAY_CONNECT_TIMEOUT:…}` and `…read-timeout: ${WIFI_RELAY_READ_TIMEOUT:…}` with the maintainer's defaults,
  instead of `application.wifi-relay.timeout`.
- **WR-6** (`domain/wifi_relay/README.md`) – the rule text, "Enforced in" and "Why" as in the contract, without a number;
  the enum row `UNREACHABLE` names the connect and the read timeout.
- **Documents without a value or the old property:** `docs/adr/0011-device-calls-through-rest-clients.md`, the skills
  `backend-use-case` (the client example, the properties record, the prefix `application.rest.client.<device>`) and
  `backend-testing` (section "Client": "The timeouts"), the Bruno docs of `api/wifi relay/WLAN relay state.bru`,
  `infrastructure/shelly-mock/README.md` ("Testing failures"). `schaffbar-backend/AGENTS.md`, `ddd-overview.md`,
  `…connection test.bru` and the code comments named no value; checked with a search for seconds and the old names.
- **The convention (question 10 (a))** – skill `backend-use-case`, section "Job", the properties list: "A document names
  a property or its environment variable, never its value …", with its reason (pkrantz, 2026-12-26), and a checklist
  point. To keep the skill consistent with it, its own `application.yaml` example now reads
  `${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:<default>}`.
- **Tests:** `WifiRelayClientTest` – `client(port)` with generous timeouts of the test's own, `client(port, connectTimeout,
  readTimeout)` for the timeout tests: accepted but never answered, and an answer that stops after the headers, end
  after the read timeout (short in the test, far below its connect timeout – `expectEndedByTheReadTimeout`); a closed port
  ends at once. No other test builds the properties. `mvn -q test` (Docker running): **849 tests, 0 failures, 0 errors,
  0 skipped** in 100 classes.
- **Contract for the portal:** unchanged (paths, fields, codes). Without an answer a request now takes up to the connect
  timeout or the read timeout of the backend.
- **For the deploy:** instead of `WIFI_RELAY_TIMEOUT` the optional environment variables `WIFI_RELAY_CONNECT_TIMEOUT` and
  `WIFI_RELAY_READ_TIMEOUT` (defaults in `application.yaml`); the rest as above.
- **Noticed, not changed:** outside this task `domain/rfid_tag_assignment/README.md` names the default of
  `RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT` in TA-13's "Enforced in" (line 99, "default 3 minutes"); its "Why" (line 105)
  records the decided values with their dates. The new rule applies to the first; bringing it in line is a task of its
  own (searched in the skills and ADR 0006 too – no other hit).
- Open questions: none.

### Change of 26.12.2026 (questions 11 and 12)

Replaces in the parts above what says `WifiRelayType` has `SHELLY_2`, a state path or a state field, and that the client
reads them from the enum; the rest stays.

- **Code:**
  - `domain/wifi_relay/WifiRelayType` – `SHELLY_1` and `SHELLY_1_GEN3` only; `statePath` and `stateField` removed
    (protocol, path, on/off commands stay).
  - `rest/client/WifiRelayClient` – `getState(wifiRelay)` stays the one public method: a `switch` expression on
    `wifiRelay.type()` without `default` to `getGen1State` (`SHELLY_1`: `GET /relay/0`, field `ison`) and
    `getRpcState` (`SHELLY_1_GEN3`: `GET /rpc/Switch.GetStatus?id=0`, field `output`). Both call the shared private
    `askState(wifiRelay, pathAndQuery, stateField)` – the `RestClient` with the timeouts, the response time, every
    failure as `UNREACHABLE` and the field check are in one place, not copied. The protocol still comes from
    `WifiRelayType` (WR-4).
  - Nothing of the tool changed (`WlanRelaisType` keeps `SHELLY_2`, `/device/init`). No Flyway migration (no relay of
    type `SHELLY_2` exists, pkrantz). A request with `SHELLY_2` now answers `400` like any unknown type (Jackson rejects
    the enum value – the existing `createWifiRelay_withUnknownType_is400` covers the path; no test with `SHELLY_2`
    itself).
- **Rules** (`domain/wifi_relay/README.md`): the enum table without `SHELLY_2` and the state columns, the text on how
  the state is read (per type in `WifiRelayClient`); WR-4 back to its sentence of #49, "Enforced in: `WifiRelayType`";
  WR-5 "Enforced in" names `getGen1State()` and `getRpcState()`; the "Why" below WR-1 as in the contract.
- **Documents:** skill `backend-aggregate` (how a device is asked lives in the client, one method per type – not in the
  enum), skill `backend-use-case` (section "Client": the example with the `switch` and the two methods, one private
  method per type, `askState` shared), root `AGENTS.md` (glossary „WLAN-Relais“: Shelly 1, Shelly 1 Gen3),
  `infrastructure/shelly-mock/README.md` (`.12` is `SHELLY_1`, the state query without `SHELLY_2`), Bruno `api/wifi
  relay/Create WLAN relay.bru` (the commented `SHELLY_2` removed), `api/shelly/folder.bru` (names `WlanRelaisType` and
  `WifiRelayType` apart). ADR 0011, `ddd-overview.md` and skill `backend-testing` did not name the enum's state
  fields – unchanged.
- **Example data:** `172.28.10.12` is now `SHELLY_1` in `data/seed.mjs` and `data/users.sql`; `data/seed.test.mjs`
  expects it, and its conflict test uses `SHELLY_1` at `.10`.
- **Tests:** `WifiRelayClientTest` – the type tests take the state URL from the test (`@CsvSource` per type), without
  `SHELLY_2` (22 tests); `WifiRelayTypeTest` – without `SHELLY_2` and without the state test (2); `WifiRelayAcceptanceTest`
  – `SHELLY_1` instead of `SHELLY_2`. `mvn -q test` (Docker running): **842 tests, 0 failures, 0 errors, 0 skipped** in
  100 classes (849 before: 3 client and 4 type cases fewer). `node --test core-pos/data/seed.test.mjs`: 9 passed.
- **Contract for the portal:** paths and fields unchanged; `type` is `SHELLY_1` or `SHELLY_1_GEN3` only.
- **For the deploy:** as above. A database seeded before keeps its relay at `172.28.10.12` with the old type (the
  development database has none of type `SHELLY_2`, pkrantz); a row with `SHELLY_2` would no longer be readable.
- Open questions: none.

### Fix after the review

- **Finding 1** – `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/rest/client/WifiRelayClientTest.java`:
  the members are in their sections again. The `@AfterEach` method `stopRelay()` now comes before `// getState`.
  `givenClosedPort()` moved to `// given`, and `expectRequests(…)` and `expectEndedByTheReadTimeout(…)` to `// then`.
  `respond(…)` is now an instance method at the end of `// helper`, so a rearrange that puts static methods first does
  not pull it back to the top. The tests themselves are unchanged.
- **Finding 4** – the lines added by this task are re-wrapped at 120:
  - `domain/wifi_relay/README.md` (WR-6 "Enforced in");
  - `docs/adr/0011-device-calls-through-rest-clients.md` (the settings and the transaction bullets);
  - `infrastructure/shelly-mock/README.md` (the paragraph with the example relays);
  - `.agents/skills/backend-use-case/SKILL.md` (the "protocol" and "settings" bullets of "Client"; the `restClient`
    line of the example is now wrapped as a call chain);
  - `.agents/skills/backend-testing/SKILL.md` (the "built with `new`" bullet of "Client");
  - `schaffbar-backend/AGENTS.md` (the `rest/client/` line of the tree, 121 characters, found on the way).

  A check of all lines this task added to these files finds none over 120 except table rows. Long lines that were
  there before this task are left as they are.
- **Tests:** `mvn -q test` (Docker running): **842 tests, 0 failures, 0 errors, 0 skipped** in 100 classes.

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

**API layer**

- `shared/models/wifi-relay-state.ts` – new enum `WifiRelayState` (`ON`, `OFF`, `UNREACHABLE`).
- `shared/api/wifi-relays/wifi-relay.api-model.ts` – `wifiRelayStateSchema` / `WifiRelayStateApiModel` (`state`,
  `queriedAt`), `wifiRelayConnectionTestSchema` / `WifiRelayConnectionTestApiModel` (`state`,
  `responseTimeInMillis` `.nullable()`, `testedAt`).
- `shared/api/wifi-relays/wifi-relays.api-service.ts` – `wifiRelayStateResource(id)` (`GET /wifi-relays/{wifiRelayId}/state`)
  and `wifiRelayConnectionTestResource(id)` (`GET /wifi-relays/{wifiRelayId}/connection-test`), both `httpResource` with
  `parseWith`.
- **How the test is built (the hint's choice):** a resource, as the contract row "Portal API" says for displayed data –
  the store passes it an id getter that returns `null` until the first click (`isConnectionTestRequested` in the store
  state), so no request is sent before; every further test is `reload()`. A saved edit sets the flag back to `false`,
  which puts the resource back to idle and removes the result. Why a resource and not a one-off observable: the result
  is shown on the page until the next test (skill `portal-api`: "If you are unsure → it is displayed data →
  resource"), the store maps it in `withComputed` like every other resource, and errors and loading come from the
  resource itself. No `mutation()`, no success snackbar; a `200` with `UNREACHABLE` is a result.

**Feature `wifi-relays/`**

- `wifi-relay.model.ts` – `wifiRelayStateUrl(type, ipAddress)` (WR-4, next to `wifiRelayCommands`),
  `wifiRelayOutput(type)` (`relay` for Shelly 1 / 2, `switch` for Shelly 1 Gen3 – "Relais 0" / "Schalter 0"), the
  models `WifiRelayStateReading`, `WifiRelayConnectionTest`, `WifiRelayCurrentState`, and
  `currentWifiRelayState(reading, test)` – the answer the backend asked for last (question 3 (a)).
- `wifi-relay.mapper.ts` – `toWifiRelayStateReading`, `toWifiRelayConnectionTest`.
- `pages/wifi-relay-detail/wifi-relay-detail.store.ts` – state resource (loads with the relay), test resource (on
  click), computed `currentWifiRelayState`, `isQueryingWifiRelayState`, `hasWifiRelayStateLoadError`,
  `wifiRelayConnectionTest`, `isTestingWifiRelayConnection`; `reloadWifiRelayState()`, `testWifiRelayConnection()`
  (ignored while a test runs); `reloadWifiRelay()` also asks the state again (not the test); `updateWifiRelay` also
  asks the state again and removes the test result. `isLoading` / `hasLoadError` stay for the relay only.
- `pages/wifi-relay-detail/wifi-relay-detail.component.*` – header button „Verbindung testen“ (outlined, icon
  `monitor_heart` – the classic Material Icons have no plain pulse line like the artboard's; while running: disabled,
  small spinner, „Wird getestet …“, `aria-busy`), between „Bearbeiten“ and the reload icon; in `.detail-layout`: the
  banner (when there is one), the card „Aktueller Zustand“, the card „Einstellungen“. The page maps both ViewModels
  (`toWifiRelayConnectionTestBannerViewModel`, `toWifiRelayStateCardViewModel`), including when the hint below an
  `UNREACHABLE` tile shows (not while the offline banner is shown).
- `components/wifi-relay-state-card/` (new, dumb) – `h2`, time line „Live abgefragt um HH:mm“, „Neu abfragen“ /
  „Wird abgefragt …“, the tile (power icon, „WLAN-Relais“, value and sub line in the colours of the contract), the first
  query („Wird abgefragt …“ with spinner, no sub line, no time line), the red line `shared.errors.loadFailed` instead of
  the tile, the hint for `UNREACHABLE`. The tile is half the card wide, where the artboard puts the tile „Werkzeug“ next
  to it.
- `components/wifi-relay-connection-test-banner/` (new, dumb) – testing (`--info-soft`, `role="status"`, spinner),
  online (`--accent-soft`, `role="status"`, check icon, „Online · antwortet in {{ms}} ms · getestet um HH:mm“), offline
  (`--danger-soft`, `role="alert"`, heading, the three steps with the IP in `mono`, „Erneut testen“ as `nav-button`
  with the refresh icon).
- `components/wifi-relay-commands/` – new input `withState` (default `false`): the third line „Zustand:“ with
  `wifiRelayStateUrl`; only `components/wifi-relay-settings/` sets it, so both dialogs keep „Ein“ / „Aus“.

**Translations** (`public/i18n/de.json`, `en.json`) – `wifiRelays.pages.wifiRelayDetails.actions.testConnection` /
`testingConnection`, `…wifiRelayDetails.state.*` (title, time line, query buttons, tile, states, sub lines, hint),
`…wifiRelayDetails.connectionTest.*` (testing, online, offline with the steps and „Erneut testen“),
`wifiRelays.shared.commands.state` („Zustand“). German texts as in the contract. No new error code.

### Decisions

In `src/app/wifi-relays/README.md` (dated 2026-12-25, issue #50 – the day the answers were given):

- "The whole feature": the sentence on #50 replaced – „Aktueller Zustand“ and „Verbindung testen“ are there now.
- "Relay detail": "Commands only „Ein“ and „Aus“" replaced by "Commands with the line „Zustand“" (both dates); new:
  the layout and what is left out in #50 (with the reason for the effect line), when the state is asked and how its
  errors show, the time line and the first query (question 4), the tile following every test (question 3), an answer
  that is not a state shown as „Antwortet nicht“ (question 2), how long the test result stays.
- No rule the portal checks for the backend – nothing in the aggregate README.
- `docs/prototype/` not changed (Scope, "Docs").

### Tests

- `wifi-relay.model.spec.ts` (+8) – `wifiRelayStateUrl` per type, `wifiRelayOutput`, `currentWifiRelayState` (nothing,
  query only, a later test with an answer and with `UNREACHABLE`, a later query over an earlier test, a test without a
  query answer).
- `wifi-relay.mapper.spec.ts` (+3) – both mappers, `null` response time.
- `wifi-relay-detail.store.spec.ts` (rewritten, 20) – relay and state loaded together; the relay shown while the state
  is open (`isLoading` false); reload asks relay and state but no test; „Neu abfragen“ keeps the last state while asking;
  a failed state request (`500`, schema) stays out of `hasLoadError`; the test: no request before the click, its state
  becomes the current state, `UNREACHABLE` with `null`, a second test, no second request while one runs, the result
  survives a new query, a failed test request shows no result; the edit asks the state again and removes the result,
  a test after it works; 404, 500 and schema error of the relay.
- `wifi-relay-detail.component.spec.ts` (+13) – the order banner / state card / settings card; the state card's
  ViewModel (answer, first query, error, the hint with and without an offline banner, during a retest); „Neu
  abfragen“; the header button (text, click, running state); banner ViewModels (none, testing, online, offline with
  IP); „Erneut testen“.
- `wifi-relay-state-card.component.spec.ts` (new, 10), `wifi-relay-connection-test-banner.component.spec.ts` (new, 5),
  `wifi-relay-commands.component.spec.ts` (+1, and the dialogs' case without „Zustand“), `wifi-relay-settings.component.spec.ts`
  (`withState` set).
- `npm run check` (lint, Prettier, spec types, all tests, build): **passed – 140 test files, 926 tests, 0 failures**;
  build without warnings.

### For the browser check

Detail page `/wifi-relays/<id>` of an existing relay; simulate with `route.fulfill` (nothing is written):

- **States of the card** – `GET …/api/v1/wifi-relays/<id>/state` → `200` `{ "state": "ON", "queriedAt": "<now>" }`
  (tile „Eingeschaltet“ in `--info`, sub line „Schalter 0 · Strom an“ for `SHELLY_1_GEN3`, „Relais 0 · …“ for
  `SHELLY_1` / `SHELLY_2`), `"OFF"` („Ausgeschaltet“ in `--text-2`), `"UNREACHABLE"` („Antwortet nicht“ in `--danger`,
  „Zustand unbekannt“, the hint below the tile); the time line „Live abgefragt um HH:mm“ in local time.
- **First query** – delay the state answer: the page and the header appear at once without the progress bar, the tile
  says „Wird abgefragt …“ with a spinner, no time line, „Neu abfragen“ disabled with „Wird abgefragt …“.
- **Later query** – „Neu abfragen“ with a delayed answer: the tile keeps the last state, only the button changes;
  also the reload icon in the header (relay and state asked again, the banner stays).
- **State error** – `500` on `/state`: snackbar, the red line „Die Daten konnten nicht geladen werden.“ in the card
  instead of the tile, the page itself without its red line, „Neu abfragen“ enabled.
- **Test** – `GET …/<id>/connection-test`, delayed: button disabled „Wird getestet …“ with spinner, the info banner
  above the cards. `{ "state": "OFF", "responseTimeInMillis": 38, "testedAt": "<now>" }` → green banner „Online ·
  antwortet in 38 ms · getestet um HH:mm“, the tile turns to „Ausgeschaltet“ and the time line to the test's time;
  `"responseTimeInMillis": 0` → „0 ms“. `{ "state": "UNREACHABLE", "responseTimeInMillis": null, … }` → red banner with
  the three steps (the relay's IP in mono) and „Erneut testen“ (runs the test again), the tile „Antwortet nicht“ and
  no hint below it. Then „Neu abfragen“ with `ON` → the tile changes, the banner stays with its time.
- **Test request fails** – `500` on `/connection-test`: snackbar only, no banner.
- **After an edit** – the edit dialog must not be saved against the database: simulate `PUT …/wifi-relays/<id>` →
  `204` (and the following `GET …/<id>` with the changed relay): the banner is gone, the state is asked again.
- **Card „Einstellungen“** – the third line „Zustand:“ (`http://<IP>/rpc/Switch.GetStatus?id=0` or
  `http://<IP>/relay/0`); the dialogs „WLAN-Relais hinzufügen“ / „bearbeiten“ show only „Ein“ / „Aus“.
- **Unknown id** – the not-found card as before; the state request also answers `404`, so the error snackbar opens
  twice with the same text (the second replaces the first).
- Read-only against the mocks: only if a relay at `172.28.10.10` … `.12` already exists in the database.
- Desktop only; dark mode for the soft banner colours if the check covers it.

### Deviations, not done, open questions

- **Deviations:** none from the contract. Two points the contract does not settle, decided within it and recorded in
  the README:
  - The tile shows the answer the backend asked for last, by its `queriedAt` / `testedAt`. A test that answers after
    a failed state request therefore shows its state in the tile instead of the red line (the row "The test and the
    tile" wins); a state request that fails after a test answer shows the test's state with its time, plus the
    snackbar.
  - During the new query after a saved edit the tile keeps the last state (of the old address) until the answer comes
    – as the contract says for every later query; the time line names when it was asked. If the maintainer wants the
    first-query look („Wird abgefragt …“) after an edit instead, it is a small change in the store.
    - Decision pkrantz (in the chat, 26.12.2026): „ja, „Wird abgefragt …“ nach Bearbeitung“ – after a saved edit the
      tile shows the first-query look („Wird abgefragt …“ with a small spinner, no sub line, the time line waits for
      the answer) instead of the state of the old address; the contract row "After a saved edit" applies this too.
- **Not done:** no browser check (next role). The header icon of the test is `monitor_heart` (nearest Material Icon
  to the artboard's pulse line).
- **Open questions:** none.

### Fix after the maintainer's decision

Decision of 26.12.2026 on the second point of "Deviations" (after a saved edit the first-query look).

- `schaffbar-portal/src/app/wifi-relays/pages/wifi-relay-detail/wifi-relay-detail.store.ts` – `updateWifiRelay`'s
  `onSuccess` empties the state resource (`set(undefined)`) before it reloads it, so during the new query the store
  has no state: `currentWifiRelayState` is `null` (the test result is removed as before) and `isQueryingWifiRelayState`
  is `true`. The card then shows its first-query look – „Wird abgefragt …“ with a small spinner, no sub line, no time
  line – until the answer for the new address comes. This also works when the last state query had failed. „Neu
  abfragen“ and the reload icon still keep the last state while they ask.
- `…/wifi-relay-detail.store.spec.ts` – the edit test now checks that the old state is gone and the query runs before
  the answer is flushed (without the change this test fails); new test: the state is asked anew after an edit that
  follows a failed state query (21 tests).
- `schaffbar-portal/src/app/wifi-relays/README.md` – new entry "After a saved edit the card asks as on opening"
  (2026-12-26, issue #50) under "Relay detail".
- **Changes what the user sees:** yes – after a saved edit the tile shows „Wird abgefragt …“ instead of the old
  address's state, as decided. For the browser check: simulate `PUT …/wifi-relays/<id>` → `204` with a delayed `GET
  …/<id>/state`; the tile must show „Wird abgefragt …“ without a time line until the state answers.
- `npm run check`: **passed – 140 test files, 927 tests, 0 failures**; build without warnings.

### Fix after the browser check

Scope block "Change of 26.12.2026 (question 11, section 4)": two relay types only (question 11) and finding 2 of
section 4 (decision pkrantz, 26.12.2026). Finding 1 needs no portal change (decision: the contract row was corrected).
All paths below `schaffbar-portal/`.

- **Two types** (question 11):
  - `src/app/shared/models/wifi-relay-type.ts` – without `Shelly2`. Both dialogs build their type options from the enum
    (`Object.values(WifiRelayType)`), so they offer „Shelly 1“ and „Shelly 1 Gen3“ without a change of their own.
  - `src/app/wifi-relays/wifi-relay.model.ts` – `COMMAND_TEMPLATES` and the state queries without `Shelly2`. The
    comment no longer says the state URL is WR-4; it names `WifiRelayClient` of the backend.
  - `public/i18n/de.json`, `en.json` – `wifiRelays.types.SHELLY_2` removed. `tools.wlanRelaisTypes.SHELLY_2` of the
    tool stays.
  - Specs: `wifi-relay.model.spec.ts` (the `Shelly2` cases removed), `wifi-relay.mapper.spec.ts`,
    `wifi-relays.store.spec.ts`, `wifi-relay-commands`, `wifi-relay-list`, `update-wifi-relay-form` (`SHELLY_1`
    instead of `SHELLY_2`), `new-wifi-relay-form` ("should offer the two types in their order", and the create
    command with `SHELLY_1`).
- **Finding 2** – `src/app/wifi-relays/pages/wifi-relay-detail/wifi-relay-detail.component.ts` (`toWifiRelayStateCardViewModel`):
  the hint below an „Antwortet nicht“ tile is now also hidden while a test runs, not only while the offline banner is
  shown. Spec: the "offline result" test is split, and the new "should hide the explanation while a test runs" checks it.
- `src/app/wifi-relays/README.md` – the line „Zustand“ names only Shelly 1 / Shelly 1 Gen3. New entry "The hint below
  „Antwortet nicht“" (2026-12-25; hidden during a test since 2026-12-26).
- **Changes what the user sees:** yes. The type list of both dialogs no longer offers „Shelly 2“. During a test the
  hint below an „Antwortet nicht“ tile stays hidden: the card no longer grows and shrinks. For a new browser check:
  open the dialog's type list, and run „Verbindung testen“ while the offline banner is shown (delayed `/connection-test`).
- `npm run check`: **passed – 140 test files, 928 tests, 0 failures**; build without warnings.

### Fix after the review

Findings 2 and 3 of section 5, the portal ones. Findings 1 and 4 concern the backend and the docs, not the portal.
Paths below `schaffbar-portal/` unless they start with `.agents/`.

- **Finding 2** (decision pkrantz, 26.12.2026: all four places use one global class):
  - `src/styles.scss` – new global class `.button-spinner` after `.nav-button`: `inline-block`, `margin-right: 8px`,
    `vertical-align: middle`, `progress-spinner-overrides` with `currentColor`.
  - The local copies are removed from `src/app/wifi-relays/pages/wifi-relay-detail/wifi-relay-detail.component.scss`,
    `src/app/wifi-relays/components/wifi-relay-state-card/wifi-relay-state-card.component.scss`,
    `src/app/users/components/check-in-dialog/check-in-dialog-modal.component.scss` and
    `src/app/users/components/check-out-dialog/check-out-dialog-modal.component.scss`. The templates keep
    `class="button-spinner"`. The `@use '@angular/material'` of the three files that no longer need it is removed; the
    state card keeps it for the tile's spinner.
  - `.agents/skills/portal-design/SKILL.md` – the convention is now recorded in the skill: `button-spinner` in the
    table "Global classes", and named in "Loading and errors" (the spinner in a button).
- **Finding 3** – `src/app/wifi-relays/wifi-relay.model.spec.ts`: `describe('wifiRelayStateUrl (WR-4)')` renamed to
  `describe('wifiRelayStateUrl')`. The portal function reproduces the URL that `WifiRelayClient` asks, and that is no
  rule of the portal.
- **Changes what the user sees:** no. The global class has the same rules as the four copies; the spinners in
  „Einchecken“, „Auschecken“, „Verbindung testen“ and „Neu abfragen“ look as before (not looked at in the browser).
- `npm run check`: **passed – 140 test files, 928 tests, 0 failures**; build without warnings.

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

Checked on 26.12.2026 with the dev server (`localhost:4200`, started for the check and stopped afterwards) and the local
backend (`127.0.0.1:5000`). Desktop 1440 × 1000, light mode; the banners and the tile also in dark mode
(`color-scheme: dark` on `html`). In every Playwright call that navigated, `unrouteAll` came first and every request
other than `GET` to the backend was aborted or answered by the check. The one write the page sends (the `PUT` of the
edit dialog) was answered with `204` by the check and never reached the backend. Afterwards `GET …/wifi-relays/28cd9ac9-…`
still returned `socketName` `Socket-1`. The development database has three relays at the mock addresses
`172.28.10.10` – `.12`, all `SHELLY_1_GEN3`. Through the real backend they answered `ON` / `OFF` from the mocks; the
relays were only asked, never switched. Screenshots are in `/tmp/claude-1000/s/487094985208/scratchpad/`, named below.

### Looked at

- **Real data, no simulation:** relay `172.28.10.10` (`01-real-on-gen3.png`) shows the tile „Eingeschaltet“,
  „Schalter 0 · Strom an“ and „Live abgefragt um HH:mm“. Relay `172.28.10.11` with a real „Verbindung testen“ against
  `shelly-2` (`21-real-mock-test.png`) shows „Online · antwortet in 3 ms · getestet um HH:mm“, and the tile follows the
  test („Ausgeschaltet“). No sideways scrolling.
- **States of the card**, with `GET …/state` answered by the check:
  - `OFF` with `SHELLY_1_GEN3` (`02-off-gen3.png`): „Ausgeschaltet“, „Schalter 0 · Strom aus“.
  - `UNREACHABLE` (`03-unreachable-gen3.png`): „Antwortet nicht“, „Zustand unbekannt“, and the hint below the tile.
  - `ON` with the relay's type changed to `SHELLY_1` in its `GET` (`04-on-shelly1.png`): „Relais 0 · Strom an“, the
    command lines `…/relay/0?turn=on|off` and „Zustand:“ `http://172.28.10.10/relay/0`.
  - `OFF` with `SHELLY_2` (`05-off-shelly2.png`): „Relais 0 · Strom aus“.
  - Colours measured against the tokens. The value and the icon of the tile are `--info` (`ON`), `--text-2` (`OFF`)
    and `--danger` (`UNREACHABLE`).
- **First query**, with `/state` delayed by 6 s (`06-first-query.png`): the header and the card „Einstellungen“ appear
  at once, without the progress bar and without the page's red line. The tile says „Wird abgefragt …“ with a spinner
  and no sub line, there is no time line, and „Neu abfragen“ is disabled with a spinner and „Wird abgefragt …“.
- **Later query**: „Neu abfragen“ with `/state` delayed and answering `ON` after `OFF` (`07-later-query.png`). During
  the query the tile keeps „Ausgeschaltet“ and only the button changes; then the tile shows „Eingeschaltet“ and the
  time line updates. The reload icon of the header was checked with the offline banner on the page: relay and state
  were asked again, the tile kept its state while asking, then changed, and the banner stayed with its own time.
- **State error**, `/state` → `500` (`08-state-500.png`): the snackbar „Die Daten konnten nicht geladen werden.“ and
  the same red line in the card instead of the tile. The page has no red line of its own and no progress bar, and
  „Neu abfragen“ stays enabled. A later answer `ON` brings the tile back. With a `/state` answer that does not match
  the schema (`state: "MAYBE"`) the card shows the red line, and the console logs the zod path of
  `GET /wifi-relays/{wifiRelayId}/state`. There is no snackbar (see finding 1).
- **Test**, `/connection-test` delayed by 3 s (`09-testing.png`): the button is disabled with a spinner, says
  „Wird getestet …“ and has `aria-busy="true"`. The banner has `--info-soft`, `role="status"` and a spinner, and reads
  „**Verbindung wird getestet …** Das Relais wird nur angefragt, nicht geschaltet.“ It sits in the column above the
  card „Aktueller Zustand“ and is as wide as the cards (both 800 px, measured).
- **Test results**:
  - `OFF`, 38 ms (`10-online.png`): banner `--accent-soft`, `role="status"`, check icon, „Online · antwortet in 38 ms
    · getestet um HH:mm“ (the time of `testedAt`). The tile turns to „Ausgeschaltet“ and the time line to the test's
    time. No success snackbar.
  - `0` ms: „antwortet in 0 ms“.
  - `UNREACHABLE` with `null` (`11-offline.png`): banner `--danger-soft`, `role="alert"`, heading „Antwortet nicht ·
    getestet um HH:mm“, then the three steps as an `ol`, with the IP `172.28.10.10` in `mono` (JetBrains Mono). There
    is no effect line, and „Erneut testen“ is a `nav-button` with the refresh icon. The tile shows „Antwortet nicht“,
    without the hint below it.
  - „Erneut testen“ sends the test again (two test requests counted).
  - „Neu abfragen“ with `ON` after the offline result (`12-offline-then-query-on.png`): the tile and the time line
    change, and the banner stays with its own time.
- **Test request fails**, `/connection-test` → `500` (`13-test-500.png`): the snackbar only, no banner, and the button
  is enabled again with its text. The tile is unchanged.
- **After an edit**: first an online banner, then the dialog „WLAN-Relais bearbeiten“ (`14-edit-dialog.png`) shows only
  „Ein:“ / „Aus:“. The socket name was changed, the `PUT` answered `204` by the check, the following relay `GET`
  answered with the changed relay, and `/state` delayed by 4 s. Result (`15-after-edit-querying.png`): the dialog
  closes, the snackbar says „WLAN-Relais 172.28.10.10 gespeichert“, the header shows `Socket-1b`, and the banner is
  gone. The card shows the first-query look („Wird abgefragt …“ with spinner, no sub line, no time line), as decided on
  26.12.2026. Then the new state and time appear.
- **Dialog „WLAN-Relais hinzufügen“** on the list (`16-add-dialog.png`): only „Ein:“ / „Aus:“ with `<IP-Adresse>`.
- **Unknown id** `00000000-0000-4000-8000-000000000000`, real `404`s from the backend (`17-not-found.png`): the card
  „WLAN-Relais nicht gefunden“ with „Zu den WLAN-Relais“ and only the breadcrumb. There is no state card and no test
  button, and one snackbar „Der Eintrag existiert nicht (mehr).“ is visible.
- **Dark mode**: testing (`18-dark-testing.png`), online (`19-dark-online.png`) and offline (`20-dark-offline.png`).
  The soft banner colours, the tile colours and the `mono` IP are readable.
- **Header**: „Bearbeiten“ and „Verbindung testen“ (both outlined), then the reload icon. The card „Einstellungen“
  shows the third line „Zustand:“ with `http://<IP>/rpc/Switch.GetStatus?id=0` for Gen3.
- **Console**: no Angular error and no zod error. The only errors are the network errors of the simulated `500`s and
  the real `404`s, and the zod log of the deliberately wrong `/state` answer. All texts on screen are German, with no
  translation keys. No sideways scrolling in any state.

### Findings

1. **should**: detail page, state request with a body that does not match the schema, 1440. The card shows its red
   line as the contract asks, but no snackbar appears. The contract row "Loading and errors of the state" names
   "a zod error" among the failures that show the interceptor's snackbar. In the portal no zod error shows a snackbar:
   the error interceptor sees only HTTP errors, and `parseWith` logs and puts the resource into its error state (skill
   `portal-api`, "Errors from the backend" and "Queries"). Every other page behaves the same. The page follows the
   skill, and the visible part of the row holds: red line in the card, page without red line, „Neu abfragen“ enabled.
   Proposal: correct the wording of the contract row, not the code. No screenshot (the same view as `08-state-500.png`
   without the snackbar).
   - Decision pkrantz (in the chat, 26.12.2026): „ja, beide Empfehlungen“ – the contract row "Loading and errors of the
     state" is corrected (a zod error shows the red line in the card, no snackbar, as skill `portal-api` says); no
     change of the code.
   - State: not fixed – the code stays (decision pkrantz, 26.12.2026); the contract row "Loading and errors of the
     state" was corrected by the role spec, called again, 26.12.2026.
2. **should** (optional, the contract allows it): detail page, „Verbindung testen“ while an offline result is shown,
   1440 (`18-dark-testing.png`). During the new test the offline banner gives way to the testing banner. The tile still
   shows „Antwortet nicht“, so the hint „Ob das Relais ein- oder ausgeschaltet ist, …“ appears below it for the length
   of the test and disappears again with the next result. The card grows by about two lines and shrinks again. This is
   exactly what the contract row "Card „Aktueller Zustand“" says ("while it shows `UNREACHABLE` and no offline test
   result is shown"). Showing it during a running test is only an unrest in the layout. If the maintainer wants it
   calm, the hint could also stay hidden while a test runs.
   - Decision pkrantz (in the chat, 26.12.2026): „ja, beide Empfehlungen“ – the hint below the tile stays hidden while
     a test runs; the role portal fixes it.
   - State: fixed (role portal, called again, 26.12.2026 – "Fix after the browser check" in section 3)

No **must** finding.

Out of date, not a finding: the artboard `WifiRelayDetail` still shows „Live abgefragt beim Öffnen, 15:40“, the tile
„Werkzeug“, the effect line of the offline banner, and a tile that only follows an offline result. The feature README
(2026-12-25 / 2026-12-26, issue #50) decides otherwise, and the page follows it. Carrying it into the artboard is left
to the maintainer (Scope, "Docs").

### Not checked

- The phone: deferred (skill `portal-design`, "Phone", issue #9).
- A real unreachable relay through the backend (stopping `shelly-3` would change the environment). „Antwortet nicht“
  was simulated with `route.fulfill`.
- Relays of type `SHELLY_1` / `SHELLY_2` against the mocks: the database has only `SHELLY_1_GEN3`. The types were
  simulated in the relay's `GET`.
- No response at all from the backend (`serverUnreachable`) for `/state` and `/connection-test`. The `500` was checked
  instead.
- A non-UUID id in the address (`400`). The contract does not describe it for the page.
- The `404` snackbar opening twice (portal report, "Unknown id"): only one snackbar was visible after loading. Whether
  a second one replaced the first was not observed.

## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

Reviewed on 26.12.2026: `git diff e31dfc8` (no commits since the base, everything is in the working tree; 72 files)
and `git status` for the new files. I read every changed and new file of the backend (code, tests, ArchUnit,
`ViewBuilder`, `application.yaml`, `pom.xml`, the aggregate README, Bruno, example data, `ddd-overview.md`), the
four backend skills, ADR 0011 and its row, both `AGENTS.md` files and the mock README. On the portal side I read
the API layer, the model, the mapper, the store, the detail page, both new components with their scss, the
commands and settings components, de/en, the feature README and the specs. I checked them against section 1, the
skills `backend-{aggregate,use-case,rest-api,testing}` and `portal-{api,feature,component,design,testing}`, and
then against the claims in sections 2–4.

What holds:

- Every row of "Contract": paths, DTOs, `200` / `404` / `400`, the state URL and field per type, the `switch`
  without `default` to one private method per type, the shared `askState`, both timeouts set as they are, no
  redirect, `System.nanoTime()`, the `info` log, `SHELLY_2` gone in backend, portal and data (the tool's
  `WlanRelaisType` unchanged), ArchUnit and skills changed in the same step, no number of seconds in any
  document (only `application.yaml`, plus the tests' own values).
- Boot 4.2.0's `RestClientAutoConfiguration.restClientBuilder` is `@Scope("prototype")` – I checked it in the jar.
- The test counts in section 2 match the code: client 22, read facade 8, controller +11, type 2.
- I did not run `mvn -q test` or `npm run check`, because no finding depends on them.

Findings (no **must**, four **should**):

1. **should** – `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/rest/client/WifiRelayClientTest.java`
   lines 46–67 and 312–336. Rule: skill `backend-testing`, "Structure of a test", last bullet: the `given…` methods go
   under `// given`, the `expect…` methods under `// then`, the rest under `// helper`. In this file the sections
   do not hold what their headers say:
   - `respond(…)` stands above the first section.
   - `// getState` starts with the `@AfterEach` `stopRelay()`.
   - `// then` holds `givenClosedPort()`.
   - `// helper` holds `expectRequests(…)` and `expectEndedByTheReadTimeout(…)`.

   Change: move each method into its section, `stopRelay()` before `// getState`, and make `respond` an instance
   method in `// helper` so the rearrange (static methods first) does not pull it back to the top. State: open.
   - State: fixed (role backend, called again, 26.12.2026 – "Fix after the review" in section 2)
2. **should** – `schaffbar-portal/src/app/wifi-relays/pages/wifi-relay-detail/wifi-relay-detail.component.scss`
   lines 19–30 and `…/components/wifi-relay-state-card/wifi-relay-state-card.component.scss` lines 25–36. Rule:
   skill `portal-design`, "Material": a look that several components need becomes a global class (`danger-button`,
   `nav-button`). Both files copy `.button-spinner` (the `progress-spinner-overrides` with `currentColor`), so it now
   exists four times – also in `check-in-dialog-modal` and `check-out-dialog-modal`. Change: one global
   `.button-spinner` in `src/styles.scss` and remove the copies, at least the two new ones. State: open.
   - Decision pkrantz (in the chat, 26.12.2026): „alle vier Stellen auf globale Klasse umstellen“ – one global
     `.button-spinner` in `src/styles.scss`; the two new copies and the two in the check-in and check-out dialogs use it.
   - State: fixed (role portal, called again, 26.12.2026 – "Fix after the review" in section 3); beyond the finding
     the role added `button-spinner` to skill `portal-design` ("Global classes", "Loading and errors") – shown to
     pkrantz for his OK.
3. **should** – `schaffbar-portal/src/app/wifi-relays/wifi-relay.model.spec.ts` line 95, `describe('wifiRelayStateUrl
   (WR-4)')`. Since question 12, the state URL is no longer part of WR-4. WR-4 is "Enforced in: `WifiRelayType`" and
   covers protocol, path and on/off only. The state queries belong to `WifiRelayClient` (WR-5), and the model's own
   comment was changed accordingly (Scope, portal "Change of 26.12.2026"). The spec name was not changed. Change:
   drop "(WR-4)" from the name, or name WR-5. State: open.
   - State: fixed (role portal, called again, 26.12.2026 – "Fix after the review" in section 3)
4. **should** – `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/domain/wifi_relay/README.md` line 79
   (121 characters). Rule: skill `backend-aggregate`, "README": "lines wrap at 120 like the code". Lines added in
   this task were not re-wrapped in other files either:
   - `docs/adr/0011-device-calls-through-rest-clients.md` lines 25 and 30;
   - `infrastructure/shelly-mock/README.md` line 29;
   - `.agents/skills/backend-use-case/SKILL.md` lines 363 and 374;
   - `.agents/skills/backend-testing/SKILL.md` line 356.

   Change: re-wrap these lines at 120. State: open.
   - State: fixed (role backend, called again, 26.12.2026 – "Fix after the review" in section 2)

Not reviewed: the look in the browser (section 4 did that), `docs/prototype/` (not changed, as Scope says), and
whether the timing tests of `WifiRelayClientTest` stay stable on a loaded machine. Its read-timeout window is
readTimeout − 50 ms to + 500 ms.
