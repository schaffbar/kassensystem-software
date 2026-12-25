# Staff create, view and edit WLAN relays as a feature of their own, next to the RFID readers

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

- **Source:** issue #49 "WLAN-Relais anlegen, anzeigen und bearbeiten" (first sub-issue of #28 "WLAN-Relais als
  eigenes Feature (WifiRelay)", phase 1, step 1 of "Vorgehen"); artboards `WifiRelays` (Tweak `list` = `filled` /
  `empty` / `noResults`), `WifiRelayDetail` (Tweaks `assigned` = `false`, `relay` = `off`, `test` = `idle`; `load` =
  `notFound`), `WifiRelayEditDialog` (Tweaks `mode` = `new` / `edit`, `state` = `ipTaken`, `toolName` empty)
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

Today a WLAN relay exists only as two fields of a tool (type and IP address in the tab "Hardware"). As the first,
separately deployed step towards relays as a feature of their own (#28), staff get a page "WLAN-Relais" under
"Hardware" next to the RFID readers: a list of all relays, a detail page and one dialog to add and to edit a relay
(type, IP address, socket name). Nothing else changes yet – the tool keeps switching over its own fields, and a relay
has no tool in this step.

### Today

**Backend** (`schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`)

- The relay is part of the tool (`domain/tool/README.md`): fields `wlanRelaisType` (`WlanRelaisType`) and `ipAddress`;
  rules T-4 (IP address unique among tools, `ToolService.setWlanRelais()`, `IpAddressAlreadyUsedException`,
  `IP_ADDRESS_ALREADY_USED`, `409`), T-5 (IP address required with a type), T-6 (protocol, path and on/off commands
  follow from the type, not stored – `domain/tool/WlanRelaisType.java`: `SHELLY_1`, `SHELLY_2` → `http`,
  `/relay/0?`, `turn=on` / `turn=off`; `SHELLY_1_GEN3` → `http`, `/rpc/Switch.Set?`, `id=0&on=true` /
  `id=0&on=false`), T-7 (clearing resets both), T-23 (`/device/init` refuses a switch box whose tool has no relay).
- Endpoints `PUT` / `DELETE /api/v1/tools/{toolId}/wlan-relais`, use cases `use_case/ToolSetWlanRelais`,
  `use_case/ToolClearWlanRelais`, events `TOOL_WLAN_RELAIS_SET` / `TOOL_WLAN_RELAIS_CLEARED`.
- `shared/id/IpAddress.java` – four decimal octets 0–255, ASCII digits only, no sign, no leading zero (`"01"` is
  rejected), so one address has exactly one accepted spelling; a broken value answers `400`.
- `shared/exception/IpAddressAlreadyUsedException.java` – message and code name a tool; its portal text
  (`shared.errors.IP_ADDRESS_ALREADY_USED`) is „Die IP-Adresse gehört schon zum WLAN-Relais eines anderen Werkzeugs.“
- Reference aggregate for the new one: `domain/rfid_reader/` (entity with `socketName` as optional free text, R-1
  MAC address unique in the service plus a unique column, `RfidReaderController` with list, detail, create with
  `Location`, update), use cases `RfidReaderCreate` / `RfidReaderUpdate`, `read_facade/RfidReaderReadFacade`.
- Rule ids in use: `C`, `R`, `RT`, `T`, `TA`, `TC`, `TU`, `WS`, `WU` – `WR` is free.
- The last migration is `V16__workshop_usage_entry_and_exit_source.sql`.
- Example data: `core-pos/data/seed.mjs` (API seeder: tools, readers, tags) and `core-pos/data/users.sql` – neither
  has a relay or an IP address.

**Portal** (`schaffbar-portal/src/app/`)

- The relay of a tool is edited in the tab "Hardware": `tools/components/tool-wlan-relais/` (type select, IP field
  with `IP_PATTERN`, the commands below it), the templates of the commands in `tools/tool.model.ts`
  (`wlanRelaisCommands`, section `// WLAN relais`), the enum `shared/models/wlan-relais-type.ts`, the labels
  `tools.wlanRelaisTypes.*`. `IP_PATTERN` accepts leading zeros (`01`, `001`) that the backend's `IpAddress` rejects.
- Reference feature `rfid-readers/`: list page with search, chips and table (`pages/rfid-reader-list/`), detail page
  without tabs (`pages/rfid-reader-detail/`), edit dialog `components/update-rfid-reader-form/` with the field error
  of R-6 against the loaded list (`rfid-reader.validators.ts`, `RfidReadersStore` `providedIn: 'root'` read by the
  detail page); every list and detail page has a reload icon button in its header.
- Loading and errors: all pages still show the progress bar and the red line `shared.errors.loadFailed` (issue #3,
  open); no detail page has a "… nicht gefunden" card yet – an unknown id shows the same error line.
- Navigation `core/navigation/navigation.component.ts`, group "Hardware": RFID-Tags, RFID-Lesegeräte. Features in
  `eslint.config.js`: `dashboard`, `rfid-readers`, `rfid-tags`, `tools`, `users`.

**Prototype** (`docs/prototype/`, synced 25.12.2026 – the sync of `WifiRelayEditDialog`, `canvas.json`,
`README.md` and `sync.sha256` is in the working tree, not committed yet). The three artboards and the issue's eight
screenshots (downloaded from the issue and looked at) show the whole feature of #28: tool column, filter chips
"Alle / Zugeordnet / Nicht zugeordnet", an info banner for free relays, a ⋯ menu per row, "Aktueller Zustand",
"Verbindung testen", the card "Werkzeug" and the danger zone. #49 builds only the parts the issue names (contract
below). The detail page's commands show a third line "Zustand: http://<IP>/relay/0" (Gen1) or
"…/rpc/Switch.GetStatus?id=0" (Gen3) that `WlanRelaisType` does not have; the dialog shows only "Ein" and "Aus".

**Data** (read-only against the running backend, 25.12.2026): `GET /api/v1/wifi-relays` answers `404` (no such
endpoint); `GET /api/v1/tools` – some tools have a relay (`SHELLY_1_GEN3`, IP addresses `192.168.1.x`). These stay
on the tools and are not copied in #49 (migration is #28 step 4). The new table starts empty, so no existing data can
break a rule of this task.

### Contract

