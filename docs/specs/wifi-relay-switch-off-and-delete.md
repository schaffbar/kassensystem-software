# Staff switch a WLAN relay off and delete it – also when it does not answer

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

- **Source:** issue #51 "WLAN-Relais ausschalten und löschen" (third sub-issue of #28 "WLAN-Relais als eigenes Feature
  (WifiRelay)", phase 1, step 3 of "Vorgehen"; #49 and #50 are merged, commits `f65468d` and `54fff57`, their finished
  specs `docs/specs/wifi-relays.md` and `docs/specs/wifi-relay-state-and-connection-test.md`); artboards `RelayRowMenu`
  (Tweak `assigned` = `false`), `WifiRelayDetail` (Tweaks `assigned` = `false`, `relay` = `on`),
  `RelaySwitchOffDialog` (Tweaks `assigned` = `false`; `state` = `confirm` / `noResponse`), `RelayRemoveDialog`
  (Tweaks `action` = `delete`; `state` = `confirm` / `noResponse`) – the six screenshots of the issue downloaded and
  looked at; they show what the artboard files say
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

A WLAN relay that is on can only be switched off at the relay itself today, and a relay that is no longer used cannot
be removed from the portal. Staff get „Relais ausschalten …“ on the detail page of a relay that is on, and „Relais
löschen …“ in the ⋯ menu of the list and in the danger zone of the detail page. Deleting switches the relay off first,
so nothing keeps its power for good; when the relay does not answer, staff try again or – having switched it off by
hand or pulled the plug – delete it anyway („Trotzdem löschen“, decided in #28).

### Today

**Backend** (`schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`)

- Aggregate `domain/wifi_relay/` (#49, #50): `WifiRelay` (type, IP address, socket name), `WifiRelayType` with two
  values – `SHELLY_1` (`http`, path `/relay/0?`, on `turn=on`, off `turn=off`) and `SHELLY_1_GEN3` (`http`,
  `/rpc/Switch.Set?`, `id=0&on=true`, `id=0&on=false`); nothing in the backend reads the path and the on/off commands
  of `WifiRelayType` yet (`/device/init` still sends those of the tool's `WlanRelaisType`, `web/device/DeviceApiModel`).
  `WifiRelayState` (`ON`, `OFF`, `UNREACHABLE`), `WifiRelayService` (`getWifiRelays`, `getWifiRelay`,
  `createWifiRelay`, `updateWifiRelay`), events `WIFI_RELAY_CREATED`, `WIFI_RELAY_UPDATED` (`shared/event/EventType`,
  `shared/event/payload/WifiRelayEventPayload`).
- Rules WR-1 … WR-6 in `domain/wifi_relay/README.md` – WR-4 „The protocol, the path and the on/off commands of a WLAN
  relay follow from its `WifiRelayType` – not stored per relay, not user-settable“ (Enforced in: `WifiRelayType`);
  WR-5 (state and test only ask, never switch); WR-6 (no connection within the connect timeout, no answer within the
  read timeout, an answer that is no state → `UNREACHABLE`). The #50 spec noted „the on/off commands stay in the enum
  until #51“. **Next free rule id: WR-7.**
- `rest/client/WifiRelayClient` (ADR 0011): one public method `getState(wifiRelay)` with a `switch` on the type to
  `getGen1State` / `getRpcState`, both through `askState(…)` (the `RestClient` with the connect and read timeout of
  `WifiRelayProperties`, no redirects, the response time, every failure as `WifiRelayAnswer.unreachable()` logged at
  `info`); `WifiRelayAnswer(state, responseTimeInMillis)` nested in the client.
- `domain/wifi_relay/web/WifiRelayController` (`/api/v1/wifi-relays`): `GET /`, `GET /{id}`, `GET /{id}/state`,
  `GET /{id}/connection-test`, `POST /`, `PUT /{id}`; `read_facade/WifiRelayReadFacade`; use cases
  `use_case/WifiRelayCreate`, `WifiRelayUpdate` (both only forward). No delete, no switching.
- Patterns to follow: `use_case/RfidReaderDelete` + `RfidReaderService.deleteRfidReader()` (event
  `RFID_READER_DELETED`, payload `id` only – every `…_DELETED` payload of the project has only the id);
  `shared/exception/RfidReaderHasToolAssignedException` (static factories per action); a use case's `process` is one
  `@Command` – a writing transaction (`shared/cqrs/Command`); `UseCaseArchitectureTest` does not demand that a use
  case calls a service command.
- ADR 0011: a client returns what the device answered, „what the answer means for the application is decided by its
  caller“; a device that does not answer is a result, not a fourth kind of error of ADR 0003. ADR 0002: every database
  change creates an event.
- Bruno `api/wifi relay/` (list, by id, create, update, state, connection test); `api/shelly/` has Gen1 on / off and
  `Switch.Set` requests straight to a mock.

**Shelly mock** (`infrastructure/shelly-mock/`, profile `dev`): `shelly-1` … `shelly-3` at `172.28.10.10` … `.12`,
each answers both APIs – Gen1 `GET /relay/0?turn=off` → `{"ison": false, …}`, RPC `GET /rpc/Switch.Set?id=0&on=false`
→ `{"was_on": …}`; `docker compose stop shelly-3` for a relay that does not answer. Its README says the backend
„switches nothing (WR-5)“.

**Portal** (`schaffbar-portal/src/app/`)

- `wifi-relays/pages/wifi-relay-list/` – header, search, table (type, IP address as link, socket name), rows open the
  detail page; no ⋯ column. `WifiRelaysStore` (root): `wifiRelays`, `reloadWifiRelays`, `createWifiRelay`.
- `wifi-relays/pages/wifi-relay-detail/` – header („Bearbeiten“, „Verbindung testen“, reload icon; no ⋯ menu), one
  column `.detail-layout`: test banner, card „Aktueller Zustand“ (`components/wifi-relay-state-card/`, „Neu abfragen“,
  tile), card „Einstellungen“; no danger zone. `WifiRelayDetailStore`: `_wifiRelayStateResource`,
  `currentWifiRelayState` (the newest of state reading and test), `reloadWifiRelayState()`, `updateWifiRelay`.
- `shared/api/wifi-relays/wifi-relays.api-service.ts` – no delete, no switching.
- The pattern for a dialog that waits for its own request: skill `portal-dialog`, "A dialog that waits for its
  request" (`users/components/check-in-dialog/`, `UserDetailStore.checkInUser` – result in the store state,
  `withoutErrorSnackbar()`, `problemCodeOf(error)` in `onError`, the generic „… hat nicht geklappt“ box for every
  other failure). Delete dialogs of one feature: `rfid-readers/components/delete-rfid-reader-dialog/`; list ⋯ menu with
  `schbar-row-menu`, detail danger zone `schbar-danger-zone` (`rfid-readers/pages/…`).
- `wifi-relays/README.md` – "The whole feature" (2026-12-25, #49): until a relay belongs to a tool (#28 step 4),
  everything that names a tool or the assignment is left out (badge „Nicht zugeordnet“, hints to the tab "Hardware",
  …); „The ⋯ menu, "Relais ausschalten …" and the danger zone come with #51“. Relay list: „The IP address is the link
  … so a row is reachable by keyboard while there is no ⋯ menu“.
- Skill `portal-design`, "Detail page": „every detail page that can delete its entity has [a danger zone], the ⋯ menu
  of the header offers the same“; a list's ⋯ menu offers delete in every state.

**Prototype** (`docs/prototype/`; checked against the artifact on 26.12.2026 before this task – skill `prototype-sync`,
"1. Check": artifact version `1798153231-8522` and the repository are equal, nothing to pull; the README's sync line
still names 25.12.2026, the date of that version):

- `RelayRowMenu` (`assigned` = `false`): „Details“, separator, „Relais löschen …“ (danger).
- `WifiRelayDetail` (`relay` = `on`, `assigned` = `false`): in the card „Aktueller Zustand“ next to „Neu abfragen“ the
  outlined button „Relais ausschalten …“ (power icon), only while the relay is on (`canSwitchOff: on && !inUse`); danger
  zone last: „Gefahrenzone“, „Entfernt das Relais aus dem System. Es wird vorher ausgeschaltet, damit nichts dauerhaft
  Strom behält.“, „Relais löschen …“ (outlined, danger). The header has no ⋯ menu. After a switch-off the artboard
  shows the tile as off.
- `RelaySwitchOffDialog` (`assigned` = `false`): `role="alertdialog"`, title „WLAN-Relais jetzt ausschalten?“, card
  (power icon in `--info`, „Shelly 1 · nicht zugeordnet“, IP in mono), „Was an dem Relais hängt, hat danach keinen
  Strom mehr.“, „Es wird nur das Relais geschaltet – keine Nutzung beginnt oder endet, nichts wird abgerechnet.“;
  `noResponse`: box (`--danger-soft`, `role="alert"`) „**Relais antwortet nicht – nichts ausgeschaltet**“, „Erneut
  versuchen – oder es am Einbauort von Hand ausschalten bzw. den Stecker ziehen.“; buttons „Abbrechen“ (`noResponse`:
  „Schließen“, focus) and the navy „Relais ausschalten“ / „Wird ausgeschaltet …“ (spinner, disabled, `aria-busy`) /
  „Erneut versuchen“.
- `RelayRemoveDialog` (`action` = `delete`): title „WLAN-Relais {{ip}} löschen?“, card (wifi icon, „Shelly 1 · nicht
  zugeordnet“, IP), „Das Relais wird zuerst ausgeschaltet, damit nichts dauerhaft Strom behält.“, „Danach sind Typ,
  IP-Adresse und Socket-Name gelöscht. Das Gerät selbst bleibt unverändert und kann jederzeit neu angelegt werden.“;
  `noResponse`: „**Relais antwortet nicht – nichts gelöscht**“, „Vielleicht ist es noch eingeschaltet. Erneut versuchen
  – oder es am Einbauort von Hand ausschalten bzw. den Stecker ziehen und dann trotzdem löschen.“; buttons „Abbrechen“
  (focus), in `noResponse` „Trotzdem löschen“ (outlined, danger), the red „Ausschalten & löschen“ / „Wird ausgeschaltet
  …“ / „Erneut versuchen“. „Trotzdem löschen“ closes at once – no „Wird ausgeschaltet …“ phase.
- Canvas note of the row (`canvas.json`, `n9`): „Trennen (Werkzeug) und Löschen (Details, Liste) schalten erst aus
  (T-18)“ – T-18 is an id of the prototype only, in no README.

**Decisions already made**

- #28 "Offene Fragen" (pkrantz, 14.12.2026): „Antwortet das Relais beim Ausschalten vor dem Entfernen nicht: Fehler im
  Dialog mit „Erneut versuchen“ oder bewusst „Trotzdem trennen“ / „Trotzdem löschen““.
- #51 "Offene Fragen" (pkrantz, 24.12.2026): switching off in phase 1 is not compared with the IP address of the tools'
  old relay fields – switching off a relay a tool still switches over `Tool.ipAddress` turns the tool off while its
  usage is billed on; accepted for phase 1, a rule blocks it from the switch-over on.
- #51 "Backend": the off command of the type (Gen1 `turn=off`, RPC `Switch.Set?id=0&on=false`) through the client of
  #50; deleting switches off first and does not delete when that fails – unless „trotzdem löschen“ is chosen; an event
  on delete; Bruno, the aggregate's `README.md`.
- WR-6 "Why" (2026-12-25): an answer that is not the expected one counts as no answer.

**Data** (read-only, 26.12.2026): `GET /api/v1/wifi-relays` → three relays `172.28.10.10`, `.11`, `.12` (the mocks),
all `SHELLY_1_GEN3`; `GET /api/v1/tools` → no tool has one of these addresses in its old fields (three tools with
`192.168.1.x`). Nothing references a `WifiRelay` (phase 1), so a delete needs no cleanup and no existing data can break
the new rules.

### Contract

| Decision | Settled |
| --- | --- |
| **Switch off** – `PUT /api/v1/wifi-relays/{wifiRelayId}/switch-off`, no body → `204`; `404` `RESOURCE_NOT_FOUND` / `resource: WIFI_RELAY` for an unknown id, before the relay is asked; `400` for an id that is not a UUID; the relay does not confirm → `409` `WIFI_RELAY_NOT_SWITCHED_OFF` | decided – skill `backend-rest-api`, "Paths and methods" („an action without values: `PUT /{id}/<verb>`, no body“), a command answers `204`; existence first (skill `backend-use-case`); the `409`: question 1 (a), pkrantz, 26.12.2026 |
| **Delete** – `DELETE /api/v1/wifi-relays/{wifiRelayId}` → `204`; `404` / `400` as above; „Trotzdem löschen“ is `DELETE /api/v1/wifi-relays/{wifiRelayId}?force=true` (`@RequestParam(defaultValue = "false") boolean force`) – without the parameter (or `force=false`) the relay is switched off first; without force and the relay does not confirm → `409` `WIFI_RELAY_NOT_SWITCHED_OFF`, nothing deleted | decided – skill `backend-rest-api` („delete: `DELETE /{id}`“); the force: question 2 (a) with `force`, pkrantz, 26.12.2026; the `409`: question 1 (a) |
| **WR-7** – „A WLAN relay is switched off with the off command of its type and counts as switched off only when it confirms it“ – **condition:** one `GET <protocol>://<ipAddress><path><offCommand>` – `SHELLY_1` `http://<ip>/relay/0?turn=off`, `SHELLY_1_GEN3` `http://<ip>/rpc/Switch.Set?id=0&on=false` –, no body, no redirect followed, with the connect and read timeouts of WR-6; **confirmed** when the relay answers `2xx` with JSON and – `SHELLY_1`: the boolean `ison` is `false`; `SHELLY_1_GEN3`: the boolean `was_on` is there (either value); everything else – no connection within the connect timeout, no complete answer within the read timeout, an error status, a body that is not JSON or lacks the field, `ison` = `true` – is **not switched off**, the reason logged at `info` with relay id and IP address; the backend does not ask the state first (the off command is harmless on a relay that is off, and a query first would double the wait); **checked:** on „Relais ausschalten“ and before every delete without force (WR-8); **existing data:** none; **where it lives:** `WifiRelayClient.switchOff(wifiRelay)` – a `switch` on the type to one private method per type (Gen1, RPC) that knows how its answer confirms, the request, timeouts and failures shared with `askState` – and the use case `WifiRelaySwitchOff`, which turns "not switched off" into `WifiRelayNotSwitchedOffException` (`409`); the URL is built from `WifiRelayType` (`protocol`, `path`, `offCommand` – row "Where the off URL comes from"); **devices:** none | decided – issue #51 "Backend" (the off command of the type, the client of #50); the confirmation as WR-6's "Why" (2026-12-25: an answer that is not the expected one counts as no answer); one private method per type as #50 question 12 (pkrantz, 26.12.2026); the exception: question 1 (a), the URL: question 3 (a), both pkrantz, 26.12.2026; the next free id of the README |
| **WR-7 "Why"** below the rule: „Phase 1: switching off is not compared with the tools' old relay fields (`Tool.ipAddress`) – switching off a relay that a tool still switches over them cuts the tool's power while its usage is billed on; accepted until the tool switches over to the WLAN relay, where a rule blocks it (decided 2026-12-24, issue #51). Only a confirmed off counts – an answer that is not the expected one is no answer, as for WR-6 (decided 2026-12-26, issue #51).“ – the accepted risk covers the switch-off before a delete too: it is the same command | decided – issue #51 "Offene Fragen" (pkrantz, 24.12.2026); a business decision goes as "Why" below its rule (`AGENTS.md`, "Decisions") |
| **WR-8** – „A WLAN relay is deleted only after it was switched off (WR-7) – unless staff delete it without switching off („Trotzdem löschen“)“ – **condition:** without force the use case switches off first (WR-7) and deletes only when the relay confirmed; not confirmed → nothing deleted, no event, `WifiRelayNotSwitchedOffException` (`409`); with force (`?force=true`) the relay is not called at all and the row is deleted at once; **checked:** on every delete; **existing data:** none; **where it lives:** the use case `WifiRelayDelete` (relay → client → service), `README.md` "Enforced in: `WifiRelayDelete` use case"; **"Why"**: „„Trotzdem löschen“ for a relay that is broken, gone or unplugged – staff switch it off by hand or pull the plug first, as the dialog says (decided 2026-12-14, issue #28)“; **devices:** none | decided – #28 "Offene Fragen" (pkrantz, 14.12.2026); issue #51 "Backend"; the forced delete without a call to the relay: artboard `RelayRemoveDialog` („Trotzdem löschen“ closes at once, no „Wird ausgeschaltet …“) |
| **Exception, code, status** when the relay does not confirm – for switch-off and for delete without force: `409`, `WifiRelayNotSwitchedOffException` in `shared/exception/` (extends `BusinessRuleViolationException`), `CODE` `WIFI_RELAY_NOT_SWITCHED_OFF`, static factories `switchOff(id)` and `delete(id)`; the client still returns a result (ADR 0011 – "what the answer means … is decided by its caller"), the use case throws; a rule broken in the sense of ADR 0003, no new ADR | decided – question 1 (a), pkrantz, 26.12.2026 |
| **Error text** `shared.errors.WIFI_RELAY_NOT_SWITCHED_OFF` – de: „Das WLAN-Relais antwortet nicht und wurde nicht ausgeschaltet. Erneut versuchen oder es am Einbauort von Hand ausschalten.“; en: „The Wi-Fi relay does not respond and was not switched off. Try again, or switch it off by hand where it is installed.“ – the dialogs show their own texts (below); the translation is there for every other place the code reaches | decided – ADR 0003 (every new code gets its translation); the artboards' wording; „Wi-Fi relay“ as in `en.json` |
| **Event** – deleting writes `WIFI_RELAY_DELETED` (new `EventType`, `WifiRelayDeletedPayload`, `WifiRelayEventFactory.wifiRelayDeleted`) through `WifiRelayService.deleteWifiRelay(id, switchedOff)`; payload `id` and `switchedOff` (`@NotNull Boolean` – `true` when the relay confirmed the off command, `false` for „Trotzdem löschen“). Switching off writes **no event** – it changes no row (ADR 0002 is about database changes), and the issue names an event only for the delete; the client logs every switch-off and its result at `info` | decided – issue #51 "Backend" („Event beim Löschen“); ADR 0002; the payload: question 4 (b), pkrantz, 26.12.2026 |
| **Where the off URL comes from** – the client's per-type method builds it from `WifiRelayType` (`protocol`, `path`, `offCommand`) and knows only how its answer confirms; `WifiRelayType` unchanged, WR-4 stays as written ("Enforced in: `WifiRelayType`") – the same URL the portal shows as „Aus:“ and the switch box will get from `/device/init` after the switch-over | decided – question 3 (a), pkrantz, 26.12.2026 |
| **Unchanged** – `Tool`, `WlanRelaisType`, `/device/init`, the state query and the test (WR-5, WR-6), the example data; no migration (a delete removes a row of the existing table) | decided – #28 "Vorgehen", phase 1 |
| **Devices** – none: the switch box still switches with the URLs of its tool | decided – #28 phase 1 |
| **Portal API** – `switchOffWifiRelay(wifiRelayId)` (`PUT …/switch-off`) and `deleteWifiRelay(wifiRelayId, force)` (`DELETE …/{wifiRelayId}`, with `?force=true` only for „Trotzdem löschen“) in `WifiRelaysApiService`, both with `withoutErrorSnackbar()`; the stores read the code with `problemCodeOf(error)` | decided – skill `portal-api`, "Errors from the backend" („a command whose dialog stays open and shows every outcome of its request itself“); the check-in dialog is the precedent |
| **List ⋯ menu** – a last column with `schbar-row-menu` (label `shared.actions.rowMenu` with the IP address): „Details“, divider, „Relais löschen …“ (`danger-menu-item`, delete icon) – always offered (in phase 1 nothing blocks a delete); the IP address stays a link and the row stays clickable – the reason of the README decision „The IP address is the link“ changes from „while there is no ⋯ menu“ to the artboard, which has both | decided – artboard `RelayRowMenu` / `WifiRelays` (link in the IP cell and the ⋯ column); skill `portal-design` ("List page": „the last column a `schbar-row-menu` („Details“ first, destructive entries last)“); the disabled entry with „Zugeordnet zu …“ is left out (row "Left out") |
| **Header ⋯ menu of the detail page** – a ⋯ menu (`schbar-row-menu` with the label `shared.actions.rowMenu` and the IP address, as the header of `rfid-reader-detail`) after the reload icon with the one entry „Relais löschen …“ (`danger-menu-item`), which opens the same delete dialog as the danger zone; a deviation from the artboard (its header has none), recorded in the feature's README | decided – question 5 (a), pkrantz, 26.12.2026; skill `portal-design` ("Danger zone": „the ⋯ menu of the header offers the same“), as `RfidReaderDetail` |
| **„Relais ausschalten …“** – outlined button with the power icon in the card „Aktueller Zustand“, next to „Neu abfragen“, shown only while the tile shows `ON` (the current state of the store – a state query or a test); it opens the switch-off dialog | decided – artboard `WifiRelayDetail` (`canSwitchOff: on && !inUse`; in phase 1 nothing is in use); issue #51 („wenn es an ist“) |
| **Danger zone** – `schbar-danger-zone` last in the column `.detail-layout`, message „Entfernt das Relais aus dem System. Es wird vorher ausgeschaltet, damit nichts dauerhaft Strom behält.“, button „Relais löschen …“ (`matButton="outlined"`, `danger-button`) | decided – artboard `WifiRelayDetail` (`free`); skill `portal-design` („Danger zone last …“) – one column, so last in it (#50, "Layout of the detail page") |
| **Switch-off dialog** – a dialog of one feature that waits for its request (`wifi-relays/components/switch-off-wifi-relay-dialog/`, modal + service; skill `portal-dialog`); `role: 'alertdialog'`; title „WLAN-Relais jetzt ausschalten?“; card: power icon (`--info`), first line the type („Shelly 1“, „Shelly 1 Gen3“ – without „· nicht zugeordnet“), second line the IP address in mono; the two sentences „Was an dem Relais hängt, hat danach keinen Strom mehr.“ / „Es wird nur das Relais geschaltet – keine Nutzung beginnt oder endet, nichts wird abgerechnet.“; buttons: „Abbrechen“ (outlined, `cdkFocusInitial`) and the filled navy button (`nav-button`) „Relais ausschalten“; **while the request runs** the navy button is disabled with a small spinner, „Wird ausgeschaltet …“, `aria-busy="true"`; **not switched off** (`409` `WIFI_RELAY_NOT_SWITCHED_OFF`): the box (`--danger-soft`, `role="alert"`, error icon) „**Relais antwortet nicht – nichts ausgeschaltet**“ / „Erneut versuchen – oder es am Einbauort von Hand ausschalten bzw. den Stecker ziehen.“, „Abbrechen“ becomes „Schließen“, the navy button „Erneut versuchen“ sends the switch-off again; **any other failure** (no answer of the backend, `500`, `404`): the box „**Ausschalten hat nicht geklappt**“ / „Gleich noch einmal versuchen – hilft das nicht, die Verbindung zum Server prüfen.“, the navy button „Erneut versuchen“; **switched off:** the dialog closes, the snackbar „WLAN-Relais {{ipAddress}} ausgeschaltet“, and the state is asked again („Neu abfragen“ – the tile then shows what the relay says, the time line its time) | decided – artboard `RelaySwitchOffDialog` (`assigned` = `false`; texts, colours, buttons, focus on cancel); „· nicht zugeordnet“ left out: `wifi-relays/README.md` "The whole feature" (2026-12-25); the generic failure box as in the check-in dialog (skill `portal-api`: „its error box for everything else“); the success message: skill `portal-feature` („A mutation declares its success message“ – the dialog closes, so it does not show the result itself); asking again instead of setting `OFF`: a command returns nothing, who needs the state afterwards reads it (skill `backend-use-case`, "Shape"), and the time line stays true |
| **Delete dialog** – a dialog of one feature that waits for its request (`wifi-relays/components/delete-wifi-relay-dialog/`, modal + service), opened by the list and the detail page; `role: 'alertdialog'`; title „WLAN-Relais {{ipAddress}} löschen?“; card: wifi icon (`--text-2`), the type, the IP address in mono; „Das Relais wird zuerst ausgeschaltet, damit nichts dauerhaft Strom behält.“ / „Danach sind Typ, IP-Adresse und Socket-Name gelöscht. Das Gerät selbst bleibt unverändert und kann jederzeit neu angelegt werden.“; buttons: „Abbrechen“ (outlined, `cdkFocusInitial`) and the red „Ausschalten & löschen“ (`danger-button`, filled); **while the request runs:** disabled, spinner, „Wird ausgeschaltet …“, `aria-busy`; **not switched off** (`409` `WIFI_RELAY_NOT_SWITCHED_OFF`): the box „**Relais antwortet nicht – nichts gelöscht**“ / „Vielleicht ist es noch eingeschaltet. Erneut versuchen – oder es am Einbauort von Hand ausschalten bzw. den Stecker ziehen und dann trotzdem löschen.“, between the two buttons „Trotzdem löschen“ (outlined, danger colour), the red button „Erneut versuchen“ (sends the delete without force again); „Trotzdem löschen“ sends the forced delete (`?force=true`) – while it runs all buttons are disabled; **any other failure:** the box „**Löschen hat nicht geklappt**“ / „Gleich noch einmal versuchen – hilft das nicht, die Verbindung zum Server prüfen.“, the red button „Erneut versuchen“ repeats the last request (with or without force); **deleted:** the dialog closes, the snackbar „WLAN-Relais {{ipAddress}} gelöscht“ (also after „Trotzdem löschen“); the list reloads, the detail page goes to the list | decided – artboard `RelayRemoveDialog` (`action` = `delete`; texts, buttons, focus); `wifi-relays/README.md` "The whole feature" (no „· nicht zugeordnet“); skill `portal-dialog` ("A dialog that waits for its request", "Dialog of one feature"); skill `portal-feature` (a delete navigates; the name of a delete comes from the loaded data); `rfid-readers` as the precedent for list and detail |
| **The tile after a failed switch-off** – when the dialog is closed („Schließen“) after a failed attempt („Relais antwortet nicht“ or the generic failure), the state is asked again, as „Neu abfragen“: the tile keeps its last state while the button says „Wird abgefragt …“, then shows what the relay says now (most likely „Antwortet nicht“ with its hint); closing with „Abbrechen“ before any attempt asks nothing | decided – question 6 (a), pkrantz, 26.12.2026; a deviation from the artboard (it handles only a successful switch-off), recorded in the feature's README |
| **Translations** – under `wifiRelays.dialogs.switchOffWifiRelay.*` and `wifiRelays.dialogs.deleteWifiRelay.*` (title, the sentences, buttons, `noResponse`, `failed`), `wifiRelays.pages.wifiRelayDetails.actions.switchOff` / `.delete`, `…hints.dangerZone`, `wifiRelays.messages.switchOffWifiRelay` / `deleteWifiRelay`, `shared.errors.<CODE>` – de and en; no text names a number of seconds | decided – `schaffbar-portal/AGENTS.md` "Translations"; skill `backend-use-case` (no configured value in a document, pkrantz 2026-12-26) |
| **Left out in #51** – everything that names a tool or the assignment: the disabled menu entry with „Zugeordnet zu „…“ – erst dort im Tab „Hardware“ trennen.“; the danger zone of an assigned relay with „Zum Werkzeug“; the disabled „Relais ausschalten …“ with its hint „Ausschalten geht hier nicht, solange eine Nutzung läuft …“; the dialogs' `assigned` variants (the tool's name, „… hat danach keinen Strom mehr. Laut Portal nutzt ihn gerade niemand …“, „Vielleicht hat der … noch Strom …“); „Trennen“ (`RelayRemoveDialog` `action` = `unlink`) and „Zum Werkzeug“ | decided – issue #51 („„Trennen“ … und „Zum Werkzeug“ kommen mit der Umstellung (#28, Schritt 4)“); `wifi-relays/README.md` "The whole feature" (2026-12-25) |

### Scope

**Backend** (`schaffbar-backend/core-pos/`)

- `rest/client/WifiRelayClient` – the public `switchOff(wifiRelay)` (WR-7): a `switch` expression on the type without
  `default` to one private method per type (Gen1, RPC), sharing the request, the timeouts and the turning of every
  failure into "not switched off" with `askState` (refactor `askState` into a shared request helper rather than copying
  it); its result – e.g. `WifiRelayAnswer` with `OFF` when confirmed and `UNREACHABLE` otherwise, or a record of its
  own; the role chooses and says which. `rest/client/WifiRelayClientTest` – per type the path and query sent (`GET
  /relay/0?turn=off`, `GET /rpc/Switch.Set?id=0&on=false`, no body) and the confirmation read; each failure (error
  status, no JSON, missing field, `ison` = `true`, redirect, no connection, the read timeout) as not switched off; the
  state tests stay green (WR-5: a state query still sends no switching path).
- `domain/wifi_relay/WifiRelayType` – unchanged; the client reads `getProtocol()`, `getPath()`, `getOffCommand()` (question 3 (a)).
- `use_case/WifiRelaySwitchOff` (`process(@NotNull @Valid WifiRelayId)`: the relay by the service's query, else
  `ResourceNotFoundException.wifiRelay`; `switchOff`; not confirmed → `WifiRelayNotSwitchedOffException.switchOff(id)`). Name: the aggregate
  whose state changes – the relay's (the device's), there is no entity command because no row changes.
- `use_case/WifiRelayDelete` (`process(@NotNull @Valid WifiRelayId, boolean force)`): existence first, without force
  `switchOff` and `WifiRelayNotSwitchedOffException.delete(id)` when not confirmed, then
  `WifiRelayService.deleteWifiRelay(id, true)`; with force no call to the client, `deleteWifiRelay(id, false)`.
- `domain/wifi_relay/WifiRelayService.deleteWifiRelay(…)` (`@Command`, `404` when gone, deletes, saves the event – as
  `RfidReaderService.deleteRfidReader`), `WifiRelayEventFactory.wifiRelayDeleted`, `shared/event/EventType`
  `WIFI_RELAY_DELETED`, `shared/event/payload/WifiRelayEventPayload.WifiRelayDeletedPayload(@Valid @NotNull WifiRelayId id, @NotNull Boolean
  switchedOff)` (question 4 (b)).
- `shared/exception/WifiRelayNotSwitchedOffException` (`extends BusinessRuleViolationException`, `CODE`
  `WIFI_RELAY_NOT_SWITCHED_OFF`, English message with the relay id, static factories `switchOff(id)`, `delete(id)` –
  as `RfidReaderHasToolAssignedException`).
- `domain/wifi_relay/web/WifiRelayController` – `PUT /{wifiRelayId}/switch-off`, `DELETE /{wifiRelayId}` (with
  `@RequestParam(defaultValue = "false") boolean force`); controller tests: `204` for both (and the forced delete), `409` with the code, `404` with
  `resource`, `400`.
- Tests as the skill `backend-testing` and the role say: use case tests for both use cases (every path, `InOrder` –
  switched off before deleted, nothing deleted when not confirmed, no client call with force), service and entity
  tests for the delete and its event.
- `domain/wifi_relay/README.md` – the Commands table (`_(switch off, no command)_` → `WifiRelaySwitchOff`, `_(delete,
  no command)_` → `WifiRelayDelete`), WR-7 and WR-8 with "Enforced in" and their "Why", the event `WIFI_RELAY_DELETED`
  with its payload, the text below the enum table (the off command is now sent by `WifiRelayClient`), the intro where
  it says what a relay can do; WR-4 unchanged (its "Enforced in" may add that `WifiRelayClient` reads the off command).
- `core-pos/docs/ddd-overview.md` – the two use cases (table and list), the event, the client's second call (line on
  `WifiRelayClient`).
- Skills – a changed convention goes into its skill in the same step:
  - `backend-use-case`, section "Client": the client also switches (one public method per action, a private method per
    type each); a use case that needs the device's confirmation to go on turns "does not answer" into the exception of
    its rule (`409`, `WifiRelayNotSwitchedOffException`) – the client still returns a result (ADR 0011); a use case calls the client inside its
    `@Command`, so the writing transaction waits up to the client's timeouts – accepted as for the read facade (ADR
    0011: one counter, `open-in-view` holds the connection anyway); the reference table gets `WifiRelayDelete`.
  - `backend-aggregate` ("Nothing else"): „How a device is asked (the state URL and field of a relay type) lives in the
    client … not in the aggregate's enum“ – add: the on/off commands are the enum's (WR-4), the client takes the off
    command from it and knows only how the answer confirms (question 3 (a)).
  - `backend-rest-api`: the forced delete `DELETE /{id}?force=true` (`@RequestParam(defaultValue = "false") boolean
    force`) as a line in "Paths and methods" / "Parameters" (question 2 (a)); the intro's sentence on device answers –
    a command whose device does not confirm answers `409` with the code of its rule (question 1 (a)).
  - `backend-testing`, section "Client": a switching method is tested like a state query (path and query sent, the
    confirmation read, every failure); "A client of a device" in the list of what needs a test names WR-7 next to
    WR-5 and WR-6.
- Bruno: `api/wifi relay/Switch off WLAN relay.bru` (`PUT …/switch-off`), `api/wifi relay/Delete WLAN relay.bru`
  (`DELETE …`, the parameter `force` documented, disabled by default); docs without a number of seconds („within the read timeout“).
- `infrastructure/shelly-mock/README.md` – the backend now also sends the off command (`GET /relay/0?turn=off`, `GET
  /rpc/Switch.Set?id=0&on=false`) on „Relais ausschalten“ and before a delete (WR-7); "Testing failures": with
  `shelly-3` stopped, „Relais ausschalten“ and „Relais löschen“ show „Relais antwortet nicht“.
- Hints:
  - **No number of seconds** in any document, comment, test name or Bruno doc – name the connect timeout / read timeout
    or their environment variables (skill `backend-use-case`).
  - The RPC `Switch.Set` answers only `{"was_on": …}` – it does not report the new state; `was_on` = `true` is a
    confirmation too.
  - `@IntegrationTest` allows no `@MockitoBean`: an acceptance test of a delete without force really calls the relay's
    address. WR-8 is proven in the use case test with a mocked client; an acceptance test, if written, takes the forced
    path (no call) – or an address that refuses at once on every test machine; the role says which.
  - `process(WifiRelayId, boolean)` – two values, no command needed (skill `backend-use-case`, "At most two values").
  - The relay is switched off before the row is deleted; if the delete then fails (a concurrent delete), the relay
    stays off – harmless, nothing to roll back.
- **For the deploy** (in the report): no migration; a restart for the new endpoints.

**Portal** (`schaffbar-portal/`)

- `src/app/shared/api/wifi-relays/wifi-relays.api-service.ts` – `switchOffWifiRelay`, `deleteWifiRelay` with
  `withoutErrorSnackbar()` (skill `portal-api`); specs.
- `src/app/wifi-relays/wifi-relay.model.ts` – `SwitchOffWifiRelayCommand`, `DeleteWifiRelayCommand` (with the force);
  mapper if a request needs one.
- `src/app/wifi-relays/wifi-relays.store.ts` – `deleteWifiRelay` (mutation, result in the state for the open dialog,
  reloads the list, success message with the IP address from the row); `pages/wifi-relay-detail/wifi-relay-detail.store.ts`
  – `switchOffWifiRelay` (result in the state, on success asks the state again), `deleteWifiRelay` (result in the
  state, navigates to the list); their specs.
- `src/app/wifi-relays/components/switch-off-wifi-relay-dialog/`, `components/delete-wifi-relay-dialog/` – modal +
  service each, the states of the contract; specs (modal, service with the real `MatDialog`).
- `src/app/wifi-relays/components/wifi-relay-state-card/` – „Relais ausschalten …“ (input whether it is shown, an
  output); `pages/wifi-relay-list/` – the ⋯ column; `pages/wifi-relay-detail/` – the danger zone, the header ⋯ menu with
  „Relais löschen …“ (question 5 (a)), opening both dialogs (a page dialog service if the delete opens from two places – skill
  `portal-design`, "Dialogs opened from several places"); specs.
- `public/i18n/de.json`, `en.json` – the texts of the contract.
- `src/app/wifi-relays/README.md` – "The whole feature": the sentence „The ⋯ menu, "Relais ausschalten …" and the
  danger zone come with #51“ replaced (both dates); "Relay list": the reason of „The IP address is the link“; "Relay
  detail": the one-column layout now with the danger zone, „Relais ausschalten …“ only while the tile shows on, the
  state asked again after a switch-off, the header ⋯ menu (question 5 (a), unlike the artboard), the tile asked again after a failed switch-off
  (question 6 (a)); a new section for the two dialogs: phase-1 texts without „· nicht zugeordnet“ and without the tool variants, the
  generic failure box, „Trotzdem löschen“ without a call to the relay.
- Hints:
  - The switch-off and a delete without force can take as long as the backend's connect and read timeout – by design;
    the dialog shows „Wird ausgeschaltet …“ meanwhile. No text or spec names a number of seconds.
  - The result state of each dialog is cleared by the caller before it opens the dialog (skill `portal-dialog`), so a
    second open does not show the last outcome.
  - The list's ⋯ menu and its row click: the menu button must not open the detail page (`stopPropagation`, as the IP
    link does).
  - A `204` of the forced delete is success like any other – no distinction in the success message.
- **For the browser check** (in the report): every dialog state can be simulated with `route.fulfill` on `PUT
  …/wifi-relays/<id>/switch-off` and `DELETE …/wifi-relays/<id>` (`204`; `409` with `WIFI_RELAY_NOT_SWITCHED_OFF`; `500`; a
  delayed answer for „Wird ausgeschaltet …“) and on `GET …/state` (`ON` for „Relais ausschalten …“). Against the mocks
  only read; switching off or deleting a real row writes – not allowed in the check (skill `portal-verify-ui`).

**Docs**

- `docs/prototype/` is not changed – the artboards stay the target design of #28; the deviations go into the feature's
  README. The deviations of questions 5 and 6 are carried into the artboards later by the maintainer (skill
  `prototype-sync`), not by the roles.
- No ADR – question 1 (a) stays inside ADR 0011 („what the answer means … is decided by its caller“) and ADR 0003 (a
  rule broken → `409`).

**Not part of this task**

- „Trennen“ at the tool, the assignment, „Zum Werkzeug“, the blocked switch-off during a usage (#28 step 4); the
  comparison of tool and relay (#28 step 6); switching a relay on from the portal; a state or online column in the list.
- Shelly authentication (as in #50: a relay with a password answers `401` → not switched off).
- Neighbouring gap noticed: the development database's relays are all `SHELLY_1_GEN3`, unlike the example data.

### Open questions

- [x] **1. How the backend answers when the relay does not confirm the off command** (switch-off, and delete without
  force). Options: (a) `409` with a new code `WIFI_RELAY_NOT_SWITCHED_OFF` (`WifiRelayNotSwitchedOffException`,
  factories for switch-off and delete) for both – the client still returns a result (ADR 0011), the use case turns it
  into the exception of WR-7 / WR-8 ("a rule broken", ADR 0003), the portal reads the code in `onError` as for check-in;
  (b) switch-off answers `200` with the state like the query (`OFF` / `UNREACHABLE`, ADR 0011's "a result") and only the
  delete answers `409` – two styles for the same failure, and a command that returns a body; (c) `502` / `504` – a
  fourth kind of error against ADR 0003, a new ADR. – Recommendation: (a) – the requested change did not happen, which
  is what a `409` with a code says; one code for both dialogs, and the portal's pattern for a dialog that waits for its
  request already works with codes.
  Answer (pkrantz in the chat, 26.12.2026): (a) – „Ich nehme alle Empfehlungen, Spec ist freigegeben“. `409` with `WIFI_RELAY_NOT_SWITCHED_OFF`
  (`WifiRelayNotSwitchedOffException`) for switch-off and delete without force; no ADR. Carried into the contract
  ("Switch off", "Delete", WR-7, WR-8, "Exception, code, status", "Error text") and the scope.
- [x] **2. How „Trotzdem löschen“ reaches the backend.** Options: (a) a request parameter, `DELETE
  /wifi-relays/{wifiRelayId}?force=true` (`@RequestParam(defaultValue = "false") boolean force`), the normal delete
  stays `DELETE /{id}` without anything; (b) a body on the delete, `{"force": true|false}` – the skill's „the body
  carries the values“, `DELETE` with a body exists for lists (`DELETE /tools/{toolId}/instructors`), but every delete
  then needs a body; (c) a second endpoint, e.g. `DELETE /wifi-relays/{wifiRelayId}/without-switch-off`. And the name:
  `force` or one that says what is skipped (`switchOff=false`). – Recommendation: (a) with `force` – visible in the log
  and in Bruno like the path, the ordinary delete looks like every other aggregate's, and the skill `backend-rest-api`
  gets one line for it.
  Answer (pkrantz in the chat, 26.12.2026): (a) with `force` – „Ich nehme alle Empfehlungen, Spec ist freigegeben“. `DELETE /wifi-relays/{wifiRelayId}?force=true`,
  `@RequestParam(defaultValue = "false") boolean force`. Carried into the contract ("Delete", WR-8, "Portal API") and
  the scope.
- [x] **3. Where the off URL comes from.** WR-4 says the on/off commands follow from `WifiRelayType`, and the #50 spec
  kept them in the enum „until #51“; the state URLs moved into the client (#50 question 12). Options: (a) the client's
  per-type method builds the off URL from the enum (`protocol`, `path`, `offCommand`) and knows only how its answer
  confirms – WR-4 stays as written, `WifiRelayType` unchanged, the same URL the portal shows as „Aus:“ and the switch
  box will get from `/device/init` after the switch-over; (b) the per-type method has its own path
  (`/relay/0?turn=off`, `/rpc/Switch.Set?id=0&on=false`) like the state queries – the enum keeps the commands only for
  WR-4 and the coming `/device/init`, two copies of the off URL in the backend. – Recommendation: (a) – one place for
  the command the backend sends and the switch box will receive, so the two cannot drift apart.
  Answer (pkrantz in the chat, 26.12.2026): (a) – „Ich nehme alle Empfehlungen, Spec ist freigegeben“. The off URL from `WifiRelayType`, WR-4 and the enum
  unchanged. Carried into the contract (WR-7, "Where the off URL comes from") and the scope.
- [x] **4. The payload of `WIFI_RELAY_DELETED`.** Options: (a) `id` only, as every `…_DELETED` event of the project;
  (b) `id` and `switchedOff` (`true` when the relay confirmed, `false` for „Trotzdem löschen“) – the outbox is the
  change log (ADR 0002), and only it could later tell that a relay was deleted while it may still have been on.
  – Recommendation: (b) – a forced delete is the one case worth tracing afterwards, and the field costs one boolean.
  Answer (pkrantz in the chat, 26.12.2026): (b) – „Ich nehme alle Empfehlungen, Spec ist freigegeben“. Payload `id` and `switchedOff`. Carried into the
  contract ("Event") and the scope.
- [x] **5. A ⋯ menu in the header of the detail page.** Skill `portal-design`: „every detail page that can delete its
  entity has [a danger zone], the ⋯ menu of the header offers the same“ (as `RfidReaderDetail`); the artboard's header
  has no ⋯ menu, and the issue names only the list's menu and the danger zone. Options: (a) a header ⋯ menu with
  „Relais löschen …“, as the skill says; (b) no header menu, as artboard and issue – a deviation from the skill,
  recorded in the feature's README. – Recommendation: (a) – the skill is the convention of every detail page, and nothing
  records that the artboard left the header menu out on purpose.
  Answer (pkrantz in the chat, 26.12.2026): (a) – „Ich nehme alle Empfehlungen, Spec ist freigegeben“. A header ⋯ menu with „Relais löschen …“, the
  deviation from the artboard recorded in the feature's README. Carried into the contract ("Header ⋯ menu of the detail
  page") and the scope.
- [x] **6. The tile after a failed switch-off.** The dialog said „Relais antwortet nicht“ and was closed with
  „Schließen“; the tile still shows „Eingeschaltet“ with the time of the last query. Options: (a) asking the state again
  when the dialog closes after a failed attempt – the tile then shows what the relay says now (most likely „Antwortet
  nicht“ with its hint); (b) the tile stays as it was – its time line says when it was true. – Recommendation: (a) –
  staff just learned the relay does not answer, and a tile that still says „Eingeschaltet“ next to „Relais ausschalten
  …“ invites the same failing click.
  Answer (pkrantz in the chat, 26.12.2026): (a) – „Ich nehme alle Empfehlungen, Spec ist freigegeben“. The state is asked again when the dialog closes after
  a failed attempt. Carried into the contract ("The tile after a failed switch-off") and the scope.

### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->

Released on 26.12.2026 (pkrantz in the chat, entered by the main session)

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

**Changed** (paths below `schaffbar-backend/core-pos/`, Java in `src/main/java/de/schaffbar/core_pos/`)

- Rules in `domain/wifi_relay/README.md`: **WR-7** (switched off with the off command of its type, counts only when
  confirmed; Enforced in `WifiRelayClient.switchOff()` + `WifiRelaySwitchOff` use case; "Why" as in the contract) and
  **WR-8** (deleted only after a confirmed switch-off, unless forced; Enforced in `WifiRelayDelete` use case; "Why" as in
  the contract). Also: the intro (switch off, delete), the text below the enum table (the off command is now sent by
  `WifiRelayClient`, the on command is not sent), the Commands table (`_(switch off, no command)_` → `WifiRelaySwitchOff`,
  `_(delete, no command)_` → `WifiRelayDelete`), WR-4 "Enforced in" adds that `switchOff()` builds the off URL from
  `WifiRelayType`, the event `WIFI_RELAY_DELETED` and the sentence that switching off writes no event.
- Exception `shared/exception/WifiRelayNotSwitchedOffException` (`extends BusinessRuleViolationException`, `409`, `CODE`
  `WIFI_RELAY_NOT_SWITCHED_OFF`, factories `switchOff(id)`, `delete(id)`).
- Event `WIFI_RELAY_DELETED` (`shared/event/EventType`), payload `WifiRelayEventPayload.WifiRelayDeletedPayload(@Valid
  @NotNull WifiRelayId id, @NotNull Boolean switchedOff)`, `WifiRelayEventFactory.wifiRelayDeleted(id, switchedOff)`,
  `WifiRelayService.deleteWifiRelay(WifiRelayId, boolean switchedOff)` (`@Command`, `404` when gone, `delete(entity)` +
  event, as `RfidReaderService.deleteRfidReader`).
- `rest/client/WifiRelayClient`: new public `switchOff(wifiRelay)` – `switch` on the type without `default` to
  `switchOffGen1` / `switchOffRpc`; the off URL from `WifiRelayType` (`getProtocol()` + IP + `getPath()` +
  `getOffCommand()`); `askState` refactored onto one shared helper `send(…)` (the request, timeouts, no redirects,
  response time, every failure → `UNREACHABLE`, logged at `info`), so state query and switch-off share it; a confirmed
  switch-off is logged at `info` too. **Result type chosen: the existing `WifiRelayAnswer`** – `OFF` (with the response
  time) when the relay confirmed, `UNREACHABLE` (no response time) for everything else; `switchOff` never returns `ON`.
  `WifiRelayType` unchanged.
- Use cases `use_case/WifiRelaySwitchOff` (`process(WifiRelayId)`: relay or `404`, client, not `OFF` →
  `WifiRelayNotSwitchedOffException.switchOff`) and `use_case/WifiRelayDelete` (`process(WifiRelayId, boolean force)`:
  relay or `404` – also with force –; force → `deleteWifiRelay(id, false)` without calling the client; else
  `switchOff`, not `OFF` → `WifiRelayNotSwitchedOffException.delete`, else `deleteWifiRelay(id, true)`).
- `domain/wifi_relay/web/WifiRelayController`: `switchOffWifiRelay` (`PUT /{wifiRelayId}/switch-off`) and
  `deleteWifiRelay` (`DELETE /{wifiRelayId}`, `@RequestParam(defaultValue = "false") boolean force`).
- Bruno: `api/wifi relay/Switch off WLAN relay.bru`, `api/wifi relay/Delete WLAN relay.bru` (query parameter `force`
  present but disabled).
- Docs: `docs/ddd-overview.md` (the client also switches off; two rows `WifiRelayDelete`, `WifiRelaySwitchOff` in the
  use case table; `WIFI_RELAY_DELETED` in the event list); `infrastructure/shelly-mock/README.md` (the off commands,
  "Testing failures" with `shelly-3` stopped).
- Skills (as the scope lists): `backend-use-case` "Client" (one public method per action, one private method per type
  each, `send` as the shared helper, the command taken from the enum; a use case that needs a confirmation turns "does
  not answer" into the `409` of its rule; a use case calls the client inside its `@Command`, accepted like the read
  facade; reference row `WifiRelayDelete`), `backend-aggregate` ("Nothing else": the on/off commands are the enum's,
  WR-4, decided 2026-12-26), `backend-rest-api` (intro: a command whose device does not confirm answers `409`; table row
  and "Parameters" bullet for `DELETE /{id}?force=true`), `backend-testing` ("Client": a switching method is tested like
  a state query; WR-7 next to WR-5, WR-6).

**Contract** – as in the spec, no deviation. What the portal needs:

- `PUT /api/v1/wifi-relays/{wifiRelayId}/switch-off`, no body → `204` (empty body). `409` `code:
  WIFI_RELAY_NOT_SWITCHED_OFF` when the relay does not confirm; `404` `code: RESOURCE_NOT_FOUND`, `resource:
  WIFI_RELAY` for an unknown id (the relay is not called); `400` (no `code`) for an id that is not a UUID.
- `DELETE /api/v1/wifi-relays/{wifiRelayId}` → `204` (empty body) after a confirmed switch-off; `409`
  `WIFI_RELAY_NOT_SWITCHED_OFF` when not confirmed (nothing deleted); `DELETE …/{wifiRelayId}?force=true` → `204`
  without calling the relay. `force=false` is the same as no parameter; a value that is not a boolean → `400`. `404` /
  `400` as above (`404` also with force).
- New code `WIFI_RELAY_NOT_SWITCHED_OFF` – its translation `shared.errors.WIFI_RELAY_NOT_SWITCHED_OFF` (de/en text in the
  contract row "Error text") is the portal's, not added by the backend.
- Both requests can take as long as the connect timeout plus the read timeout (`WIFI_RELAY_CONNECT_TIMEOUT`,
  `WIFI_RELAY_READ_TIMEOUT`) when the relay does not answer.

**Tests** – `mvn -q test` (Docker running): **887 tests in 102 classes, 0 failures, 0 errors, 0 skipped** (counted from
`target/surefire-reports/`).

- `rest/client/WifiRelayClientTest` – new section `switchOff` (22 cases): per type the request sent (`GET
  /relay/0?turn=off without body`, `GET /rpc/Switch.Set?id=0&on=false without body` – only this one request, no state
  query first) and the confirmation read (`ison` = `false`; `was_on` `true` and `false`); not switched off for error
  status `401` / `404` / `500`, HTML, the field missing (the other type's field), not a boolean, `null`, an array, an
  empty body, `ison` = `true`, a redirect (not followed, only the off request recorded), no connection (at once), a
  relay that accepts but does not answer and an answer that stops after the headers (both after the read timeout). The
  state tests are unchanged and green.
- `use_case/WifiRelaySwitchOffTest` (confirmed; not confirmed → code; unknown → `404`, client not called),
  `use_case/WifiRelayDeleteTest` (`InOrder` switch-off then `deleteWifiRelay(id, true)`; not confirmed → code, nothing
  deleted; force → `deleteWifiRelay(id, false)`, client not called; unknown → `404` with and without force, nothing
  called).
- `domain/wifi_relay/WifiRelayServiceTest` – `deleteWifiRelay`: deleted, event `WIFI_RELAY_DELETED` with `id` and
  `switchedOff` (`true`, `false`); unknown → `404`, nothing deleted, no event. No entity test: the delete has no entity
  command (the service builds the event, as for the RFID reader).
- `domain/wifi_relay/web/WifiRelayControllerTest` – switch-off `204` / `404` with `resource` / `409` with code / `400`;
  delete `204` without force, with `force=false`, with `force=true` (the flag passed to the use case), `404`, `409`,
  `400` for the id and for `force=yes please`.
- `integration/WifiRelayAcceptanceTest.wr8_aRelayIsDeletedOnlyAfterItWasSwitchedOffUnlessStaffDeleteItWithoutSwitchingOff`
  – **choice for the hint "forced path or an address that refuses at once": both sides, with the address
  `127.0.0.1`** on the default port: no Shelly runs there on any test machine, so the delete without force is a `409`
  whatever happens (refused, dropped, or another program's answer that confirms nothing) and the relay stays; then the
  forced delete is `204` and the relay is gone. Only the duration depends on the machine – on this one (WSL) port 80 of
  `127.0.0.1` drops the connection, so the test waits the connect timeout of `application.yaml` (about 1 s); at most
  the connect plus the read timeout. Fixture: `SchaffbarApi.deleteWifiRelay(id, force)`,
  `ThenFixture.expectNoWifiRelay(id)`. No acceptance test for the switch-off endpoint: WR-7 lives in the client and is
  proven in its client test (skill `backend-testing`).
- No new ArchUnit rule.

**For the deploy** – no migration (the delete removes a row of the existing table); the backend needs a restart for the
two new endpoints; backend and portal go together. Nothing changed in `application.yaml`.

**Not done, not checked, open questions**

- Not checked against the running backend or the Shelly mocks (switching or deleting writes / switches – not allowed for
  this role); the mock's answers (`{"ison": false, …}` for `turn=off`, `{"was_on": …}` for `Switch.Set`) are taken from
  the spec and the mock README, matching what the client test's fake relay answers.
- Portal: the translation of `WIFI_RELAY_NOT_SWITCHED_OFF`, API service, stores, dialogs – the portal role's.
- No open questions.

### Fix after the review

- **Finding 2** – `.agents/skills/backend-use-case/SKILL.md`, section "Client": the code skeleton now shows both public
  methods (`getState`, `switchOff`, member order public before private), the per-type methods `switchOffGen1` (in
  full) and `switchOffRpc`, `offPathAndQuery` (the off command from `WifiRelayType`), `askState` on top of `send`, and
  `send` as the one helper every call shares – as in `WifiRelayClient`; the unwrapped line of the rule below it is
  wrapped at 120.
- **Finding 4** (decision pkrantz, 26.12.2026: only the forced delete) –
  `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/integration/WifiRelayAcceptanceTest.java`: the test
  is now `wr8_aRelayDeletedWithoutSwitchingOffIsDeletedWithoutCallingIt` – a relay with the scenario's random address,
  checked to be there, then `DELETE …?force=true` → `204` and gone; no relay is called, no `127.0.0.1`. A comment says
  that the delete without force is proven in `WifiRelayDeleteTest` with a mocked client. The fixture method
  `SchaffbarApi.deleteWifiRelay(id, force)` became `deleteWifiRelayWithoutSwitchingOff(id)` (only the forced request,
  so no test can send the delete that calls a real address); `ThenFixture.expectNoWifiRelay` stays. No exception in
  `backend-testing`. The report above ("Tests", the acceptance test with `127.0.0.1`) describes the state before this
  fix.
- Tests: `mvn -q test` (Docker running) – **887 tests in 102 classes, 0 failures, 0 errors, 0 skipped** (counted from
  `target/surefire-reports/` after deleting it); the acceptance test now takes about 0.1 s.

## 3. Portal report

<!--
- Changed: API layer, feature, pages and dialogs, translations de/en.
- Decisions entered in a feature's README.md.
- Specs, result of `npm run check`.
- For the browser check: which pages, states and dialogs to look at in the browser and how each state comes about
  (which request is simulated with which response).
- Deviations from the contract, not done, open questions.
-->

**Changed** (paths below `schaffbar-portal/`)

- API layer – `src/app/shared/api/wifi-relays/wifi-relays.api-service.ts`: `switchOffWifiRelay(wifiRelayId)` (`PUT
  …/{wifiRelayId}/switch-off`, body `{}`) and `deleteWifiRelay(wifiRelayId, force)` (`DELETE …/{wifiRelayId}`, the query
  parameter `force=true` only when `force`), both with `withoutErrorSnackbar()`. No new schema – both answer `204`.
- Feature model – `src/app/wifi-relays/wifi-relay.model.ts`: `canSwitchOffWifiRelay(current)` (only while the shown
  state is `ON`), the result types `SwitchOffWifiRelayResult` (`switchedOff` / `notSwitchedOff` / `failed`) and
  `DeleteWifiRelayResult` (`deleted` / …), `toFailedWifiRelayResult(problemCode)` (`WIFI_RELAY_NOT_SWITCHED_OFF` →
  `notSwitchedOff`, everything else `failed`), the commands `SwitchOffWifiRelayCommand { wifiRelayId }` and
  `DeleteWifiRelayCommand { wifiRelayId, force }`. No mapper – neither request has a body.
- Stores – `src/app/wifi-relays/wifi-relays.store.ts` (list, root): state `deleteWifiRelayResult`,
  `clearDeleteWifiRelayResult()`, mutation `deleteWifiRelay` (result in the state, reloads the list, success message
  with the IP address of the row). `pages/wifi-relay-detail/wifi-relay-detail.store.ts`: computed
  `canSwitchOffWifiRelay`, state `switchOffWifiRelayResult` / `deleteWifiRelayResult` with their `clear…()`, mutation
  `switchOffWifiRelay` (on success the state is asked again – `_wifiRelayStateResource.reload()`, as „Neu abfragen“),
  mutation `deleteWifiRelay` (on success to `/wifi-relays`); success messages with the IP address of the loaded relay.
- Dialogs (one feature, modal + service each, `role: 'alertdialog'`, `DIALOG_WIDTH.medium`, `disableClose`; the
  pattern of the check-in dialog – the store's result plus the mutation's `isPending` mapped to the modal's state by
  the caller, the service closes on success with an `effect`):
  - `src/app/wifi-relays/components/switch-off-wifi-relay-dialog/` – states `confirm` / `switchingOff` /
    `switchedOff` / `notSwitchedOff` / `failed`; the service's `open(…)` returns `afterClosed()` so the page can ask
    the state again after a failure.
  - `src/app/wifi-relays/components/delete-wifi-relay-dialog/` – states `confirm` / `deleting` / `deleted` /
    `notSwitchedOff` / `failed`; `confirmed` emits `DeleteWifiRelayDialogChoice { force }`; the modal remembers the
    choice of the last click, so „Erneut versuchen“ after the generic failure repeats it, after „Relais antwortet
    nicht“ it sends without force.
- Components and pages – `components/wifi-relay-state-card/`: ViewModel field `showsSwitchOff`, output
  `switchOffRequested`, the buttons in an `.actions` row („Neu abfragen“, then „Relais ausschalten …“ outlined with
  `power_settings_new`). `pages/wifi-relay-detail/`: header ⋯ menu (`schbar-row-menu`, label `shared.actions.rowMenu`
  with the IP address) after the reload icon with „Relais löschen …“ (`danger-menu-item`); `schbar-danger-zone` last
  in `.detail-layout`; `switchOffWifiRelay()` (clears the result, opens the dialog; on close after `notSwitchedOff` /
  `failed` → `reloadWifiRelayState()`), `deleteWifiRelay()` (from the menu and the danger zone – both in the page's
  own template, so no page dialog service, as `rfid-reader-detail`). `pages/wifi-relay-list/`: last column `actions`
  with `schbar-row-menu` („Details“, divider, „Relais löschen …“), `deleteWifiRelay(row)`; the row click and the IP
  link stay.
- Translations (`public/i18n/de.json`, `en.json`): `wifiRelays.dialogs.switchOffWifiRelay.*`,
  `wifiRelays.dialogs.deleteWifiRelay.*` (title, the two sentences, `confirm`, `switchingOff`, `retry`, `force`,
  `noResponse.{title,message}`, `failed.{title,message}`), `wifiRelays.pages.wifiRelayDetails.actions.switchOff` /
  `.delete`, `…wifiRelayDetails.hints.dangerZone`, `wifiRelays.messages.switchOffWifiRelay` / `deleteWifiRelay`,
  `shared.errors.WIFI_RELAY_NOT_SWITCHED_OFF` – the texts of the contract; no text names seconds.

**Decisions** – entered in `schaffbar-portal/src/app/wifi-relays/README.md`, all 2026-12-26, issue #51:

- "The whole feature": the sentence „The ⋯ menu, "Relais ausschalten …" and the danger zone come with #51“ replaced.
- "Relay list" / "The IP address is the link": reason changed – link and ⋯ menu as in the artboard; delete offered
  for every relay.
- "Relay detail": „Relais ausschalten …“ dropped from the left-out list; new entries "Danger zone last, a ⋯ menu in
  the header" (question 5, unlike the artboard), "„Relais ausschalten …“ only while the tile shows on" (asked again
  after switching off), "The tile is asked again after a failed switch-off" (question 6, unlike the artboard).
- New section "Dialogs …": phase-1 texts; the dialog waits for its request (generic failure box, no error snackbar,
  focus back to „Schließen“ / „Abbrechen“ after a failure); „Trotzdem löschen“ does not ask the relay, its own button
  waits with the spinner while every button is disabled, „Erneut versuchen“ after the generic failure repeats the last
  request, and „Trotzdem löschen“ stays in place (disabled) while „Erneut versuchen“ runs after „Relais antwortet
  nicht“.
- No entry in the aggregate README: `canSwitchOffWifiRelay` is no rule the portal checks for the backend (the backend
  switches off in every state), only when the button is offered.

**Tests** – `npm run check` (lint, Prettier, spec types, all tests, build): **passes, 144 spec files, 988 tests**.

- `wifi-relay.model.spec.ts` – `canSwitchOffWifiRelay`, `toFailedWifiRelayResult`.
- `wifi-relays.store.spec.ts` – delete without / with force (query parameter, `SHOW_ERROR_SNACKBAR` false, result
  `deleted`, list reloaded, success message with the row's IP address), `409` → `notSwitchedOff` (no reload, no
  message), `500` → `failed`, clear.
- `pages/wifi-relay-detail/wifi-relay-detail.store.spec.ts` – `canSwitchOffWifiRelay` follows the shown state;
  switch-off (body `{}`, no snackbar, result, state asked again, message), `409`, `500`, clear; delete without / with
  force (navigates to the list, message), `409` / `500` (stays, no message).
- `components/switch-off-wifi-relay-dialog/…-modal.component.spec.ts` and `…dialog.service.spec.ts`,
  `components/delete-wifi-relay-dialog/…-modal.component.spec.ts` and `…dialog.service.spec.ts` (real `MatDialog`) –
  every state, button texts and order, disabled / `aria-busy` / spinner, focus, the force choice and its repetition,
  the alert role, closing on success.
- `components/wifi-relay-state-card/…spec.ts` – the button only with `showsSwitchOff`, its output.
- `pages/wifi-relay-list/…spec.ts` – the ⋯ column and menu (entries, no navigation on opening, „Details“), the
  delete dialog's view model, its state following the store, the commands with the choice, result cleared before
  opening.
- `pages/wifi-relay-detail/…spec.ts` – danger zone last, header ⋯ menu, both opening the delete dialog; the
  switch-off dialog from the state card (view model, state, command), the state asked again on close after
  `notSwitchedOff` / `failed` and not before any attempt or after success; `showsSwitchOff` in the card's ViewModel.

**For the browser check** – only read; simulate every write with `route.fulfill` (switching off or deleting a real row
writes – skill `portal-verify-ui`). `<id>` is the relay's id, e.g. of `172.28.10.10`.

- **List `/wifi-relays`:** the ⋯ column at the right of every row; the menu („Details“, divider, red „Relais löschen
  …“) opens without opening the detail page; „Details“ opens it; the row click and the IP link still work.
- **Detail `/wifi-relays/<id>`:** header ⋯ menu after the reload icon with only „Relais löschen …“; danger zone as the
  last card, as wide as the others. „Relais ausschalten …“ next to „Neu abfragen“ only while the tile says
  „Eingeschaltet“ – `GET …/wifi-relays/<id>/state` → `{"state":"ON","queriedAt":"<now>"}`; hidden with `OFF` /
  `UNREACHABLE` and during the first query.
- **Switch-off dialog** (from „Relais ausschalten …“), `PUT …/wifi-relays/<id>/switch-off`:
  - `confirm` – title, card (power icon in blue, type, IP in mono), two sentences, „Abbrechen“ focused, navy
    „Relais ausschalten“;
  - a delayed answer (a few seconds) – „Wird ausgeschaltet …“ with the spinner, disabled, „Abbrechen“ disabled too
    (Escape and a click outside do nothing);
  - `204` – the dialog closes, snackbar „WLAN-Relais <IP> ausgeschaltet“, the card asks again („Wird abgefragt …“ on
    the button; fulfill the next `GET …/state` with `OFF` to see the tile change);
  - `409` with `{"status":409,"code":"WIFI_RELAY_NOT_SWITCHED_OFF"}` – red box „Relais antwortet nicht – nichts
    ausgeschaltet“, „Schließen“ (focused) and „Erneut versuchen“; no error snackbar; „Schließen“ → the card asks the
    state again (fulfill it with `UNREACHABLE` to see „Antwortet nicht“ and the hint);
  - `500` (or a request aborted) – box „Ausschalten hat nicht geklappt“, „Erneut versuchen“, no snackbar; „Schließen“
    asks again too; „Abbrechen“ before any attempt asks nothing.
- **Delete dialog** (from the list menu, the header menu and the danger zone), `DELETE …/wifi-relays/<id>` (watch the
  query `force=true`):
  - `confirm` – title „WLAN-Relais <IP> löschen?“, card (wifi icon), two sentences, „Abbrechen“ focused, red
    „Ausschalten & löschen“;
  - a delayed answer – „Wird ausgeschaltet …“ with the spinner, „Abbrechen“ disabled;
  - `204` – closes, snackbar „WLAN-Relais <IP> gelöscht“; from the list the list reloads (fulfill the `GET` without the
    row), from the detail page to `/wifi-relays`;
  - `409` `WIFI_RELAY_NOT_SWITCHED_OFF` – box „Relais antwortet nicht – nichts gelöscht“, buttons „Abbrechen“,
    outlined red „Trotzdem löschen“, red „Erneut versuchen“ (sends without `force`; „Trotzdem löschen“ and „Abbrechen“
    stay, disabled, while it runs);
  - „Trotzdem löschen“ with a delayed `204` for `?force=true` – no „Wird ausgeschaltet …“, its own spinner, all three
    buttons disabled, then closes with the same snackbar;
  - `500` – box „Löschen hat nicht geklappt“, „Erneut versuchen“ repeats the last request (with `force=true` after
    „Trotzdem löschen“).
- Against the Shelly mocks only read (state and test); `docker compose stop shelly-3` gives a real „Antwortet nicht“
  tile, but the switch-off and delete requests must stay simulated.

**Deviations, not done, open questions**

- Deviations from the contract: none.
- Details the contract leaves open, decided by the skills and recorded in the README: after a failure the focus goes
  back to „Schließen“ / „Abbrechen“ (as the artboards' `autofocus`); during „Trotzdem löschen“ the spinner sits in
  that button (skill `portal-design`, "a button that saves"), the red button keeps „Erneut versuchen“ disabled;
  „Trotzdem löschen“ stays visible (disabled) while „Erneut versuchen“ runs, so the buttons do not jump. „Abbrechen“
  of the switch-off and the delete dialog stays enabled while the request without force runs (as in the check-in
  dialog); the request then finishes in the background – success still shows its snackbar (and navigates / reloads).
  - Decision pkrantz (in the chat, 26.12.2026): „ja, Abbrechen sperren“ – in the switch-off and the delete dialog
    „Abbrechen“ (and closing the dialog by Escape or a click outside) is disabled while a request runs, with or
    without force; a click on „Abbrechen“ must never let a switch-off or a delete happen in the background. This also
    removes the case under "Not done".
- Not done: closing the switch-off dialog with „Abbrechen“ while the request still runs and the request then fails
  leaves the tile as it was – only a close after a shown failure asks again (question 6 names „Schließen“ after a
  failed attempt). Not checked in the browser (next role).
- Open questions: none.

### Fix after the maintainer's decision

„Abbrechen“ disabled while a request runs (decision pkrantz, 26.12.2026, under "Deviations, not done, open
questions") – **changes what the user sees**: during „Wird ausgeschaltet …“ and during „Trotzdem löschen“ the dialogs
can no longer be closed. Escape and a click outside were closed already (`disableClose: true`).

- `schaffbar-portal/src/app/wifi-relays/components/switch-off-wifi-relay-dialog/switch-off-wifi-relay-dialog-modal.component.html`
  – „Abbrechen“ `[disabled]="isSwitchingOff()"` (states `switchingOff` and `switchedOff`).
- `schaffbar-portal/src/app/wifi-relays/components/delete-wifi-relay-dialog/delete-wifi-relay-dialog-modal.component.html`
  – „Abbrechen“ `[disabled]="isDeleting()"` (every request, with or without force; before only the forced one).
- Specs: `…switch-off-wifi-relay-dialog-modal.component.spec.ts` and `…delete-wifi-relay-dialog-modal.component.spec.ts`
  expect „Abbrechen“ disabled while switching off / deleting (also during „Erneut versuchen“ after „Relais antwortet
  nicht“); after a failure it is enabled again and gets the focus (unchanged tests).
- `schaffbar-portal/src/app/wifi-relays/README.md` – new entry "No closing while a request runs" under "Dialogs …".
- Browser-check hints above updated („Abbrechen“ disabled during the delayed answers of both dialogs).
- The case under "Not done" (closing the switch-off dialog while its request runs) can no longer happen – a failure is
  always shown, and „Schließen“ then asks the state again.
- `npm run check`: **passes, 144 spec files, 988 tests**.

### Fix after the browser check

- **Finding 1** (spinner above the text) – **changes what the user sees**: the spinner now sits next to the text of a
  waiting button, everywhere the global class is used (both dialogs, „Neu abfragen“ and „Verbindung testen“ of the
  relay detail, „Einchecken“ / „Auschecken“). `schaffbar-portal/src/styles.scss`: the selector of the global class is
  `mat-spinner.button-spinner` instead of `.button-spinner` – Material's own `display: block` of the spinner has the
  same specificity as one class and is loaded later, so it won; element + class outweighs it without `.mat-mdc-*` or
  `!important` (skill `portal-design`, "Material"). Every use in the templates is a `<mat-spinner class="button-spinner">`,
  so nothing else changes; the comment of the class says why. Not checked in a browser (this role uses none) – the
  next browser check should look at a waiting button once.
- **Finding 2** (focus on `<body>`, `cdkFocusInitial` warning) – changes only where the focus is: while a request runs
  it is on the dialog's content instead of the page; nothing visible (no focus ring on the content). The warning came
  from the dialog's focus recapture on a click outside (`disableClose`): with the focus outside the dialog it looked for
  the disabled „Abbrechen“. `…/switch-off-wifi-relay-dialog/switch-off-wifi-relay-dialog-modal.component.{ts,html,scss}`
  and `…/delete-wifi-relay-dialog/delete-wifi-relay-dialog-modal.component.{ts,html,scss}`: `mat-dialog-content`
  gets `#content` and `tabindex="-1"` (`:focus` without outline); the existing `afterRenderEffect` focuses it when
  the request starts (`isSwitchingOff` / `isDeleting`, also for „Erneut versuchen“ and „Trotzdem löschen“) and, as
  before, „Schließen“ / „Abbrechen“ after a failure. Specs: both modal specs expect the content focused while a
  request runs; both service specs (real `MatDialog`) click the backdrop during the request and expect the focus in
  the dialog, the dialog still open and no `console.warn` – without the fix that test fails with exactly the warning.
  `schaffbar-portal/src/app/wifi-relays/README.md` ("The dialog waits for its request") says where the focus is now.
- `npm run check`: **passes, 144 spec files, 992 tests**.

### Fix after the review

- **Finding 3** (skills `portal-api` and `portal-dialog` behind the code) – does not change what the user sees; only the
  skills, no portal code.
  - `.agents/skills/portal-api/SKILL.md`, "Errors from the backend": `withoutErrorSnackbar()` goes into the options of
    `put` / `post` / `delete` (with query parameters `{ ...options, params }`); besides `checkInCustomer` /
    `checkOutCustomer` now also `switchOffWifiRelay` / `deleteWifiRelay` turn the snackbar off (2026-12-26, issue #51).
  - `.agents/skills/portal-dialog/SKILL.md`: "Dialog of one feature" – the "Why" names the WLAN relay with the
    person, tool and reader, and a new paragraph names `delete-wifi-relay-dialog` and `switch-off-wifi-relay-dialog` as
    dialogs of one feature without a guard or a blocked state that wait for their request; "A dialog that waits for
    its request" – the two relay dialogs next to check-in / check-out, and `confirmed` may emit a result type
    (`DeleteWifiRelayDialogChoice { force }`); "Confirmations" – the dialogs of their own are now the deletes of a
    person, a tool, a reader and a WLAN relay and the switch-off of a WLAN relay.
- `npm run check`: **passes, 144 spec files, 992 tests** (unchanged – no code changed).

### Fix after the second browser check

- **Finding 1 of "Check after the fixes"** (the `cdkFocusInitial` warning on a click outside during a request) – no
  code changed, as pkrantz decided; nothing the user sees changes. `schaffbar-portal/src/app/wifi-relays/README.md`,
  "Dialogs …": new entry "Known console warning" (once per click outside while a request runs; accepted, nothing
  visible, the dialog stays open, the focus inside). Note: the backdrop tests of both dialog service specs ("Fix after
  the browser check") pass in the test environment, but the real browser still logs the warning – they prove the focus
  stays in the dialog, not the absence of the warning in Chromium. `npm run check` not run again – only the README
  changed (a Markdown file under `src/`; `npx prettier --check` on it passes).

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

Checked on 26.12.2026: the dev server on `http://localhost:4200` (started for the check, stopped afterwards), the local
backend on port 5000, Playwright MCP (Chromium, headless), **1440 × 1000**. In every call that navigated: `unrouteAll`,
then every request to the backend except `GET` intercepted – aborted, or answered with `route.fulfill`. After the check
`GET /api/v1/wifi-relays` still returns the three relays `172.28.10.10`, `.11`, `.12`. Screenshots in
`/tmp/claude-1000/s/487094985208/scratchpad/` (`01-…png` … `23-…png`).

**Looked at**

- **List `/wifi-relays`** (real data, three relays): last column with the ⋯ button („Aktionen für `<IP>`“),
  `aria-expanded` true when it is open; menu „Details“, divider, „Relais löschen …“ in red (`danger-menu-item`, delete
  icon). Opening the menu does not open the detail page; „Details“, the row click and the IP link each open the detail
  page. No sideways scrolling. (`01-list.png`, `02-list-menu.png`)
- **Detail `/wifi-relays/<id>`**, `GET …/state` simulated:
  - `ON` – „Relais ausschalten …“ (outlined, power icon) right of „Neu abfragen“, as the artboard; header ⋯ after the
    reload icon with only „Relais löschen …“; danger zone last, the same width as both cards (800 px each, same x),
    text and outlined red „Relais löschen …“ as in the contract. No sideways scrolling. (`11-detail-on.png`,
    `12-detail-header-menu.png`)
  - `OFF`, `UNREACHABLE` and the first query (delayed answer: tile „Wird abgefragt …“) – the button is not there.
    (`18-…png`, `20-card-first-query.png`, `22-card-off.png`)
- **Switch-off dialog** (`PUT …/switch-off` simulated):
  - `confirm` – `role="alertdialog"`, title, card with the power icon in `--info` (`#1a5fb4`), „Shelly 1 Gen3“ without
    „· nicht zugeordnet“, IP in mono, both sentences; focus on „Abbrechen“, navy „Relais ausschalten“ (`nav-button`).
    „Abbrechen“ here sent nothing (no `GET …/state`). (`14-sw-confirm-dlg.png`)
  - delayed answer – „Wird ausgeschaltet …“, `aria-busy="true"`, spinner, both buttons disabled; Escape and a click
    outside leave the dialog open. (`15-sw-pending-dlg.png`)
  - `409` `WIFI_RELAY_NOT_SWITCHED_OFF` – red box with `role="alert"` and the texts of the contract, „Schließen“
    (focused) and „Erneut versuchen“, no snackbar. „Schließen“ → one `GET …/state`: the button says „Wird abgefragt …“
    and the tile keeps „Eingeschaltet“, then (`UNREACHABLE`) „Antwortet nicht“, „Zustand unbekannt“ and the hint, and
    „Relais ausschalten …“ is gone. (`16-sw-409-dlg.png`, `17-card-requery-during.png`,
    `18-detail-after-409-unreachable.png`)
  - `500`, then an aborted request on „Erneut versuchen“ (a second `PUT`) – box „Ausschalten hat nicht geklappt“ with its
    text, no snackbar; „Schließen“ → one `GET …/state` (`OFF` → „Ausgeschaltet“). (`19-sw-500-dlg.png`)
  - delayed `204` – the dialog closes, snackbar „WLAN-Relais 172.28.10.10 ausgeschaltet“, one `GET …/state` with
    „Wird abgefragt …“ while the tile keeps its state, then „Ausgeschaltet“, the button gone, the time line updated.
    (`21-sw-success-requery.png`, `22-card-off.png`)
- **Delete dialog** (`DELETE …/wifi-relays/<id>` simulated; the query string read in the route):
  - `confirm` from the list menu, the header menu and the danger zone – title „WLAN-Relais `<IP>` löschen?“, card with
    the wifi icon in `--text-2`, type, IP in mono, both sentences, focus on „Abbrechen“, red filled „Ausschalten &
    löschen“; the dialog fits without scrolling (`scrollHeight` = `clientHeight`). (`03-del-confirm.png`)
  - delayed answer – „Wird ausgeschaltet …“, `aria-busy`, spinner, „Abbrechen“ disabled; Escape and a click outside
    leave it open. (`04-del-pending-dlg.png`)
  - `409` – box „Relais antwortet nicht – nichts gelöscht“ and its text; „Abbrechen“ (focused), outlined red „Trotzdem
    löschen“, red „Erneut versuchen“; no snackbar. (`05-del-409-dlg.png`)
  - „Erneut versuchen“ after the `409` (delayed `409` again) – sent without `force`; „Wird ausgeschaltet …“, „Trotzdem
    löschen“ stays in place, disabled, „Abbrechen“ disabled, the box hidden while it runs. (`06-…png`)
  - „Trotzdem löschen“ (delayed `204` for `?force=true`) – the spinner in „Trotzdem löschen“, no „Wird ausgeschaltet …“,
    all three buttons disabled; then closed, snackbar „WLAN-Relais 172.28.10.10 gelöscht“, the list reloaded (the `GET`
    answered without the row: „2 Relais“). (`07-…png`, `08-del-force-done.png`)
  - `500` without force – box „Löschen hat nicht geklappt“, „Abbrechen“ (focused) and „Erneut versuchen“, no snackbar;
    „Erneut versuchen“ sent the delete without `force` again. (`10-del-500-dlg.png`)
  - detail page: `409` → „Trotzdem löschen“ → `500` (box „Löschen hat nicht geklappt“) → „Erneut versuchen“ sent
    `?force=true` again → `204`: to `/wifi-relays`, snackbar „WLAN-Relais 172.28.10.11 gelöscht“. Also a delayed `204`
    without force from the danger zone: to the list with the snackbar. (`23-del-force-500-dlg.png`,
    `13-detail-deleted-to-list.png`)
  - a second opening after a failed attempt shows `confirm` again, with the other relay's IP address.
- German texts everywhere, no translation keys. Console: no zod error, no Angular error – only the simulated `409` /
  `500` / aborted requests as "Failed to load resource" and the warning below.
- The header ⋯ menu (question 5) and the tile asked again after a failed switch-off (question 6) differ from the
  artboards `WifiRelayDetail` / `RelaySwitchOffDialog` – recorded in `wifi-relays/README.md`; the artboards are out of
  date there, no finding.

**Findings**

1. **should** – the spinner in a waiting button sits on a line of its own, above the text: the button is 40 px high,
   its label 33 px, so „Wird ausgeschaltet …“ / „Trotzdem löschen“ are pushed down and cut at the bottom edge. Detail
   and list, switch-off and delete dialog, every pending state, 1440 wide. The global `.button-spinner` in
   `schaffbar-portal/src/styles.scss` sets `display: inline-block`, but the rendered `mat-spinner` has
   `display: block` (Material's own style wins). Skill `portal-design` expects a small spinner inside the button with
   its text kept. This is not new in this task: the same happens to „Wird abgefragt …“ of the state card (#50), and so
   probably to every button that uses the class (check-in, check-out). Fix it in the global class, not per dialog.
   Screenshots `04-del-pending-dlg.png`, `06-del-retry-pending-dlg.png`, `07-del-force-pending-dlg.png`,
   `15-sw-pending-dlg.png`, `17-card-requery-during.png`.
   - Decision pkrantz (in the chat, 26.12.2026): „ja, beide Empfehlungen“ – fixed in this task in the global
     `.button-spinner`, so every button that uses it (also check-in and check-out) shows the spinner next to its text.
   - State: fixed (role portal, called again, 26.12.2026 – "Fix after the browser check" in section 3)
2. **should** – when the first request of a dialog starts, the console warns `Element matching '[cdkFocusInitial]' is
   not focusable`, and while the request runs the focus is on `<body>` (both dialogs, 1440 wide). The clicked button and
   „Abbrechen“ (`cdkFocusInitial`) are both disabled, and the CDK focus trap tries to move the focus back to „Abbrechen“.
   After the answer the focus is back on „Schließen“ / „Abbrechen“, as the README says. The README accepts that „the
   focus falls to the page“, but the warning was not expected. Seen twice in the console log of the session; no
   screenshot.
   - Decision pkrantz (in the chat, 26.12.2026): „ja, beide Empfehlungen“ – while a request runs the focus stays
     inside the dialog (for example on the dialog itself or its status line, as the skills allow) and the console shows
     no `cdkFocusInitial` warning; after the answer the focus goes back as the README says.
   - State: fixed (role portal, called again, 26.12.2026 – "Fix after the browser check" in section 3)

**Not checked**

- The phone – deferred (skill `portal-design`, "Phone", #9).
- A real switch-off or delete against the backend or the Shelly mocks – it would write or switch. Every `PUT` /
  `DELETE` was simulated, with a body of `{"status":409,"code":"WIFI_RELAY_NOT_SWITCHED_OFF"}`, not compared with the
  backend's real problem body.
- A `404` of the switch-off or the delete (only `500` and an aborted request for the generic box); the English texts;
  dark mode; Tab order beyond the focused button.

### Check after the fixes

Checked again on 26.12.2026 for review finding 1, after the portal's "Fix after the browser check" (section 3). Same
setup: a dev server started for the check and stopped afterwards, the backend on port 5000, 1440 × 1000; in every call
that navigated `unrouteAll`, then every request except `GET` blocked or answered with `route.fulfill` (delayed `409` /
`500` / `204`). After the check the three relays are still there, Erika Musterfrau still has no session, and the
session of `0ea65e63-…` is unchanged. Screenshots `r1-…png` … `r7-…png` in `/tmp/claude-1000/s/487094985208/scratchpad/`.

**Looked at**

- **Waiting button – fixed everywhere it was looked at.** The spinner renders `inline-block` and sits next to the text,
  on the same line: spinner 16 px, label 18 px, both centred in the 40 px button (for example „Wird ausgeschaltet …“:
  button y 596–636, spinner 609–625, label 606–624). Looked at in:
  - the switch-off dialog („Wird ausgeschaltet …“) – `r1-sw-pending-actions.png`;
  - the delete dialog: „Wird ausgeschaltet …“, again after „Erneut versuchen“ with „Trotzdem löschen“ disabled beside
    it, and the spinner in „Trotzdem löschen“ – `r2-…png`, `r3-…png`, `r4-del-force-pending-actions.png`;
  - the check-in dialog („Wird eingecheckt …“, user `334e50c6-…`, `PUT …/check-in` delayed `500`) –
    `r5-checkin-pending-actions.png`;
  - the check-out dialog („Wird ausgecheckt …“, user `0ea65e63-…`, `PUT …/check-out` delayed `500`) –
    `r6-checkout-pending-actions.png`;
  - „Wird abgefragt …“ of the state card (`GET …/state` delayed) – `r7-card-requery.png`.
- **Focus while a request runs – fixed in both new dialogs.** While the request runs the focus is on
  `mat-dialog-content`, inside the dialog and without a visible outline. This holds for the first request, for
  „Erneut versuchen“ and for „Trotzdem löschen“. After the answer it is back on „Schließen“ (switch-off) or
  „Abbrechen“ (delete). Escape does not close the dialog and logs nothing; Tab moves the focus to the dialog container
  (every button is disabled), still inside the dialog.
- **Console – no warning when a request starts.** There is no warning when the request starts, on Escape or on Tab.

**Findings**

1. **should** – the `cdkFocusInitial` warning is still logged when someone **clicks outside** a dialog while its
   request runs: `Element matching '[cdkFocusInitial]' is not focusable`, once per click. Switch-off and delete
   dialog, 1440 wide.
   - The dialog stays open, and afterwards the focus is on the dialog container, still inside the dialog.
   - A click outside in the confirm or failure state logs nothing.
   - Section 3 says the service specs click the backdrop and see no `console.warn`; the real browser does log it.
   - In the first check above the warning was logged after Escape and a click outside during the request, so it most
     likely came from that click then too.
   - The focus part of finding 2 is fixed; this part is not. No screenshot (console only).
   - Decision pkrantz (in the chat, 26.12.2026): „ja, Warnung im README notieren“ – the warning stays; the role portal
     notes it in the feature's README as a known console warning (nothing visible, the focus stays inside the dialog).
   - State: not fixed – the warning stays (decision pkrantz, 26.12.2026); noted in the feature's README by the role
     portal, called again, 26.12.2026 – "Fix after the second browser check" in section 3.

**Noticed outside this task** – not a finding of #51:

- In the check-in and check-out dialogs the focus is still on `<body>` while the request runs. The focus fix was made
  only in the two relay dialogs. Without a click outside they log no warning.
  - Decision pkrantz (in the chat, 26.12.2026): an issue of its own, drafted by the main session.
  - State: issue #52 „Fokus fällt beim Ein- und Auschecken aus dem Dialog, solange die Anfrage läuft“ created by the
    main session on pkrantz's word, 26.12.2026.

**Not checked**

- A click outside during a request in the check-in and check-out dialogs (whether they log the warning too).
- The phone, dark mode, the English texts.

## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

Reviewed on 26.12.2026 against base `54fff57` (`git diff 54fff57…` incl. the staged new files, `git status`). Looked
at: every changed and new file of the backend (client, both use cases, exception, service, event factory, payload,
event type, controller; client, use case, service, controller and acceptance tests, fixture), the aggregate README,
`docs/ddd-overview.md`, both Bruno requests, the Shelly mock README, the four backend skills; in the portal the API
service, model, both stores, both dialogs (modal, service, scss, specs), the state card, list and detail page (ts,
html, scss, specs), `styles.scss`, `de.json` / `en.json`, the feature README; against `AGENTS.md`,
`schaffbar-backend/AGENTS.md`, `schaffbar-portal/AGENTS.md`, the skills `backend-{aggregate,use-case,rest-api,testing}`,
`portal-{dialog,design,api}` (and the check-in dialog, `rfid-reader-detail`, `RfidReaderDelete` as precedents) and the
artboard `RelayRemoveDialog`. Every row of "Contract" is built as decided (paths, `force`, `204` / `404` / `409` /
`400`, WR-7 / WR-8 with "Enforced in" and "Why", the event with `switchedOff`, no event for the switch-off, the off URL
from `WifiRelayType`, texts de/en, the portal behaviour of both dialogs, the tile asked again after a failure);
nothing outside "Scope" changed except `styles.scss`, which the maintainer decided in section 4. `mvn -q test` and
`npm run check` were not run – no finding depends on them; the test counts of sections 2 and 3 are taken as reported
(the 22 new client cases were counted in the code and match).

1. **must** – `schaffbar-portal/src/styles.scss:308` and the focus fix in
   `switch-off-wifi-relay-dialog-modal.component.{ts,html,scss}` / `delete-wifi-relay-dialog-modal.component.{ts,html,scss}`
   ("Fix after the browser check", section 3): both change what the user sees – the spinner of every waiting button,
   also „Einchecken“ / „Auschecken“ outside this feature, and where the focus is while a request runs – but nobody has
   looked at them in a browser since; section 4 sets both findings to "fixed" on the portal role's word, and the
   portal role says itself it uses no browser. Rule: `schaffbar-portal/AGENTS.md`, "Definition of done" 3 („A UI change
   is looked at on the desktop“). Change: a short browser re-check (a waiting button in one of the new dialogs and in
   the check-in dialog; the focus and the console during a request) before the merge. State: open.
   - Decision pkrantz (in the chat, 26.12.2026): „ja, beide Empfehlungen, dann verify“ – the role verify checks again
     after the review fixes (a waiting button in a new dialog and in check-in, the focus and the console during a
     request).
   - State: fixed (role verify, called again, 26.12.2026 – "Check after the fixes" in section 4; one should left there:
     the `cdkFocusInitial` warning on a click outside during a request)
2. **should** – `.agents/skills/backend-use-case/SKILL.md:355` (code block of "Client") still shows
   `askState(…) { … }` as the one shared helper and no `switchOff`, while the rule below it (line 366) and
   `WifiRelayClient` name `send` as the place every call shares – the skeleton contradicts its own rule (`AGENTS.md`
   "Decisions": a convention lives in its skill). Line 368 is also left unwrapped. Change: update the skeleton to the
   two public methods with `send` (or cut it down to `getState` + `send`) and wrap the line. State: open.
   - State: fixed (role backend, called again, 26.12.2026 – "Fix after the review" in section 2)
3. **should** – `.agents/skills/portal-api/SKILL.md:207–210` says `withoutErrorSnackbar()` goes into the options of
   „`put` / `post`“ and „Only `checkInCustomer` / `checkOutCustomer` do it“; `.agents/skills/portal-dialog/SKILL.md:153`
   and `:181–182` name only the deletes of a person, a tool and a reader as dialogs of their own. Both are no longer
   true: `switchOffWifiRelay` / `deleteWifiRelay` (a `DELETE`) turn the snackbar off, and `delete-wifi-relay-dialog`
   is a fourth delete dialog of one feature (and a second dialog that waits for its request). Rule: `AGENTS.md`
   "Decisions" (a convention in its skill, changed in the same step). Change: add the two WLAN relay requests (and
   `delete`) to portal-api and the relay's delete dialog to the lists of portal-dialog. State: open.
   - State: fixed (role portal, called again, 26.12.2026 – "Fix after the review" in section 3)
4. **should** – `schaffbar-backend/core-pos/src/test/java/de/schaffbar/core_pos/integration/WifiRelayAcceptanceTest.java:80–103`:
   the side without force sends a real `GET /rpc/Switch.Set?id=0&on=false` to port 80 of `127.0.0.1` of whatever
   machine runs the build. Skill `backend-testing`, "What needs a test" (lines 46–48): an acceptance test through the
   endpoint that would call a real address „is not written“; the spec's hint allowed it only for „an address that
   refuses at once on every test machine“, which `127.0.0.1:80` is not – on WSL it is dropped until the connect
   timeout, on a machine with a web server on port 80 that server gets the request. The `409` is robust, the way to it
   (and the duration) depends on the machine; the rejected side of WR-8 is already proven in `WifiRelayDeleteTest`
   with a mocked client. Change: keep only the forced side (and the relay still there before it) in the acceptance
   test – or record the exception with its reason in `backend-testing`; the maintainer decides. State: open.
   - Decision pkrantz (in the chat, 26.12.2026): „ja, beide Empfehlungen“ – the acceptance test keeps only the forced
     delete (no relay is called); the delete without force stays proven in `WifiRelayDeleteTest`. No exception in the
     skill.
   - State: fixed (role backend, called again, 26.12.2026 – "Fix after the review" in section 2)

No finding in: the contract rows, the backend rules and their places (client without `default`, the use cases'
`ensure…`, existence before the device, the service delete as `RfidReaderService`), the aggregate README and its
"Enforced in" lines, Bruno, `ddd-overview.md`, the Shelly mock README, the translations (both languages, same keys, no
seconds), the portal structure (modal inputs / outputs only, service with `bindings`, `role: 'alertdialog'`,
`disableClose`, result in the store cleared before opening, the caller builds the command), the feature README, and
the tests of each rule (client failures and timeouts, `InOrder` switched off before deleted, no client call with force
or for an unknown id, every dialog state and the force choice, the tile asked again only after a failure). Not
reviewed: the browser (not this role), the phone (deferred, #9), dark mode.