| Decision | Settled |
| --- | --- |
| **Aggregate** `WifiRelay` in `domain/wifi_relay/`, id `WifiRelayId` (UUID, `shared/id/`); fields `type` (`WifiRelayType`, required), `ipAddress` (`String`, required, unique – read as `IpAddress`), `socketName` (`String`, optional), `createdAt`, `updatedAt` (`@Version`) | decided – issue #49 "Backend"; names `WifiRelay…` in code, database, events and portal, the UI says „WLAN-Relais“ (#28) |
| **`WifiRelayType`** – enum in `domain/wifi_relay/` with `SHELLY_1`, `SHELLY_2`, `SHELLY_1_GEN3` and the same protocol, path, on and off command as `WlanRelaisType` – a copy; `WlanRelaisType` is not touched and both go together with the tool fields in #28 step 5 (the copy stays) | decided – issue #49 ("vorerst eine Kopie von `WlanRelaisType`") |
| **Table** `schaffbar.wifi_relay` – new migration `V17__wifi_relay.sql`: `id UUID` PK, `type VARCHAR(255) NOT NULL`, `ip_address VARCHAR(255) NOT NULL UNIQUE`, `socket_name VARCHAR(255)`, `created_at`, `updated_at` `TIMESTAMP WITHOUT TIME ZONE NOT NULL`, `GRANT ALL … TO schadmin`; no foreign key | decided – skill `backend-aggregate` ("A new aggregate"); the unique column as R-1 (MAC address): the table is new, so there are no duplicates that would block the migration (unlike R-6, "Why") |
| **WR-1** – „A WLAN relay has a type“ – `@NotNull` on command and request body, `400` | decided – issue #49 ("Typ und IP-Adresse sind Pflicht") |
| **WR-2** – „A WLAN relay has an IP address in the form `192.168.10.42`“ – `@NotNull @Valid IpAddress` on command and request body, the format is the `IpAddress` value object; `400` | decided – issue #49; the format of `IpAddress` as on the tool |
| **WR-3** – „The IP address of a WLAN relay is unique among all WLAN relays“ – **condition:** another relay with the same `ipAddress` string; `IpAddress` accepts one spelling per address, so equal strings are equal addresses; **checked:** on create and on update – the relay being updated keeps its own address (as T-4); **not** compared with `Tool.ipAddress` in this step | decided – issue #49 ("eindeutig unter den Relais (`409`, im Dialog `ipTaken`). Ob sie schon an einem Werkzeug steht, prüft erst die Umstellung (#28, Schritt 4)") |
| WR-3 – **where it lives** | decided – other rows of the same aggregate → `WifiRelayService.createWifiRelay()` / `updateWifiRelay()` (skill `backend-aggregate`, "Where a rule lives"), plus the unique column (as R-1) |
| WR-3 – **exception and code** – new `shared/exception/WifiRelayIpAddressAlreadyUsedException`, `CODE = "WIFI_RELAY_IP_ADDRESS_ALREADY_USED"`, `409`; message with the IP address and the id of the relay that has it | decided – skill `backend-aggregate`: an existing exception is used only when its code and portal text fit – `IP_ADDRESS_ALREADY_USED` says "eines anderen Werkzeugs" and belongs to the tool, which stays as it is (#28 "Vorgehen", 24.12.2026) |
| WR-3 – **error text** `shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED` – de: „Diese IP-Adresse hat schon ein anderes WLAN-Relais. Jede IP-Adresse gehört zu genau einem Relais.“ – en: „Another Wi-Fi relay already has this IP address. Each IP address belongs to exactly one relay.“ | decided – the de text of `WifiRelayEditDialog` (`ipMsg` without a tool); en term "Wi-Fi relay" as in `en.json` since 02.12.2026 |
| WR-3 – **existing data** | decided – none: the table is new; the IP addresses on the tools are not compared (row WR-3) |
| WR-3 – **"Why"** below the rule in the README: the IP address is not compared with the old fields of the tool until #28 step 4 – a relay may get an address a tool still has; step 4 migrates by that address (dated 24.12.2026, #28) | decided – issue #49 / #28 "Vorgehen" |
| **WR-4** – „The protocol, the path and the on/off commands of a WLAN relay follow from its `WifiRelayType` – not stored per relay, not user-settable“ – enforced in `WifiRelayType` | decided – as T-6; issue #49 ("die Befehle aus dem Typ (nicht einstellbar)") |
| **Socket name** – optional free text without a rule (attribute row in the README like `RfidReader.socketName`, no rule id); the portal sends `null` for an empty field; no length check (column 255, the same as the reader) | decided – #28, 24.12.2026 ("nur die Beschriftung der Steckdose – optional, Freitext, ohne Regel, wie beim Lesegerät") |
| **Endpoints** (`domain/wifi_relay/web/WifiRelayController`, `/api/v1/wifi-relays`): `GET /` → `200` list (no filter); `GET /{wifiRelayId}` → `200` / `404`; `POST /` body `{type, ipAddress, socketName}` → `201` with `Location: /api/v1/wifi-relays/{id}` / `400` / `409`; `PUT /{wifiRelayId}` body `{type, ipAddress, socketName}` → `204` / `400` / `404` / `409` | decided – issue #49 ("Endpunkte für Liste, Detail, Anlegen und Bearbeiten"), paths and status codes from skill `backend-rest-api`; the portal searches the list itself, as for readers |
| **Response** `WifiRelayApiDto(@NotBlank id, @NotNull type, @NotBlank ipAddress, socketName (nullable), @NotNull createdAt)`; requests `CreateWifiRelayRequestBody` / `UpdateWifiRelayRequestBody(@NotNull WifiRelayType type, @NotNull @Valid IpAddress ipAddress, String socketName)` | decided – skill `backend-rest-api`, nullability from the rows above |
| **`404`** – `ResourceNotFoundException.wifiRelay(id)`, `Resource.WIFI_RELAY`, for `GET /{id}` and `PUT /{id}` | decided – skill `backend-aggregate` ("A new aggregate", step 4) |
| **Events** – `AggregateType.WIFI_RELAY`; `WIFI_RELAY_CREATED` (id, type, ipAddress, socketName) on create, `WIFI_RELAY_UPDATED` (id, type, ipAddress, socketName) on update – one event for the dialog's one save | decided – issue #49 ("eigene Events (`WIFI_RELAY_…`)"), ADR 0002, skill `backend-aggregate` (one action, one event; as `RFID_READER_UPDATED`) |
| **Use cases and read facade** – `WifiRelayCreate`, `WifiRelayUpdate` (only forward), `WifiRelayReadFacade` | decided – skill `backend-use-case` (every change a use case, every query the read facade) |
| **Unchanged** – `Tool` and its fields, `PUT` / `DELETE /tools/{toolId}/wlan-relais`, `WlanRelaisType`, T-4 and `IP_ADDRESS_ALREADY_USED`, the events `TOOL_WLAN_RELAIS_*`, `/device/init`, the tab "Hardware" of the tool and the dashboard | decided – issue #49, #28 "Vorgehen" (pkrantz, 24.12.2026) |
| **Devices** – none: no device reads a relay in this step | decided – `/device/init` keeps reading the tool (issue #49) |
| **Portal feature** `wifi-relays/`, routes `/wifi-relays` and `/wifi-relays/:id` (`ROUTE.WIFI_RELAYS`), title key `sidebar.wifiRelays` „WLAN-Relais“; navigation entry in the group "Hardware" after „RFID-Lesegeräte“, icon `wifi` | decided – issue #49 ("unter „Hardware“, neben den RFID-Lesegeräten"), the navigation of the artboards; skill `portal-feature` ("A new feature") |
| **Type in the portal** – enum `shared/models/wifi-relay-type.ts` `WifiRelayType` (same values; `WlanRelaisType` stays for the tool); labels „Shelly 1“, „Shelly 2“, „Shelly 1 Gen3“ in this order | decided – the `WifiRelay…` naming of #28; labels and order from the artboards |
| **Commands** – the portal derives „Ein“ / „Aus“ from the type and the IP address, the same URLs as `WifiRelayType` / today's `wlanRelaisCommands` (a copy in the feature's model – features import nothing from each other); the backend sends no commands | decided – the dialog shows them for a type and an address that are not saved yet (artboard `WifiRelayEditDialog`); skill `portal-feature` ("One model per feature") |
| **List page** – header „WLAN-Relais“, subtitle „{{count}} Relais“ / „1 Relais“, reload icon button, main button „WLAN-Relais hinzufügen“ (opens the add dialog); search field (search label „WLAN-Relais durchsuchen“, placeholder „IP-Adresse oder Socket-Name“) over IP address and socket name, ignoring case; a table with the columns „Typ“ (plain text), „IP-Adresse“ (`mono`, a link to the detail page), „Socket-Name“ (`mono`, `orDash`); the whole row opens the detail page; order by IP address, numerically per octet (`192.168.10.9` before `192.168.10.31`); empty list: `schbar-empty-state` „Noch keine WLAN-Relais“ with the message „Ein WLAN-Relais schaltet den Strom eines Werkzeugs.“ and the button „WLAN-Relais hinzufügen“; no hit: „Kein WLAN-Relais gefunden“ / „Suchbegriff anpassen.“; no filter chips, no info banner, no badge „Nicht zugeordnet“, no line under the table about the state; loading and load error as on the reader list until #3 | decided – issue #49 ("Typ, IP-Adresse, Socket-Name; Suche nach IP-Adresse und Socket-Name"), artboard `WifiRelays`; reload button and header from skill `portal-design`; loading as `portal-design` "Loading and errors" (until #3); the IP address as a link keeps the row reachable by keyboard while there is no ⋯ menu (artboard: the IP cell is an `<a>`); texts, left-out parts and order: questions 1 (a) and 3 (a), pkrantz, 25.12.2026 |
| **Detail page** – breadcrumb „WLAN-Relais“ / IP address; header: icon tile `wifi`, title = IP address (`mono`), meta: type as neutral badge, socket name (`mono`, `orDash`); actions „Bearbeiten“ (outlined, opens the edit dialog) and the reload icon button; one column with the card „Einstellungen“ (text button „Bearbeiten“): „Typ“, „IP-Adresse“ (`mono`), „Socket-Name“ (`mono`, `orDash`), „Angelegt am“ (date), below „Befehle (aus dem Typ, nicht einstellbar)“ with „Ein:“ / „Aus:“ only – no line „Zustand“ (comes with #50); no badge „Nicht zugeordnet“ in the header | decided – issue #49 ("Einstellungen (Typ, IP-Adresse, Socket-Name, angelegt am), die Befehle aus dem Typ (nicht einstellbar), „Bearbeiten“"), artboard `WifiRelayDetail`; reload from skill `portal-design` ("Detail page"); questions 1 (a) and 2 (a), pkrantz, 25.12.2026 |
| **Unknown id** – `404` on `GET /wifi-relays/{id}`: instead of the content a neutral card „WLAN-Relais nicht gefunden“ / „Das Relais wurde vielleicht gelöscht, oder der Link ist veraltet.“ with „Zu den WLAN-Relais“ (link to the list), only the breadcrumb in the header; other load errors and loading as on the reader detail until #3 | decided – issue #49 (screenshot `load` = `notFound`), skill `portal-design` ("detail page with an unknown id") |
| **Dialog „WLAN-Relais hinzufügen“** – subtitle „Das Relais muss im WLAN der Werkstatt eine feste IP-Adresse haben.“; „Typ“ (select, preset „Shelly 1 Gen3“) and „IP-Adresse“ (placeholder `192.168.10.42`) side by side; „Socket-Name (optional)“ (placeholder „z. B. relay-laser“, below „Freier Text, z. B. wie die Steckdose am Werkzeug beschriftet ist.“); „Befehle (aus dem Typ)“ with „Ein:“ / „Aus:“ – `<IP-Adresse>` in the URLs while the field is empty; buttons „Abbrechen“ / „WLAN-Relais anlegen“; no closing line „Danach beim Werkzeug im Tab „Hardware“ zuordnen.“; after saving the list stays open | decided – artboard `WifiRelayEditDialog` `mode` = `new` (the preset: the workshop runs Shelly 1 Gen3, T-6 "Why"); the closing line left out: question 1 (a), pkrantz, 25.12.2026 |
| **Dialog „WLAN-Relais bearbeiten“** – subtitle „<IP-Adresse> · <Typ>“ of the saved relay; the same fields, filled; the commands follow the fields as typed; counter of unsaved changes, „Änderungen speichern“ enabled only after a change | decided – artboard `WifiRelayEditDialog` `mode` = `edit` (without "Zugeordnet zu …", issue #49), skill `portal-form` |
| **WR-3 in the portal** – both dialogs show an error at the field „IP-Adresse“ while the address belongs to another relay of the loaded list (the edited relay excluded), text = the error text of WR-3; the list store is the source, as `RfidReadersStore` for R-6; a `409` from a race comes as the snackbar of `shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED` | decided – artboard `WifiRelayEditDialog` `state` = `ipTaken`; as R-6 (`rfid-readers/README.md`, 2026-11-24) |
| **IP format in the portal** – the field accepts what `IpAddress` accepts (four decimal octets 0–255, no leading zero, nothing around it); error at the field „Bitte eine IP-Adresse wie 192.168.10.42 eingeben.“; required: the usual required error of `schbar-field-error` | decided – text from the artboard (`ipMsg`); format from `IpAddress` (a looser pattern would let the backend answer `400` with only "Speichern fehlgeschlagen") |
| **Success messages** – create: „WLAN-Relais {{ipAddress}} angelegt“, update: „WLAN-Relais {{ipAddress}} gespeichert“ (the new address after an edit, from the command) | decided – question 1 (a), pkrantz, 25.12.2026; pattern of `tools.messages.createTool` / `updateTool` |
| **Left out in #49** – column „Werkzeug“, card and tile „Werkzeug“, „Zugeordnet zu …“ in the dialog (#28 step 4); „Aktueller Zustand“, „Verbindung testen“ (#50); ⋯ menu, „Relais ausschalten …“, danger zone (#51); every other reference to a tool or the assignment (list rows above) until #28 step 4 | decided – issue #49 ("Was in Phase 1 noch fehlt"), question 1 (a), pkrantz, 25.12.2026 |

### Scope

**Backend** (`schaffbar-backend/core-pos/`)

- `shared/id/WifiRelayId` + `ValueObjectAssert.ValueObjectName.WIFI_RELAY_ID`; `shared/util/StringToWifiRelayIdConverter`.
- `shared/event/`: `AggregateType.WIFI_RELAY`, `EventType.WIFI_RELAY_CREATED` / `WIFI_RELAY_UPDATED`,
  `payload/WifiRelayEventPayload` (created and updated payload), `SchaffbarEvent.wifiRelayEvent(…)`.
- `shared/exception/WifiRelayIpAddressAlreadyUsedException`; `ResourceNotFoundException` – `Resource.WIFI_RELAY` and
  `wifiRelay(WifiRelayId)`.
- `domain/wifi_relay/`: `WifiRelay`, `WifiRelayType`, `WifiRelayCommands`, `WifiRelayRepository`,
  `WifiRelayPayloadMapper`, `WifiRelayEventFactory`, `WifiRelayViews`, `WifiRelayService`, `README.md` (attributes,
  enum, commands, WR-1 … WR-4 with "Enforced in", the "Why" of WR-3, events), `web/WifiRelayController`,
  `web/WifiRelayApiModel`.
- `use_case/WifiRelayCreate`, `use_case/WifiRelayUpdate`, `read_facade/WifiRelayReadFacade`.
- `src/main/resources/db/migration/V17__wifi_relay.sql`.
- Bruno: a new folder `api/wifi relay/` (`folder.bru` + list, by id, create, update).
- `docs/ddd-overview.md`: domain overview, aggregate catalog, use cases, read facade, value object `WifiRelayId`,
  events.
- Example data (question 4 (a), pkrantz, 25.12.2026): three example relays, one per type, one without a socket name – in
  `data/seed.mjs` through `POST /api/v1/wifi-relays`, in `data/users.sql` as `INSERT`, `data/seed.test.mjs` extended
  (`node --test core-pos/data/seed.test.mjs` from `schaffbar-backend/`). Example IP addresses only, no real data.
- Tests as the skill `backend-testing` and the role say.
- Hints:
  - `IpAddress` is a request body field only – no converter needed for it. The repository's `findByIpAddress` may
    return `Optional` (unique column, skill `backend-aggregate`, "Repository"), with the value object overload below.
  - The update check excludes the relay itself – as `ToolService.ensureIpAddressUnused(ipAddress, toolId)`.
  - The unique column turns two creates with the same address at the same moment into a `500` – the same as R-1;
    the service check is what answers `409`.
  - `WifiRelayType` carries the command parts although nothing in the backend reads them in #49 – they are the copy
    the issue asks for (WR-4) and are read by `/device/init` from #28 step 4 on.
  - Nothing in `domain/tool/`, `use_case/Tool*`, `web/device/` or the `TOOL_WLAN_RELAIS_*` payloads changes.

**Portal** (`schaffbar-portal/`)

- `src/app/shared/api/wifi-relays/` – zod schema and `…ApiModel`, requests, API service (`wifiRelaysResource`,
  `wifiRelayResource`, create, update) – skill `portal-api`.
- `src/app/shared/models/wifi-relay-type.ts`.
- `src/app/wifi-relays/` – `README.md` (new), model with the commands of the type and the WR-3 check, mapper, list
  store (`providedIn: 'root'`, read by the detail page for WR-3), detail store, type key pipe (keys under
  `wifiRelays.…`), list page, detail page, the settings card, the add and the edit dialog (skills `portal-feature`,
  `portal-component`, `portal-dialog`, `portal-form`, `portal-design`).
- `src/app/app.routes.ts` (`ROUTE.WIFI_RELAYS`, two routes), `src/app/core/navigation/navigation.component.ts`,
  `eslint.config.js` (feature list).
- `public/i18n/de.json` and `en.json` – `sidebar.wifiRelays`, `wifiRelays.*`,
  `shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED`.
- `src/app/wifi-relays/README.md` records the deliberate deviations from the artboards for this step (the parts left
  out until #50, #51 and #28 step 4, and the answers to questions 1–3 of 25.12.2026), because the artboards stay the target design
  of #28 – `docs/prototype/` is not changed.
- Specs as the skill `portal-testing` and the role say.
- Hints:
  - Do not copy `IP_PATTERN` from `tool-wlan-relais` – it accepts leading zeros the backend rejects (contract row
    "IP format in the portal").
  - A `404` makes the resource's `error()` set as well: the page shows the not-found card instead of the load error
    line, not both. The error interceptor still shows its snackbar for the failed `GET` (skill `portal-api`: queries
    keep the snackbar).
  - The IP address link in a row must not trigger the row's click a second time (`$event.stopPropagation()`, as the
    tool link in the reader list).
  - The add dialog's button: the artboard draws it disabled while the address is empty; the skill `portal-form`
    (`submit` marks every field and shows the errors) decides how it behaves – as `new-tool-form`.

**Docs**

- `AGENTS.md`, glossary row „WLAN-Relais“: add `WifiRelay` (`WifiRelayType`) as the feature, and that the tool's
  `WlanRelaisType` / `wlanRelaisType` remain until #28 step 5 – changed by the backend role with the aggregate.
- No ADR (question 5 (a), pkrantz, 25.12.2026) – whether the switch-over of #28 step 4 needs one is decided in its spec.

**Not part of this task**

- Everything of #50 (current state, connection test, the backend talking to a relay), #51 (switch off, delete, ⋯
  menu) and #28 steps 4–6 (tool ↔ relay, migration, removal of the old fields, comparison of states).
- The skeleton, error card and not-found card for the other pages (#3).
- Neighbouring gaps noticed: `IP_PATTERN` of the tool's tab "Hardware" accepts leading zeros that `IpAddress` rejects
  (the backend answers `400`); the socket name has no length check against its column of 255 – also on the reader;
  `AGENTS.md` lists the feature labels without the new `wifi-relay`.

### Open questions

- [x] **1. What the pages leave out in this step, and the texts instead.** The artboards speak of tools and of the
  assignment in the tab "Hardware", which do not exist for a relay before #28 step 4. Options: (a) leave out
  everything that refers to a tool or the assignment, with these texts: list subtitle „{{count}} Relais“ / „1 Relais“
  (without „· N zugeordnet · Zugeordnet wird beim Werkzeug im Tab „Hardware““); no info banner „… noch keinem Werkzeug
  zugeordnet“, no filter chips „Alle / Zugeordnet / Nicht zugeordnet“, no badge „Nicht zugeordnet“ in the rows or in
  the detail header; search placeholder „IP-Adresse oder Socket-Name“; no-hit message „Suchbegriff anpassen.“; empty
  state message „Ein WLAN-Relais schaltet den Strom eines Werkzeugs.“ (without „Erst hier anlegen, dann beim Werkzeug
  im Tab „Hardware“ zuordnen.“); no closing line „Danach beim Werkzeug im Tab „Hardware“ zuordnen.“ in the add dialog;
  no line under the table „Ob ein Relais gerade ein- oder ausgeschaltet ist, …“ (comes with #50); success messages
  „WLAN-Relais {{ipAddress}} angelegt“ / „WLAN-Relais {{ipAddress}} gespeichert“ (pattern of `tools.messages.createTool`
  / `updateTool`, the relay is known by its IP address – the new one after an edit). (b) take the artboards' texts as
  they are. – Recommendation: (a) – every relay would be "Nicht zugeordnet" and the hints would send staff to the tab
  "Hardware", where only the old fields of the tool can be set.
  Answer: (a) – „Ich nehme alle Empfehlungen“ (pkrantz, 25.12.2026, in the chat).
- [x] **2. The line „Zustand“ under the commands of the detail page.** Options: (a) only „Ein“ and „Aus“ now, as in
  the dialog and in the tool's tab today; the line „Zustand“ comes with #50, whose backend asks the relay for its state
  over exactly that URL; (b) show it now (Gen1 `http://<IP>/relay/0`, Gen3 `http://<IP>/rpc/Switch.GetStatus?id=0`),
  as a fifth part of the type in backend and portal. – Recommendation: (a) – #50 decides how the state is read; a URL
  shown before nothing uses it can drift from it.
  Answer: (a) – „Ich nehme alle Empfehlungen“ (pkrantz, 25.12.2026, in the chat).
- [x] **3. Order of the list.** The artboard sorts by tool, which this step does not have. Options: (a) by IP address,
  numerically per octet (`192.168.10.9` before `192.168.10.31`); (b) by socket name, relays without one last; (c) newest
  first. – Recommendation: (a) – the IP address is the relay's title and link, and a list is sorted by what it shows
  and what staff look for (skill `portal-design`, "List page").
  Answer: (a) – „Ich nehme alle Empfehlungen“ (pkrantz, 25.12.2026, in the chat).
- [x] **4. Example data.** `core-pos/data/seed.mjs` and `users.sql` have no relay. Options: (a) add three example
  relays, one per type, one without a socket name (`seed.mjs` through `POST /api/v1/wifi-relays`, `users.sql` as
  `INSERT`), with `seed.test.mjs` extended; (b) none for now. – Recommendation: (a) – a fresh development database
  then shows the list and the detail page, and `schaffbar-backend/AGENTS.md` asks to keep the example data aligned
  with the schema.
  Answer: (a) – „Ich nehme alle Empfehlungen“ (pkrantz, 25.12.2026, in the chat).
- [x] **5. An ADR for the relay as an aggregate of its own.** Options: (a) none in #49 – the plan is in #28, the
  aggregate README says with WR-3's "Why" what is not connected yet; whether the switch-over (#28 step 4, a change of
  `Tool` and of `/device/init`) needs an ADR is decided in its spec; (b) an ADR now in `docs/adr/` ("WLAN relay as an
  aggregate of its own, introduced next to the tool's fields"). – Recommendation: (a) – #49 changes no existing part,
  the consequences for several parts come with step 4.
  Answer: (a) – „Ich nehme alle Empfehlungen“ (pkrantz, 25.12.2026, in the chat).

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

All paths below `schaffbar-backend/core-pos/`, Java below `src/main/java/de/schaffbar/core_pos/`.

- **Rules** – new `domain/wifi_relay/README.md` (attributes, the enum table with the commands, commands, events):
  - **WR-1** – A WLAN relay has a type – Bean Validation `@NotNull` on commands and request bodies (`400`).
  - **WR-2** – A WLAN relay has an IP address in the form `192.168.10.42` – `IpAddress`, `@NotNull @Valid` (`400`).
  - **WR-3** – The IP address of a WLAN relay is unique among all WLAN relays – `WifiRelayService.createWifiRelay()`,
    `updateWifiRelay()` (the relay keeps its own address), `WifiRelayIpAddressAlreadyUsedException`, `409`, plus the
    unique column. "Why" (2026-12-24, issue #28): not compared with `Tool.ipAddress` until the switch-over.
  - **WR-4** – protocol, path, on/off commands follow from `WifiRelayType` – enforced in `WifiRelayType`.
- **Exception and code** – `shared/exception/WifiRelayIpAddressAlreadyUsedException`,
  `CODE = "WIFI_RELAY_IP_ADDRESS_ALREADY_USED"`, `409`; message `IP address '<ip>' is already used by WLAN relay [id:
  <id>]`. `ResourceNotFoundException.wifiRelay(WifiRelayId)`, `Resource.WIFI_RELAY` (`404`).
- **Shared** – `shared/id/WifiRelayId` + `ValueObjectName.WIFI_RELAY_ID`; `shared/util/StringToWifiRelayIdConverter`;
  `AggregateType.WIFI_RELAY`; `EventType.WIFI_RELAY_CREATED`, `WIFI_RELAY_UPDATED`;
  `shared/event/payload/WifiRelayEventPayload` (`WifiRelayCreatedPayload`, `WifiRelayUpdatedPayload` – id, type,
  ipAddress, socketName); `SchaffbarEvent.wifiRelayEvent(…)`.
- **Aggregate** `domain/wifi_relay/`: `WifiRelay`, `WifiRelayType` (copy of `WlanRelaisType`), `WifiRelayCommands`
  (`CreateWifiRelayCommand(type, ipAddress, socketName)`, `UpdateWifiRelayCommand(id, type, ipAddress, socketName)` –
  three values, so a command also for create, skill `backend-use-case` "At most two values"), `WifiRelayRepository`
  (`findByIpAddress` → `Optional`, value object overload), `WifiRelayPayloadMapper`, `WifiRelayEventFactory`,
  `WifiRelayViews`, `WifiRelayService`, `web/WifiRelayController`, `web/WifiRelayApiModel`.
- **Use cases / read facade** – `use_case/WifiRelayCreate`, `use_case/WifiRelayUpdate` (only forward),
  `read_facade/WifiRelayReadFacade`.
- **Migration** – `src/main/resources/db/migration/V17__wifi_relay.sql` (as in the contract, no foreign key).
- **Bruno** – new folder `api/wifi relay/`: `folder.bru`, `WLAN relays.bru`, `WLAN relay by Id.bru`,
  `Create WLAN relay.bru`, `Update WLAN relay.bru`.
- **Docs** – `docs/ddd-overview.md` (domain overview, catalog 3.10, use cases, read facade, `WifiRelayId`, events);
  `AGENTS.md` glossary row „WLAN-Relais“ (`WifiRelay` / `WifiRelayType`; the tool's `wlanRelaisType`
  (`WlanRelaisType`) and `ipAddress` remain until #28 step 5).
- **Example data** – three relays, one per type, one without socket name (`192.168.10.41` `SHELLY_1_GEN3`
  `relay-fraese`, `192.168.10.42` `SHELLY_1` `relay-kreissaege`, `192.168.10.43` `SHELLY_2` without socket name):
  `data/seed.mjs` (matched by IP address, skipped on a second run, stops on a conflicting type or socket name),
  `data/users.sql` (`INSERT`), `data/seed.test.mjs` (fake endpoint, the three relays, a new test for a conflicting
  relay).

Unchanged as the contract says: `Tool`, `WlanRelaisType`, T-4 / `IP_ADDRESS_ALREADY_USED`, `TOOL_WLAN_RELAIS_*`,
`/device/init`, everything in `domain/tool/`, `use_case/Tool*`, `web/device/`.

### Contract

As in the spec, no deviation. For the portal:

- `GET /api/v1/wifi-relays` → `200`, array of `WifiRelayApiDto` (not sorted – the portal sorts), `[]` when there is
  none.
- `GET /api/v1/wifi-relays/{wifiRelayId}` → `200` `WifiRelayApiDto`; unknown id → `404` with `code:
  RESOURCE_NOT_FOUND`, `resource: WIFI_RELAY`; an id that is not a UUID → `400`.
- `POST /api/v1/wifi-relays` body `{ "type", "ipAddress", "socketName" }` → `201`, `Location:
  /api/v1/wifi-relays/{id}`, no body; `409` `WIFI_RELAY_IP_ADDRESS_ALREADY_USED`; `400` without / with unknown
  `type`, without `ipAddress`, with an `ipAddress` `IpAddress` rejects (leading zero, octet > 255, …).
- `PUT /api/v1/wifi-relays/{wifiRelayId}` same body → `204`; `404` (`resource: WIFI_RELAY`); `409`
  `WIFI_RELAY_IP_ADDRESS_ALREADY_USED`; `400` as for `POST`. Saving the relay's own address again is allowed.
- `WifiRelayApiDto`: `id` string (UUID, not null), `type` `"SHELLY_1" | "SHELLY_2" | "SHELLY_1_GEN3"` (not null),
  `ipAddress` string (not null), `socketName` string **nullable** (written as `null`), `createdAt` ISO instant string
  (`"2026-12-25T09:15:00Z"`, not null). No `updatedAt`, no commands.
- `socketName` is stored as sent: `null` stays `null`, an empty string would be stored as `""` – the portal sends
  `null` for an empty field (contract row "Socket name"); nothing is trimmed.
- Error text of the new code (portal, not done here): `shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED` – de „Diese
  IP-Adresse hat schon ein anderes WLAN-Relais. Jede IP-Adresse gehört zu genau einem Relais.“, en „Another Wi-Fi
  relay already has this IP address. Each IP address belongs to exactly one relay.“
- The README entry of WR-3 already names the portal's field error in both dialogs (as R-6 does) – the portal role
  builds it as the contract says.

### Tests

- `domain/wifi_relay/WifiRelayTypeTest` (WR-4, 3), `WifiRelayTest` (`of`, `update` with payload, without socket name;
  4), `WifiRelayServiceTest` (create with the created payload, create rejects a used address, update, update keeps its
  own address, update rejects the address of another relay, unknown relay; 6),
  `domain/wifi_relay/web/WifiRelayControllerTest` (every endpoint: fields, `null` socket name, empty list, `201` +
  `Location`, `204`, `404` with resource, `409` with code, `400` per format rule and for an invalid id; 18),
  `integration/WifiRelayAcceptanceTest` (`wr3_anIpAddressBelongsToOneRelayOnly` – both sides, create and update, own
  address kept; `wr3_theIpAddressIsNotComparedWithTheRelayOfATool`; 2). No use case or read facade test – they only
  forward (skill `backend-testing`).
- Fixture: `SchaffbarApi`, `GivenFixture`, `ThenFixture` section `// WLAN relays`; `CommandBuilder`, `ViewBuilder`
  section `// WLAN relay`.
- `mvn -q test` (Docker running): **800 tests in 98 classes, 0 failures, 0 errors, 0 skipped** (count from
  `target/surefire-reports/`, deleted before the run); Spotless clean.
- `node --test core-pos/data/seed.test.mjs`: 9 of 9 pass.
- The `users.sql` relay `INSERT` was run against a throwaway PostgreSQL 16.3 container with V1–V17 applied: the three
  rows are inserted.

### For the deploy

- **Migration** V17 (new table `schaffbar.wifi_relay`, empty) – Flyway runs it at the backend's start; nothing existing
  is touched.
- **Restart** of the backend with the new build; deploy together with the portal part. The backend alone is safe to
  deploy first: the tool, its relay fields and the devices are unchanged.

### Not done, not checked, open questions

- Not done (portal role): the translation of `WIFI_RELAY_IP_ADDRESS_ALREADY_USED`, the API layer, the pages.
- Not checked: a request against the running backend (not restarted, as the role says); two creates with the same
  address at the same moment answer `500` from the unique column (accepted in the spec, as R-1) – not tested.
- Neighbouring gaps noticed, outside the scope, not changed:
  - `data/users.sql` fails at the `workshop_usage` `INSERT` since V16 (`entry_source` is `NOT NULL`, the insert does
    not set it) – the rows after it are not inserted.
  - `data/seed.mjs` and `data/users.sql` give the tools the area `HOLZ`, which `ToolArea` no longer has (`WOOD` since
    V14): the API seeder gets `400` at the first tool against a real backend (its test uses a fake server), and the
    rows of `users.sql` hold a value Hibernate cannot read as `ToolArea`.
- Open questions: none.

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

All paths below `schaffbar-portal/`, code below `src/app/`.

- **API layer** – `shared/models/wifi-relay-type.ts` (`WifiRelayType`, the backend values; `WlanRelaisType` untouched);
  `shared/api/wifi-relays/wifi-relay.api-model.ts` (`wifiRelaySchema` as in the backend report – `socketName`
  nullable, `createdAt` ISO, no `updatedAt`; `CreateWifiRelayRequest`, `UpdateWifiRelayRequest`),
  `shared/api/wifi-relays/wifi-relays.api-service.ts` (`wifiRelaysResource`, `wifiRelayResource(id)`,
  `createWifiRelay(request)` – `201` without body → `void`, `updateWifiRelay(wifiRelayId, request)`). Checked against
  `WifiRelayController` and `WifiRelayApiModel.java`.
- **Feature `wifi-relays/`** (new, added to the feature list in `eslint.config.js`):
  - `wifi-relay.model.ts` – `WifiRelay`; `compareIpAddresses` (order of the list, numerically per octet);
    `isIpAddress` (WR-2, the form of `IpAddress`); `isWifiRelayIpAddressUsed` (WR-3, the relay keeps its own
    address); `wifiRelayCommands(type, ipAddress)` (WR-4, a copy of the templates of `WifiRelayType` – „Ein“ / „Aus“
    only); `CreateWifiRelayCommand`, `UpdateWifiRelayCommand`.
  - `wifi-relay.validators.ts` – `validateIpAddress`, `validateUniqueWifiRelayIpAddress` (reads the list as a signal;
    message = `shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED`, the text of the contract).
  - `wifi-relay.mapper.ts` – `toWifiRelay`, `toCreateWifiRelayRequest`, `toUpdateWifiRelayRequest` (empty socket name
    → `null`, nothing trimmed).
  - `wifi-relays.store.ts` – list store `providedIn: 'root'` (read by the detail page for WR-3), `createWifiRelay`
    (reloads the list, message „WLAN-Relais {{ipAddress}} angelegt“).
  - `pages/wifi-relay-detail/wifi-relay-detail.store.ts` – detail store; `isNotFound` (`404`) apart from
    `hasLoadError`; `updateWifiRelay` (reloads the relay, message „WLAN-Relais {{ipAddress}} gespeichert“ with the new
    address from the command).
  - `wifi-relay-type-key.pipe.ts` – `wifiRelays.types.<TYPE>`.
  - `pages/wifi-relay-list/` – header with count, reload, „WLAN-Relais hinzufügen“ (disabled while creating), search
    over IP address and socket name, table Typ / IP-Adresse (link, `mono`) / Socket-Name (`mono`, `orDash`), row opens
    the detail page, empty state with the add button, no-hit state; progress bar and red line as the reader list.
  - `pages/wifi-relay-detail/` – header (icon `wifi`, IP address as `mono` title, type as neutral badge, socket name
    `orDash`, „Bearbeiten“, reload), the settings card; not-found card with only the breadcrumb; progress bar and red
    line as the reader detail.
  - `components/wifi-relay-settings/` (card „Einstellungen“), `components/wifi-relay-commands/` („Ein:“ / „Aus:“
    URLs, `<IP-Adresse>` while empty – used by the card and both dialogs), `components/new-wifi-relay-form/`,
    `components/update-wifi-relay-form/` (counter of unsaved changes, save only after a change).
  - `README.md` (new).
- **Shared building block** – `shared/components/page-header/`: `title` is optional (without it only the breadcrumbs,
  no trailing chevron, no title row) and a new input `monoTitle`; the skill `portal-design` names both in its table of
  building blocks.
- **App** – `app.routes.ts` (`ROUTE.WIFI_RELAYS`, `/wifi-relays`, `/wifi-relays/:id`, title `sidebar.wifiRelays`),
  `core/navigation/navigation.component.ts` (group "Hardware" after „RFID-Lesegeräte“, icon `wifi`).
- **Translations** (`public/i18n/de.json`, `en.json`) – `sidebar.wifiRelays`, `wifiRelays.*`,
  `shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED` (de/en word for word from the contract).

### Decisions

In `schaffbar-portal/src/app/wifi-relays/README.md`, all 2026-12-25: the first step of #28 without a tool (what is
left out until #28 step 4, #50, #51 – the artboards stay the target design, `docs/prototype/` unchanged); the IP
address as the relay's name; the list texts without the assignment; order by IP address; the IP address as link;
commands only „Ein“ / „Aus“; the not-found card; preset Shelly 1 Gen3; no closing line in the add dialog; the IP format
of `IpAddress`; the WR-3 error at the field once the field is left or on saving (as R-6). No entry in
`domain/wifi_relay/README.md`: WR-3 is enforced by the backend, its README already names the portal's field error.

### Tests

- New specs: `wifi-relay.model.spec.ts`, `wifi-relay.validators.spec.ts`, `wifi-relay.mapper.spec.ts`,
  `wifi-relay-type-key.pipe.spec.ts`, `wifi-relays.store.spec.ts`, `pages/wifi-relay-detail/wifi-relay-detail.store.spec.ts`
  (incl. `404` → `isNotFound`, `500` and a schema error → `hasLoadError`, `409` → no reload, no message),
  `pages/wifi-relay-list/wifi-relay-list.component.spec.ts`, `pages/wifi-relay-detail/wifi-relay-detail.component.spec.ts`,
  `components/wifi-relay-commands/…spec.ts`, `components/wifi-relay-settings/…spec.ts`,
  `components/new-wifi-relay-form/…spec.ts`, `components/update-wifi-relay-form/…spec.ts`; changed:
  `shared/components/page-header/page-header.component.spec.ts` (mono title, breadcrumbs without title).
- `npm run check`: lint clean, Prettier clean, spec types clean, **874 tests in 138 files passed**, build without
  warnings.

### For the browser check

Nothing may be written to the database: every `POST` / `PUT` is answered with `route.fulfill`.

- **Navigation** – group "Hardware": „WLAN-Relais“ (icon `wifi`) after „RFID-Lesegeräte“; title of the tab.
- **List `/wifi-relays`**
  - filled: `GET /api/v1/wifi-relays` → e.g. the three example relays of the backend (`192.168.10.41` Shelly 1 Gen3
    `relay-fraese`, `192.168.10.42` Shelly 1 `relay-kreissaege`, `192.168.10.43` Shelly 2 without socket name) plus
    one like `192.168.10.9` to see the numeric order; subtitle „4 Relais“ (and „1 Relais“ with one); the dash for the
    missing socket name; row click and IP link open the detail page (keyboard: Tab to the link);
  - search „kreis“ / „10.4“ / „xyz“ (no-hit state „Kein WLAN-Relais gefunden“ / „Suchbegriff anpassen.“, clear button);
  - empty: `GET` → `[]` – „Noch keine WLAN-Relais“ with the message and the button (the dev database starts empty
    unless the seeder ran);
  - load error: `GET` → `500` – progress bar / red line „Die Daten konnten nicht geladen werden.“ (no empty state).
- **Dialog „WLAN-Relais hinzufügen“** (header button and empty-state button) – subtitle, Typ preset „Shelly 1 Gen3“
  and IP-Adresse side by side, Socket-Name „(optional)“ with placeholder and hint, „Befehle (aus dem Typ)“ with
  `http://<IP-Adresse>/rpc/Switch.Set?id=0&on=true` while empty, then following the typed address and the type;
  errors: empty → „IP-Adresse ist erforderlich“ on „WLAN-Relais anlegen“; `192.168.10.042` → „Bitte eine IP-Adresse
  wie 192.168.10.42 eingeben.“; an address of the list → the WR-3 text after leaving the field; success:
  `POST /api/v1/wifi-relays` → `201` (header `Location`), the list reloads, snackbar „WLAN-Relais 192.168.10.44
  angelegt“, dialog closed; race: `POST` → `409` `{ "code": "WIFI_RELAY_IP_ADDRESS_ALREADY_USED" }` → snackbar with
  the WR-3 text.
- **Detail `/wifi-relays/<id>`** – `GET /api/v1/wifi-relays/<id>` → one relay: breadcrumb „WLAN-Relais / <IP>“, icon
  tile, IP address as title in the monospace font, type badge, socket name (and „–“ without one), „Bearbeiten“, reload;
  card „Einstellungen“ with Typ, IP-Adresse, Socket-Name, Angelegt am (date), „Befehle (aus dem Typ, nicht
  einstellbar)“ with „Ein:“ / „Aus:“ only; for each type the right URLs (Shelly 1 / 2 `…/relay/0?turn=on|off`, Gen3
  `…/rpc/Switch.Set?id=0&on=true|false`).
  - not found: `GET …/<id>` → `404` `{ "code": "RESOURCE_NOT_FOUND", "resource": "WIFI_RELAY" }` – card „WLAN-Relais
    nicht gefunden“ with „Zu den WLAN-Relais“, only the breadcrumb, no red line (the interceptor's snackbar „Der Eintrag
    existiert nicht (mehr).“ appears as for every failed query);
  - load error: `GET …/<id>` → `500` – progress bar / red line, no card;
  - an id that is not a UUID → the backend answers `400` → red line (not the not-found card).
- **Dialog „WLAN-Relais bearbeiten“** (header button and card button) – subtitle „<IP> · <Typ>“ of the saved relay,
  fields filled, „Keine Änderungen“ and „Änderungen speichern“ disabled until a change, counter „1 / 2 ungespeicherte
  Änderungen“, the commands follow the fields as typed; keeping its own address is no error, the address of another
  relay is; success: `PUT …/<id>` → `204`, the relay reloads, snackbar „WLAN-Relais <new IP> gespeichert“; race:
  `PUT` → `409` with the code → snackbar.
- Dark mode and the English texts (`en`) of the new pages.

### Deviations, not done, open questions

- **Deviations from the contract:** none.
- **Notes:**
  - The WR-3 and format errors show once the field „IP-Adresse“ is left or on saving – Material shows a field error
    only for a touched field, as R-6 in „Lesegerät bearbeiten“; the artboard's state `ipTaken` draws it at once.
  - A detail id that is not a UUID gets `400` from the backend and shows the red error line, not the not-found card –
    the contract names only the `404`.
  - The not-found card needed a header with only the breadcrumb: `schbar-page-header` now takes `title` as optional
    (all other pages pass one, unchanged).
- **Not done:** nothing of the portal scope.
- **Not checked:** the pages in the browser (next role); a request against the running backend.
- **Open questions:** none.

### Fix after the browser check

- **Finding (should) – not-found card 850 px, card „Einstellungen“ 800 px:** the card now sits in the same
  `.detail-layout` (flex column, `max-width: 800px`) as the card „Einstellungen“, so its padding and border count
  inside the 800 px like the settings card's; the own `.not-found { max-width: 800px }` that limited only the content
  box is removed. Paths: `schaffbar-portal/src/app/wifi-relays/pages/wifi-relay-detail/wifi-relay-detail.component.html`,
  `wifi-relay-detail.component.scss`; the spec `wifi-relay-detail.component.spec.ts` checks that the card is a child of
  `.detail-layout`. What the user sees: the not-found card is 800 px wide instead of 850 px – the width of the loaded
  page; nothing else changes.
- `npm run check`: lint clean, Prettier clean, spec types clean, **874 tests in 138 files passed**, build without
  warnings.

### Fix after the review

- **Finding 1 (should) – inline type of `existingWifiRelays` in the edit form:** the edit form's file now declares
  `export interface ExistingWifiRelayViewModel { id: string; ipAddress: string }` and `UpdateWifiRelayDialogData`
  uses `Signal<ExistingWifiRelayViewModel[]>`; the spec types its signal with it. Paths:
  `schaffbar-portal/src/app/wifi-relays/components/update-wifi-relay-form/update-wifi-relay-form.component.ts`,
  `update-wifi-relay-form.component.spec.ts`. What the user sees: nothing changes.
- **Finding 2 (should) – `inputmode="decimal"` on „IP-Adresse“:** removed from both dialogs, as the maintainer decided
  (as on the tool's IP field). Paths: `…/components/new-wifi-relay-form/new-wifi-relay-form.component.html`,
  `…/components/update-wifi-relay-form/update-wifi-relay-form.component.html`. What the user sees: on a touch device
  the field opens the normal text keyboard instead of a decimal keypad, so the dot can always be typed; on the desktop
  nothing changes.
- `npm run check`: lint clean, Prettier clean, spec types clean, **874 tests in 138 files passed**, build without
  warnings.

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

Checked 25.12.2026 on a dev server started for the check (`ng serve`, port 4200, stopped afterwards) against the
running backend at `http://127.0.0.1:5000` (`environment.apiBaseUrl`; port 8080 serves a built portal, not the API).
Desktop 1440 × 1000, light mode, German unless noted. In every Playwright call that navigated: `unrouteAll`, then every
request to `127.0.0.1:5000` other than `GET` was aborted or answered with `route.fulfill` – no write reached the
backend (each call logged its intercepted writes; only the simulated `POST` / `PUT` appear). Unless noted, the
relay list and detail were simulated with example relays (`192.168.10.9` Shelly 1 Gen3 `relay-laser`,
`192.168.10.41` Shelly 1 Gen3 `relay-fraese`, `192.168.10.42` Shelly 1 `relay-kreissaege`, `192.168.10.43` Shelly 2
without socket name). Screenshots in `/tmp/claude-1000/s/487094985208/scratchpad/`.

### Looked at

- **Navigation** – group "Hardware": „WLAN-Relais“ with icon `wifi` after „RFID-Lesegeräte“, active on both pages; tab
  title „WLAN-Relais · Schaffbar“ on list and detail.
- **List, filled** (4 relays simulated) – header „WLAN-Relais“, „4 Relais“, reload, „WLAN-Relais hinzufügen“; columns
  Typ (text) / IP-Adresse (`mono`, link) / Socket-Name (`mono`, „–“ for the missing one); order `…10.9`, `…10.41`,
  `…10.42`, `…10.43` (numerically per octet); no sideways scroll; no chips, banner, badge or tool column
  (`list-filled.png`).
- **List, one relay** (simulated) – subtitle „1 Relais“.
- **List, the real data** (`GET` passed through, three relays in the database) – „3 Relais“, rows shown, no zod error;
  detail of a real relay loads.
- **Search** – „kreis“ → `…10.42`; „10.4“ → `…10.41`–`…10.43`; „RELAY-L“ → `…10.9` (case ignored); „xyz“ → „Kein
  WLAN-Relais gefunden“ / „Suchbegriff anpassen.“, subtitle keeps „4 Relais“; the clear button empties the field and
  brings back all rows (`list-noresults.png`).
- **Row and link** – a click on the row and a click on the IP link each open the detail page; one „Zurück“ returns to
  the list (the link navigates once). Keyboard: Tab from the search field lands on the first IP link, Enter opens it.
- **List, empty** (`GET` → `[]`) – „Noch keine WLAN-Relais“ / „Ein WLAN-Relais schaltet den Strom eines Werkzeugs.“
  with the button; no search field; subtitle „0 Relais“ (`list-empty.png`).
- **List, load error** (`GET` → `500`) – red line „Die Daten konnten nicht geladen werden.“ plus the interceptor's
  snackbar, no empty state; the header shows „0 Relais“ and the search field stays – the same as the RFID reader
  list today (compared with `rfid-readers` → `500`), so as the contract says "as on the reader list until #3"
  (`list-error.png`, `reader-list-error-reference.png`).
- **Reload** – the list's reload button sends one more `GET /wifi-relays`; the detail's reloads the relay (and the
  list for WR-3); aria-label „Neu laden“.
- **Dialog „WLAN-Relais hinzufügen“** from the header button and from the empty-state button – title, subtitle „Das
  Relais muss im WLAN der Werkstatt eine feste IP-Adresse haben.“, Typ (preset „Shelly 1 Gen3“, options Shelly 1 /
  Shelly 2 / Shelly 1 Gen3 in this order) and IP-Adresse side by side (237 px each), placeholder `192.168.10.42`,
  „Socket-Name (optional)“ with placeholder and hint, „Befehle (aus dem Typ)“ with `http://<IP-Adresse>/rpc/Switch.Set?id=0&on=true|false`
  while empty, following the typed address and switching to `…/relay/0?turn=on|off` for Shelly 2; no closing line;
  the dialog fits without scrolling (content 333 px, 393 px with the WR-3 error) (`add-dialog-initial.png`,
  `add-dialog-filled.png`).
  - empty → „IP-Adresse ist erforderlich“ on „WLAN-Relais anlegen“ (`add-dialog-required.png`);
  - `192.168.10.042`, `256.1.1.1`, `192.168.10`, a leading or trailing space → „Bitte eine IP-Adresse wie
    192.168.10.42 eingeben.“; `0.0.0.0` and `192.168.10.0` accepted (`add-dialog-format.png`);
  - an address of the list (`192.168.10.42`) → the WR-3 text at the field after leaving it, wrapping on three lines
    under the field (`add-dialog-taken.png`);
  - success (`POST` → `201` with `Location`, the next list `GET` returns the new relay) – body `{"type":"SHELLY_1_GEN3",
    "ipAddress":"192.168.10.44","socketName":null}` (empty socket name sent as `null`), dialog closed, list reloaded
    (one row), snackbar „WLAN-Relais 192.168.10.44 angelegt“, the list stays open (`add-success.png`);
  - race (`POST` → `409` `WIFI_RELAY_IP_ADDRESS_ALREADY_USED`) – snackbar with the WR-3 text (`add-conflict.png`).
- **Detail** (one relay per type simulated) – breadcrumb „WLAN-Relais › `<IP>`“, navy icon tile `wifi`, IP address as
  title in JetBrains Mono, type as neutral badge and the socket name (or „–“) in the meta line next to the title (not
  among the actions), „Bearbeiten“ (outlined) and reload; card „Einstellungen“ with „Bearbeiten“, Typ, IP-Adresse,
  Socket-Name, „Angelegt am“ (`25.12.2026`), „Befehle (aus dem Typ, nicht einstellbar)“ with „Ein:“ / „Aus:“ only –
  Shelly 1 and 2 `…/relay/0?turn=on|off`, Gen3 `…/rpc/Switch.Set?id=0&on=true|false`; no „Zustand“ line, no badge
  „Nicht zugeordnet“; no sideways scroll (`detail-SHELLY_1_GEN3.png`, `detail-SHELLY_1.png`, `detail-SHELLY_2.png`).
- **Detail, not found** (`GET …/<id>` → `404` `RESOURCE_NOT_FOUND` / `WIFI_RELAY`) – only the breadcrumb, card
  „WLAN-Relais nicht gefunden“ / „Das Relais wurde vielleicht gelöscht, oder der Link ist veraltet.“ with „Zu den
  WLAN-Relais“ (leads to the list), no red line; the interceptor's snackbar „Der Eintrag existiert nicht (mehr).“
  (`detail-notfound.png`).
- **Detail, load error** (`GET …/<id>` → `500`) – red line only, no header, no card – the same as the RFID reader detail
  today (compared with `rfid-readers/<id>` → `500`), as the contract says until #3 (`detail-500.png`).
- **Detail, id not a UUID** (`/wifi-relays/not-a-uuid`, the real backend answers `400`) – red line, not the not-found
  card, as the portal report notes (`detail-nonuuid.png`).
- **Dialog „WLAN-Relais bearbeiten“** from the header button and from the card's button, opened on a deep link (list
  not loaded before) – subtitle „192.168.10.43 · Shelly 2“ of the saved relay, unchanged while typing; fields filled
  (empty socket name → empty field); „Keine Änderungen“ and „Änderungen speichern“ disabled; retyping its own address →
  no error, back to „Keine Änderungen“; another relay's address (`…10.41`) → the WR-3 text at the field, „1
  ungespeicherte Änderung“, saving keeps the dialog open; three changes → „3 ungespeicherte Änderungen“; the commands
  follow type and address; fits without scrolling (`edit-dialog-initial.png`, `edit-dialog-taken.png`,
  `edit-dialog-changed.png`).
  - success (`PUT` → `204`) – dialog closed, the relay reloaded once, header shows the new address, type and socket
    name, snackbar „WLAN-Relais 192.168.10.44 gespeichert“ (the new address) (`edit-success.png`);
  - race (`PUT` → `409` with the code) – snackbar with the WR-3 text.
- **Dark mode** (`color-scheme: dark` set on `html` at runtime) – list, detail and the edit dialog with the WR-3 error:
  tokens follow, contrast fine, green link text readable (`dark-list.png`, `dark-detail.png`, `dark-edit-dialog.png`).
- **English texts** – compared as files: every `wifiRelays.*` key, `sidebar.wifiRelays` and
  `shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED` exist in `en.json` with an English text (the WR-3 text word for
  word from the contract); „Socket-Name“ in `en` as on the readers.
- **Texts and console** – no translation key on screen; the console shows only the expected failed-resource lines of
  the simulated `500` / `409` / `404` / `400`, no zod or Angular error.

### Findings

- **should** – Detail, not found, 1440: the not-found card is 850 px wide, the card „Einstellungen“ of the same page is
  800 px – `.not-found { max-width: 800px }` in `wifi-relay-detail.component.scss` limits the content box, and the
  `table-card` padding comes on top, so the same page shows its card in two widths depending on the state. Expected:
  the same width as the detail layout (skill `portal-design`, layout of a detail page – one column, `max-width: 800px`).
  Screenshots `detail-notfound.png`, `detail-SHELLY_1_GEN3.png`.
  - State: fixed (role portal, called again, 25.12.2026 – "Fix after the browser check" in section 3)

### Not checked

- The English texts in the browser – the portal has no language switch (`lang: 'de'` fixed in `app.config.ts`); compared
  as files only (above).
- The phone – deferred (skill `portal-design`, "Phone", #9).
- The loading state (progress bar) as a still – responses came at once; only the end states were looked at.
- „WLAN-Relais hinzufügen“ disabled while a create is pending – the simulated `POST` answered at once.
- Notes, not findings: on a `409` from a race the dialog has already closed and the typed values are gone – the contract
  asks for the snackbar only (as R-6). The WR-3 error shows while typing once the field was touched before (Material
  shows errors of touched fields) – the README says "once the field is left or on saving", which this matches for the
  first entry.

## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

Reviewed 25.12.2026 against base `912bc75` (no commits since; the whole change is in the working tree): `git diff 912bc75`
and `git status`, every changed and new file read in full.

### Findings

- **should** – `schaffbar-portal/src/app/wifi-relays/components/update-wifi-relay-form/update-wifi-relay-form.component.ts:29`
  – `UpdateWifiRelayDialogData.existingWifiRelays` is typed inline as `Signal<{ id: string; ipAddress: string }[]>`.
  Skill `portal-component` ("ViewModel": anything other than one or two plain values is a named `…ViewModel` in the
  component's file; a form dialog's data follows the same rules) and skill `portal-form` ("Validation": validator data
  as `Signal<Existing…ViewModel[]>`) ask for a named ViewModel. The add dialog has `ExistingWifiRelayViewModel`, and the
  reference `update-rfid-reader-form` declares `ExistingRfidReaderViewModel` in its own file. Change: declare
  `export interface ExistingWifiRelayViewModel { id: string; ipAddress: string }` in the edit form's file and use it in
  the dialog data and its spec.
  - State: fixed (role portal, called again, 25.12.2026 – "Fix after the review" in section 3)
- **should** – `schaffbar-portal/src/app/wifi-relays/components/new-wifi-relay-form/new-wifi-relay-form.component.html:27`,
  `.../update-wifi-relay-form/update-wifi-relay-form.component.html:29` – `inputmode="decimal"` on the field
  „IP-Adresse“. Skill `portal-form` ("Template": `inputmode` "as the value needs them – the counter at the tablet types
  on a touch keyboard"). An IP address needs the dot, but a decimal keypad shows the decimal separator of the device's
  region, which is the comma in a German region (iOS has no dot on that keypad at all). Staff at the tablet then could
  not type an address. The tool's IP field in the tab "Hardware" sets no `inputmode`. Change: remove `inputmode`, or
  use a keyboard that always has the dot. Not checked on a device – the browser check used a desktop browser.
  - Decision pkrantz (in the chat, 25.12.2026): remove `inputmode`, as on the tool's IP field.
  - State: fixed (role portal, called again, 25.12.2026 – "Fix after the review" in section 3)

No **must** findings.

### What was looked at, without a finding

- **Contract, backend:** aggregate, enum (a copy of `WlanRelaisType`, which is unchanged), table and `V17` (columns,
  `UNIQUE`, `GRANT`, no foreign key), WR-1…WR-4 where the contract puts them, exception and code with message, `404`
  with `Resource.WIFI_RELAY`, endpoints, paths, status codes and `Location`, API model nullability, both events and
  their payloads, use cases that only forward, the read facade, converter and value object. Nothing in `domain/tool/`,
  `use_case/Tool*`, `web/device/` or the `TOOL_WLAN_RELAIS_*` payloads changed. Checked against skills
  `backend-aggregate`, `backend-use-case` and `backend-rest-api`: building blocks, `ensure…` / `throw…` helpers with rule
  ids, the update check excluding the relay itself, names, sections, imports.
- **Tests, backend:** entity, service (created payload checked, both rejections with code and "nothing saved", unknown
  relay with `resource`), controller (every endpoint, `null` socket name, `createdAt` compared with its value, `400`
  per format rule on both bodies, `404`, `409`), acceptance (WR-3 on both sides for create and update, own address kept,
  not compared with a tool's address). Counts in section 2 match the files (4 / 6 / 18 / 2, the type test 3 cases, seed
  test 9). The tests were not run.
- **Docs, backend:** aggregate README (every "Enforced in" true, the "Why" of WR-3 dated), Bruno folder (four requests,
  `folder.bru`), `ddd-overview.md` (domain, catalog 3.10, use cases, read facade, `WifiRelayId`, events), the glossary
  row in `AGENTS.md`, example data in `seed.mjs` / `users.sql` / `seed.test.mjs` (the same three relays, one per type,
  one without socket name).
- **Contract, portal:** route, title and navigation entry; `eslint.config.js`; the zod schema matches `WifiRelayApiDto`;
  the requests; mapper (no spread, `?? null`); the list (columns, `mono`, link with `stopPropagation`, numeric order,
  case-insensitive search over IP and socket name, empty and no-hit states, subtitle one / other); the detail
  (header meta, settings card, commands „Ein“ / „Aus“ only, not-found card with only the breadcrumb); both dialogs
  (preset, side-by-side fields, hint, commands with `<IP-Adresse>`, counter of unsaved changes, save only after a
  change); WR-2 regex equal to `IpAddress`; WR-3 against the list, the relay itself excluded; success messages with the
  (new) address; de/en for every new key, the WR-3 text word for word.
- **Rules, portal:** skills `portal-api`, `portal-feature`, `portal-component`, `portal-dialog`, `portal-form` and
  `portal-design` (tokens only, building blocks, `orDash`, status badge without icon for the type). The feature
  `README.md` records the left-out parts and the answers of 25.12.2026, as the Scope asks.
- **Shared building block:** `schbar-page-header` now takes an optional `title` and a `monoTitle` input. It is outside
  the file list of "Scope", but the contract rows "Detail page" (title in `mono`) and "Unknown id" (only the breadcrumb)
  need it. Other pages are unchanged (they all pass a title), the spec covers both new cases, and skill
  `portal-design` names them. No finding.
- **Specs, portal:** both stores (every resource flushed, body of each command, reload, success message, no reload
  or message after a `409`, `404` apart from `500` and a schema error), the model, validators, mapper, pipe, pages and
  components (both outcomes of each dialog, overlays cleaned up, `de-DE` for the date). 138 spec files, as reported;
  `npm run check` was not run.
- **Reports:** the claims of sections 2–4 that I could check against the code hold.

### Not reviewed

- `docs/prototype/` (`README.md`, `WifiRelayEditDialog.dc.html`, `canvas.json`, `sync.sha256`): the prototype sync that
  came before this task (section 1, "Today").
- Running `mvn -q test` / `npm run check` – no finding depended on them.
