# The portal confirms a saved change with a success message (snackbar)

<!--
Handover file of the agent pipeline (docs/tasks.md, "Agenten-Pipeline"): one file per task, created by the role spec as
a copy of this template – docs/specs/<name>.md, the name in English kebab-case (r6-reader-names-unique.md). It lives
on the task's branch and is deleted after the merge.

- Each role writes only its own section; it reads the sections before it but does not change them.
- What a role has to know is in this file – not in the chat history.
- A question that comes up only later (the backend finds a contradiction to the spec) goes under "Open questions" in
  the role's own section – and the role stops instead of guessing.
- Only Piotr answers questions and releases.
- The comments of this template may stay.
-->

- **Source:** `docs/tasks.md`, "Portal ohne Backend", row "Erfolgsmeldungen" ("Snackbar nach dem Speichern
  („Bandsäge gespeichert“); Fehler zeigt der Interceptor schon"); the same task in `TODO.md`, "Important"
  ("[Frontend] Erfolgsmeldungen nach dem Speichern (Snackbar) – Fehler zeigt der Interceptor schon"). Prototype: no
  artboard – it has no success message (see "Today").
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

Staff at the counter get no answer when a change worked: a form dialog closes at once with its command, the request
runs afterwards, and only a failure is shown (snackbar of the error interceptor). After a successful change the
portal shall say so in a short snackbar ("Bandsäge gespeichert"), so nobody saves twice or checks the list to be sure.
Errors stay as they are.

### Today

**Portal – errors.** `schaffbar-portal/src/app/core/http/error.interceptor.ts` opens a `MatSnackBar` for every failed
request: the text of `shared.errors.<CODE>` or `loadFailed` / `saveFailed` / `serverUnreachable`, the action
`shared.actions.close` ("Schließen"), `duration: SNACKBAR_DURATION_MS` (6000 ms,
`src/app/shared/snack-bar/snack-bar-constants.ts`). It resolves `MatSnackBar` and `TranslateService` lazily through the
`Injector`, because the translation files are loaded through `HttpClient` and this interceptor (comment in the file).

**Portal – mutations.** Every backend change is a `mutation<Command>()` (`src/app/shared/state/mutation.ts`, spec
`mutation.spec.ts`): `request`, `onSuccess: () => void` (no command passed), optional `onError`; `exhaustMap` against
double clicks; `onSuccess` runs on the first `next` of the request. A command with several requests
(`updateUser`: `concat(...).pipe(toArray())`) emits once. Nothing is shown on success anywhere. The 33 mutations
(each store reloads or navigates in `onSuccess`):

| Store | Mutations | Called from |
| --- | --- | --- |
| `users/users.store.ts` | `createUser`, `deleteUser` | `user-list` (dialog "Neuen Benutzer hinzufügen"; confirmation) |
| `users/pages/user-detail/user-detail.store.ts` | `updateUser`, `deleteUser` (navigates to the list), `assignRfidTag`, `unassignRfidTag`, `cancelRfidTagAssignment` (has `onError`: reloads), `closeWorkshopSession`, `pauseToolCertification`, `reactivateToolCertification`, `revokeToolCertification`, `deleteToolCertification` | `user-detail-dialogs.service.ts`, `user-detail-tab-overview`, `user-detail-tab-certifications` |
| `tools/tools.store.ts` | `createTool`, `deleteTool` | `tool-list` |
| `tools/pages/tool-detail/tool-detail.store.ts` | `updateTool`, `changeRfidReader`, `clearRfidReader`, `setWlanRelais`, `clearWlanRelais`, `addToolInstructors`, `removeToolInstructors`, `deleteTool` (navigates to the list), `batchCreateToolCertifications`, `pauseToolCertification`, `reactivateToolCertification`, `revokeToolCertification`, `deleteToolCertification` | `tool-detail`, `tool-detail-tab-info`, `tool-detail-tab-configuration`, `tool-detail-tab-certifications` |
| `rfid-readers/rfid-readers.store.ts` | `deleteRfidReader` | `rfid-reader-list` |
| `rfid-readers/pages/rfid-reader-detail/rfid-reader-detail.store.ts` | `updateRfidReader`, `changeRfidReaderType` (card "Gerätetyp", saved without confirmation), `deleteRfidReader` (navigates to the list) | `rfid-reader-detail` |
| `rfid-tags/rfid-tags.store.ts` | `unassignRfidTag` ("Zuweisung aufheben"), `deleteRfidTag` | `rfid-tag-list` |

Commands carry ids only, except `CreateUserCommand` / `UpdateUserCommand` (`firstName`, `lastName`),
`CreateToolCommand` / `UpdateToolCommand` (`name`), `UpdateRfidReaderCommand` (`name?` – may be empty, then the
reader has no name; the delete dialog shows `rfidReader.name || rfidReader.macAddress`), and the instructor and batch
certification commands (`instructorIds[]`, `userIds[]`).

**Portal – other snackbars.** Two pages open a snackbar themselves for a blocked action, with "Schließen" and 6000 ms:
`users/pages/user-list/user-list.component.ts` (`users.dialogs.deleteUser.openSession`) and
`rfid-readers/pages/rfid-reader-detail/rfid-reader-detail.component.ts`
(`rfidReaders.dialogs.changeRfidReaderType.errors.switchBoxHasAssignedTool`). ESLint forbids
`@angular/material/snack-bar` only in dumb components (`schaffbar-portal/eslint.config.js`).

**Skills.** `portal-component`, "What goes where": "navigation, opening a feature dialog, snackbar → smart component";
`portal-feature`, "Store": "Errors are shown by the error interceptor; the callbacks must not throw";
`portal-api`, "Errors from the backend": "nothing else in the portal handles HTTP errors". No skill says anything
about success feedback. `portal-testing`: store specs provide no `TranslateService` today
(`tool-detail.store.spec.ts`); texts in specs are translation keys, `provideTranslateService()` without translations.

**Translations.** `public/i18n/de.json` / `en.json` have no success texts. Keys by place (`schaffbar-portal/CLAUDE.md`,
"Translations"): `<feature>.pages.<page>.…`, `<feature>.dialogs.<action>.…`, `<feature>.menu.…`, `shared.…` for what
several features use. A count with singular / plural is done with `.one` / `.other` keys
(`dashboard.attention.rfidReadersWithoutType.one|other`).

**Prototype.** Read all 36 artboards and `canvas.json` of <https://claude.ai/artifact/MUj2FTVMMR2MEUWdbJ5vEM> with the
Artifact tool: no snackbar, toast or success message anywhere, no note about one. The success message is an addition,
not a deviation from an artboard.

**Decisions recorded.** None about success messages in the feature READMEs (`dashboard`, `users`, `tools`,
`rfid-tags`, `rfid-readers`), the ADRs or the skills. Related: `users/README.md`, "RFID tag of a person" – the dialog
"RFID-Tag zuweisen" switches to "Tag zugewiesen" by itself; "Zuweisung abbrechen" sends the dialog back to "Art
wählen" and changes the card.

**Backend, data.** Not touched: no endpoint, no rule, no error code changes. Existing data is irrelevant to the task
and was not queried.

### Contract

No business rule, no backend change – the table holds the decisions of the portal.

| Decision | Settled |
| --- | --- |
| Backend, API, error codes, devices | no change – decided: the task is "Portal ohne Backend" in `docs/tasks.md` |
| Errors | unchanged – the error interceptor keeps showing every failed request; a failed command shows no success message – decided: the task ("Fehler zeigt der Interceptor schon") |
| When the message appears | once, after the whole command succeeded – for `updateUser` after the last of its up to three requests, not per request; never on error – decided: follows from the task and from `mutation()` (`onSuccess` runs once on the first `next`) |
| Which actions show a message | 31 of the 33 mutations – every one except `assignRfidTag` and `cancelRfidTagAssignment` (users, `user-detail.store.ts`), whose result the open dialog or the card shows by itself; `unassignRfidTag` (users and RFID tags) shows one – decided 06.12.2026 (Piotr, question 1: b) |
| Texts de/en, with or without names | the table under question 2, as it stands: a name only for the person, tool or reader that was created, saved or deleted as a whole (person "Vorname Nachname"; reader name, else its MAC address); actions inside a detail page without a name; counts with `.one` / `.other` – decided 06.12.2026 (Piotr, question 2: a) |
| Where the message is built and shown | in `mutation()`: an optional `successMessage: (command) => { key, params }` in the config next to `request`, read when the command arrives, shown by `mutation()` after `onSuccess` with `MatSnackBar` and `TranslateService` injected in `mutation()`; a mutation without `successMessage` stays silent; pages and `user-detail-dialogs.service.ts` do not change – decided 06.12.2026 (Piotr, question 3: A) |
| Look, duration, close button, a success replacing an error | plain text like the error snackbar, 4000 ms, no button; Material shows one snackbar at a time, so a newer one replaces the visible one – a success may also replace a visible error of another request (accepted) – decided 06.12.2026 (Piotr, question 4: a) |
| Translation keys of the messages | `<feature>.messages.<mutation>` (`users.messages.updateUser`, `tools.messages.deleteTool`, `rfidReaders.messages.changeRfidReaderType`, `rfidTags.messages.deleteRfidTag`); a text both `users` and `tools` show under `shared.messages.<mutation>` – the four certification texts (`shared.messages.pauseToolCertification`, `…reactivateToolCertification`, `…revokeToolCertification`, `…deleteToolCertification`); the two `unassignRfidTag` texts differ ("RFID-Tag entfernt" / "Zuweisung aufgehoben") and stay in their features; counts as `<key>.one` / `<key>.other` – decided 06.12.2026 (Piotr, question 5: a) |
| Message after a delete that navigates (detail page → list) | the message stays visible on the list page – decided: a `MatSnackBar` lives in the root overlay and is not closed by navigation (to be confirmed in the browser check) |
| The two snackbars of blocked actions (`openSession`, `switchBoxHasAssignedTool`) | unchanged (6000 ms, "Schließen") – decided: they are hints, not success messages; not part of the task |
| Where the convention is recorded | in the skills (`portal-feature`, `portal-component`, `portal-design`, `portal-testing`; see Scope), not in the feature READMEs – decided: `CLAUDE.md`, "Decisions" – a convention for every feature goes into its skill (ADR 0008: a task may change a skill its spec names) |
| Phone | the snackbar of Material (bottom centre, full width on narrow screens) – no own layout; looked at on desktop and phone |

### Scope

**Backend:** no change. The role `implement-backend` does not run.

**Portal** (`schaffbar-portal/`):

- `src/app/shared/state/mutation.ts` and `mutation.spec.ts` – the optional `successMessage` in the config (contract,
  question 3): read when the command arrives, shown after `onSuccess`, not on error, not for a call `exhaustMap`
  ignores, silent without `successMessage`.
- `src/app/shared/snack-bar/snack-bar-constants.ts` – the duration of a success message, 4000 ms, next to
  `SNACKBAR_DURATION_MS` (6000 ms, unchanged for errors and hints). No shared snackbar service.
- The stores with their specs: `users/users.store.ts`, `users/pages/user-detail/user-detail.store.ts`,
  `tools/tools.store.ts`, `tools/pages/tool-detail/tool-detail.store.ts`, `rfid-readers/rfid-readers.store.ts`,
  `rfid-readers/pages/rfid-reader-detail/rfid-reader-detail.store.ts`, `rfid-tags/rfid-tags.store.ts` – a
  `successMessage` for each of the 31 mutations with a text in the table of question 2; none for `assignRfidTag` and
  `cancelRfidTagAssignment`.
- The pages, `user-detail-dialogs.service.ts` and their specs do not change.
- `public/i18n/de.json` and `en.json` – the texts of the table of question 2 under the keys of the contract, both
  files, same keys.
- Skills (named here so the portal role may change them, ADR 0008):
  - `.claude/skills/portal-feature/SKILL.md`, "Store" – a mutation declares its success message with
    `successMessage`; a mutation stays silent only where the open dialog or the card shows the result by itself
    (`assignRfidTag`, `cancelRfidTagAssignment`); the name in a message is taken when the command arrives;
  - `.claude/skills/portal-component/SKILL.md`, "What goes where" – the row "snackbar" becomes "a hint of the page
    (blocked action) → smart component; success → `mutation()`";
  - `.claude/skills/portal-design/SKILL.md`, "UX principles" – one principle: a saved change is confirmed in a short
    snackbar, errors by the interceptor;
  - `.claude/skills/portal-testing/SKILL.md`, store specs – how the success message is tested (providers, mock of
    `MatSnackBar`, expected key and parameters);
  - `.claude/skills/portal-api/SKILL.md`, "Errors from the backend" – only if its sentence "nothing else in the portal
    handles HTTP errors" needs a pointer to the success message.
- `schaffbar-portal/CLAUDE.md`, "Translations" – the new key place `<feature>.messages.<mutation>`, and
  `shared.messages.<mutation>` for a text two features show.
- `docs/tasks.md` – the row "Erfolgsmeldungen" is deleted when the task is done (the portal role, skill `pipeline`).
- No change to ESLint (`eslint.config.js`): stores and `shared/state` may import `@angular/material/snack-bar`
  already.

Hints for the portal role:

- **Names at the time of the call.** A name shown in a message is taken when the command arrives, not in
  `onSuccess`: after a rename the store still holds the old name until the reload, and after a delete the entity is
  gone (navigation, reload). For create / update the name comes from the command (the new name), for a delete from
  the store's loaded data (list store: the row with the id; detail store: the loaded entity).
- **Reader without a name.** `UpdateRfidReaderCommand.name` may be empty, a reader may have no name – fall back to
  the MAC address, as the delete dialog does (`rfidReader.name || rfidReader.macAddress`).
- **`TranslateService` is not provided in the root.** Store specs provide no translation service today; once
  `mutation()` injects `TranslateService`, every store spec needs `provideTranslateService()` (or a mock) and a mock
  of `MatSnackBar` – otherwise `NullInjectorError`; `mutation.spec.ts` too. The error interceptor resolves both
  lazily through the `Injector` only because of the translation loading cycle through `HttpClient`; a store is not
  in that cycle.
- **`onSuccess` must not throw** (comment in `mutation.ts`) – the message is shown after it, with nothing that can
  throw (`translate.instant` with a missing key returns the key).
- **One snackbar at a time.** `MatSnackBar.open` closes the visible snackbar – accepted (question 4); nothing to
  build against it.
- **Plural.** A count (instructors, batch certifications) uses `.one` / `.other` keys like
  `dashboard.attention.rfidReadersWithoutType`.
- **For the browser check** (section 3): the role `verify` writes nothing to the database (skill `portal-verify-ui`) –
  name the write requests to simulate as successful (`200` / `204`) and where to look: a form dialog (user, tool,
  reader), a card (WLAN relay, switch box, reader type), a confirmation (certification, instructor), a delete on a
  detail page that navigates to the list, and one failing request (the error must still show, without a success
  message); desktop and phone.

**Not part of the task:**

- An "Rückgängig" (undo) action in the message – the backend has no undo.
- An icon or colour for the error snackbar, or a shared snackbar component for both (question 4: a).
- Messages for what devices do (a tag held to the reader, check-in at the gate) – they are no portal action; the
  dialog "RFID-Tag zuweisen" already shows "Tag zugewiesen".
- The planned tab bar at the bottom on the phone (`docs/tasks.md`, "Tab-Leiste unten auf dem Handy") may cover a
  snackbar at the bottom – a point for that task.
- `TODO.md` ("Important", the same task): the maintainer's file – no role changes it; Piotr removes the line.

### Open questions

- [x] **1. Which actions show a success message?**
  Options:
  (a) every one of the 33 mutations;
  (b) every mutation except those whose result the open dialog or card shows by itself at once – `assignRfidTag`
  (the dialog "RFID-Tag zuweisen" goes on to "Tag auflegen") and `cancelRfidTagAssignment` (the dialog goes back to
  "Art wählen", the card changes from "Wartet auf Tag"); 31 mutations – `unassignRfidTag` keeps its
  message, it is a confirmed removal;
  (c) only saving a form, as the row says literally ("nach dem Speichern"): create / update of user, tool and reader,
  WLAN relay, switch box, reader type – 8 mutations; deletes, certifications, instructors, tag and session actions
  stay silent.
  Recommendation: (b) – a dialog closes before its request runs and a confirmation leaves nothing open, so most
  actions have no visible answer today; where the dialog itself shows the next step, a snackbar only repeats it.
  Answer (Piotr in the chat, 06.12.2026, entered by the role spec): "1b" – the recommendation; carried into the
  contract and the scope.

- [x] **2. The texts – and which name they show.**
  Options:
  (a) the table below: the name only for the person, tool or reader that was created, saved or deleted as a whole
  (the example "Bandsäge gespeichert"; after a delete the page that showed it is gone); actions inside a detail page
  (certifications, instructors, hardware, tag, session) without a name – the page shows whose it is;
  (b) names everywhere ("Einweisung von Anna Becker für Bandsäge pausiert");
  (c) no names, one text per kind ("Gespeichert", "Gelöscht").
  Recommendation: (a) – the name where it tells which row or which page was meant, short texts where the page
  already says it.

  | Mutation (store) | de | en |
  | --- | --- | --- |
  | `createUser` | {{name}} hinzugefügt | {{name}} added |
  | `updateUser` | {{name}} gespeichert | {{name}} saved |
  | `deleteUser` (list, detail) | {{name}} gelöscht | {{name}} deleted |
  | `unassignRfidTag` (user detail) | RFID-Tag entfernt | RFID tag removed |
  | `closeWorkshopSession` | Sitzung beendet & abgerechnet | Session closed & billed |
  | `pauseToolCertification` (user and tool detail) | Einweisung pausiert | Certification paused |
  | `reactivateToolCertification` (both) | Einweisung reaktiviert | Certification reactivated |
  | `revokeToolCertification` (both) | Einweisung entzogen | Certification revoked |
  | `deleteToolCertification` (both) | Einweisung gelöscht | Certification deleted |
  | `createTool` | {{name}} angelegt | {{name}} created |
  | `updateTool` | {{name}} gespeichert | {{name}} saved |
  | `deleteTool` (list, detail) | {{name}} gelöscht | {{name}} deleted |
  | `changeRfidReader` | Schaltbox zugeordnet | Switch box assigned |
  | `clearRfidReader` | Schaltbox getrennt | Switch box disconnected |
  | `setWlanRelais` | WLAN-Relais gespeichert | Wi-Fi relay saved |
  | `clearWlanRelais` | WLAN-Relais entfernt | Wi-Fi relay removed |
  | `addToolInstructors` | one: Einweiser hinzugefügt · other: {{count}} Einweiser hinzugefügt | one: Instructor added · other: {{count}} instructors added |
  | `removeToolInstructors` | one: Einweiser entfernt · other: {{count}} Einweiser entfernt | one: Instructor removed · other: {{count}} instructors removed |
  | `batchCreateToolCertifications` | one: Einweisung eingetragen · other: {{count}} Einweisungen eingetragen | one: Certification entered · other: {{count}} certifications entered |
  | `updateRfidReader` | {{name}} gespeichert (name, else MAC address) | {{name}} saved |
  | `changeRfidReaderType` | Gerätetyp gespeichert | Device type saved |
  | `deleteRfidReader` (list, detail) | {{name}} gelöscht (name, else MAC address) | {{name}} deleted |
  | `unassignRfidTag` (tag list) | Zuweisung aufgehoben | Assignment cleared |
  | `deleteRfidTag` | RFID-Tag gelöscht | RFID tag deleted |
  | `assignRfidTag`, `cancelRfidTagAssignment` | – (none – question 1: b) | – |

  The verbs follow the buttons of the dialogs ("Werkzeug anlegen", "Benutzer hinzufügen", "Tag entfernen",
  "Zuweisung aufheben", "Schaltbox trennen", "Relais entfernen", "Beenden & abrechnen"). `{{name}}` of a person is
  "Vorname Nachname".
  Answer (Piotr in the chat, 06.12.2026, entered by the role spec): "2a" – the recommendation; carried into the
  contract and the scope.

- [x] **3. Where is the message built and shown?** The skill `portal-component` puts every snackbar into the smart
  component, but a page calls a mutation and does not learn when it succeeded.
  Options:
  (A) `mutation()` gets an optional `successMessage: (command) => { key, params }` next to `request`; it is read when
  the command arrives and shown by `mutation()` after `onSuccess` (`MatSnackBar` + `TranslateService` injected in
  `mutation()`, which already runs in the store's injection context); the pages stay as they are;
  (B) each store's `onSuccess` calls a shared service (`shared/snack-bar/`, e.g. `show(key, params)`); `onSuccess`
  gets the command passed so the store can build the text;
  (C) the page shows it: `mutation()` gets a per-call success callback (or returns something to subscribe to), and
  each call site in the pages and `user-detail-dialogs.service.ts` opens the snackbar – as the skill says
  today.
  Recommendation: (A) – one place shows every success message, as the interceptor shows every error; each mutation
  declares its text next to its request, so the same mutation says the same from every caller (pause from the tab
  "Übersicht" and the tab "Einweisungen"); it is tested once in `mutation.spec.ts`. The skill row "snackbar → smart
  component" then reads "a hint of the page (blocked action) → smart component; success → `mutation()`".
  Answer (Piotr in the chat, 06.12.2026, entered by the role spec): "3A" – the recommendation; carried into the
  contract and the scope.

- [x] **4. Look, duration, close button – and a success that replaces an error.**
  Options:
  (a) plain text like the error snackbar, 4 s, no button; a newer snackbar replaces the visible one (Material shows
  one at a time) – a success can close an error of another, still visible request;
  (b) like the error snackbar: 6 s with "Schließen";
  (c) a shared snackbar component with an icon (success: `check_circle`, error: `error`) for both – changes the error
  interceptor too.
  Recommendation: (a) – a success needs no action and should be gone before the next one; two requests of one page
  ending within seconds of each other, one failing, is rare at the counter; an icon for both is a task of its own
  ("Not part of the task").
  Answer (Piotr in the chat, 06.12.2026, entered by the role spec): "4a" – the recommendation; carried into the
  contract and the scope.

- [x] **5. Where do the texts go in the translation files?**
  Options:
  (a) `<feature>.messages.<mutation>` (`tools.messages.updateTool`, `users.messages.deleteUser`), texts used by two
  features under `shared.messages.<mutation>` (the four certification texts of users and tools);
  `schaffbar-portal/CLAUDE.md`, "Translations", gets the new place;
  (b) under the dialog of the action (`tools.dialogs.editTool.success`) – the actions of a card without a dialog
  (WLAN relay, switch box, reader type) would need another place anyway.
  Recommendation: (a) – one place for every message, named after the mutation that shows it, found by name.
  Answer (Piotr in the chat, 06.12.2026, entered by the role spec): "5a" – the recommendation; carried into the
  contract and the scope.

### Release

<!-- Only Piotr: "Released on <date>". Only then the backend starts. -->

Released on 06.12.2026 (Piotr in the chat, entered by the main session)

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

Left out – the task has no backend part (section 1, Scope: "Backend: no change. The role `implement-backend` does
not run."); the success is known from the response of the existing request (`onSuccess` in
`shared/state/mutation.ts`), nothing new is needed from the backend. The role backend did not run (main session,
06.12.2026).

## 3. Portal report

<!--
- Changed: API layer, feature, pages and dialogs, translations de/en.
- Decisions entered in a feature's README.md.
- Specs, result of `npm run check`.
- For the browser check: which pages, states and dialogs to look at in the browser and how each state comes about
  (which request is simulated with which response).
- Deviations from the contract, not done, open questions.
-->

**Changed**

- API layer: nothing.
- `schaffbar-portal/src/app/shared/state/mutation.ts` – optional `successMessage: (command) => SuccessMessage`
  (`{ key, params? }`, type exported) in the config. `mutation()` injects `MatSnackBar` and `TranslateService`; the
  message is built in `exhaustMap` when the command arrives (before `request`), so a call `exhaustMap` ignores builds
  none; after `config.onSuccess()` it opens `snackBar.open(translate.instant(key, params), undefined, { duration:
  SUCCESS_SNACKBAR_DURATION_MS })` – no button; nothing on error; nothing without `successMessage`.
- `src/app/shared/snack-bar/snack-bar-constants.ts` – `SUCCESS_SNACKBAR_DURATION_MS = 4000` next to
  `SNACKBAR_DURATION_MS` (6000, unchanged).
- Stores – a `successMessage` for 31 mutations, none for `assignRfidTag` and `cancelRfidTagAssignment`:
  - `users/users.store.ts`: `createUser` (name from the command), `deleteUser` (name of the row in `users()`, helper
    `findUserName`);
  - `users/pages/user-detail/user-detail.store.ts`: `updateUser` (new name from the command), `deleteUser` (loaded
    `user()`), `unassignRfidTag`, `closeWorkshopSession`, the four certification mutations (`shared.messages.*`);
  - `tools/tools.store.ts`: `createTool` (command), `deleteTool` (row in `tools()`);
  - `tools/pages/tool-detail/tool-detail.store.ts`: `updateTool` (command), `changeRfidReader`, `clearRfidReader`,
    `setWlanRelais`, `clearWlanRelais`, `addToolInstructors` / `removeToolInstructors` (count of `instructorIds`),
    `deleteTool` (loaded `tool()`), `batchCreateToolCertifications` (count of `userIds`), the four certification
    mutations (`shared.messages.*`); helper `toCountMessage(key, count)` → `<key>.one` / `<key>.other` with
    `{ count }`;
  - `rfid-readers/rfid-readers.store.ts`: `deleteRfidReader` (row: `name || macAddress`, helper
    `findRfidReaderName`);
  - `rfid-readers/pages/rfid-reader-detail/rfid-reader-detail.store.ts`: `updateRfidReader` (`command.name`, empty →
    MAC address of the loaded reader), `changeRfidReaderType`, `deleteRfidReader` (loaded reader, `name ||
    macAddress`);
  - `rfid-tags/rfid-tags.store.ts`: `unassignRfidTag` ("Zuweisung aufgehoben"), `deleteRfidTag`.
- Pages, dialogs, `user-detail-dialogs.service.ts`: unchanged.
- Translations `public/i18n/de.json` and `en.json` (same keys, texts of the table of question 2):
  `shared.messages.{pause,reactivate,revoke,delete}ToolCertification`,
  `users.messages.{createUser,updateUser,deleteUser,unassignRfidTag,closeWorkshopSession}`,
  `tools.messages.{createTool,updateTool,deleteTool,changeRfidReader,clearRfidReader,setWlanRelais,clearWlanRelais}`,
  `tools.messages.{addToolInstructors,removeToolInstructors,batchCreateToolCertifications}.{one,other}`,
  `rfidReaders.messages.{updateRfidReader,changeRfidReaderType,deleteRfidReader}`,
  `rfidTags.messages.{unassignRfidTag,deleteRfidTag}`.
- Skills (named in the scope): `portal-feature` "Store" (skeleton with `successMessage`, a bullet: declared per
  mutation, silent only where dialog / card show the result, name taken when the command arrives, plural, keys);
  `portal-component` "What goes where" (hint of a blocked action → smart component; success → `mutation()`);
  `portal-design` "UX principles" (new 12 "Confirm a saved change", accessibility is now 13); `portal-api` "Errors
  from the backend" (one sentence pointing to `successMessage`); `portal-testing` "Store specs" (providers, snackbar
  mock, `instant` spy, `expectSuccessMessage`) and its checklist.
- `schaffbar-portal/CLAUDE.md` "Translations": `<feature>.messages.<mutation>` and `shared.messages.<mutation>`.
- `docs/tasks.md`: row "Erfolgsmeldungen" deleted.

**Decisions** – none in a feature `README.md` (contract: the convention goes into the skills). How it is built, not
what the user sees: a delete from a list takes the name from the loaded row; if the row were missing (not possible
from the pages today) the name would be empty.

**Tests**

- `shared/state/mutation.spec.ts` – new `describe('success message')`: translated text with parameter, 4000 ms, no
  button, after `onSuccess`; parameters taken when the command arrives (name changed before the response → old name);
  none on error; one for a double click; none without `successMessage`. The existing tests now provide
  `provideTranslateService()` and a `MatSnackBar` mock.
- Store specs (all seven) provide `provideTranslateService()` and a `MatSnackBar` mock and check key + parameters
  with `expectSuccessMessage(key, params)`: `users.store.spec.ts` (create, delete with name, no message on a failed
  delete), `user-detail.store.spec.ts` (update person – new name; contact + address – one message after the last
  request, none in between; delete; unassign; close session; pause / reactivate / revoke as `it.each`; delete
  certification; no message for `assignRfidTag`, `cancelRfidTagAssignment` success and its failure),
  `tools.store.spec.ts` (create; new test: delete with name), `tool-detail.store.spec.ts` (update – new name; change
  switch box and set WLAN relay split into two tests; new `it.each` clear switch box / clear WLAN relay; add
  instructors `.one` and new test `.other` with count 2; remove instructors `.one`; batch `.other` count 2; delete
  tool with name; new test: failed delete – no navigation, no message; certifications), `rfid-readers.store.spec.ts`
  (delete with name; new test: reader without name → MAC address), `rfid-reader-detail.store.spec.ts` (update – new
  name; new test: cleared name → MAC address; change type; delete with name; failed delete – no message),
  `rfid-tags.store.spec.ts` (unassign, delete).
- `npm run check`: passed – lint clean, Prettier clean, spec types clean, **111 test files, 611 tests passed**, build
  OK.

**For the browser check** – the role writes nothing: simulate each write request as successful (Playwright
`page.route`, `204` without body, or `201` for the two `POST` creates), let the GETs go to the backend. Expected: a
snackbar at the bottom with the text only, no "Schließen", gone after about 4 s; desktop and phone (390 px, Material
full width).

| Where | Action | Simulate | Expected text |
| --- | --- | --- | --- |
| Benutzer → Detail, "Bearbeiten" (form dialog) | change first name, save | `PUT /api/v1/customers/{id}` (and `/contact`, `/address` if changed) → 204 | "Vorname Nachname gespeichert" with the **new** name, once even when contact and address changed too |
| Benutzer list, "Neuen Benutzer hinzufügen" | fill, save | `POST /api/v1/customers` → 201 | "Erika Musterfrau hinzugefügt" |
| Werkzeuge → Detail, "Werkzeug bearbeiten" | rename, save | `PUT /api/v1/tools/{id}` → 204 | "<new name> gespeichert" |
| RFID-Lesegeräte → Detail, edit dialog | rename; second run: clear the name | `PUT /api/v1/rfid-readers/{id}` → 204 | "<name> gespeichert"; with an empty name the MAC address |
| Werkzeug → Detail, tab "Konfiguration", cards | WLAN relay save / remove; switch box assign / disconnect | `PUT` / `DELETE /api/v1/tools/{id}/wlan-relais`, `PUT /api/v1/tools/{id}/rfid-reader/{readerId}`, `DELETE /api/v1/tools/{id}/rfid-reader` → 204 | "WLAN-Relais gespeichert" / "WLAN-Relais entfernt" / "Schaltbox zugeordnet" / "Schaltbox getrennt" |
| RFID-Lesegerät → Detail, card "Gerätetyp" | change the type (reader that is not a switch box with a tool) | `PATCH /api/v1/rfid-readers/{id}/type` → 204 | "Gerätetyp gespeichert" |
| Werkzeug → Detail, Einweiser | add one, add two; remove one | `POST` / `DELETE /api/v1/tools/{id}/instructors` → 204 | "Einweiser hinzugefügt" / "2 Einweiser hinzugefügt" / "Einweiser entfernt" |
| Werkzeug → Detail, "Einweisungen eintragen" | one person; two persons | `POST /api/v1/tool-certifications/batch` → 201/204 | "Einweisung eingetragen" / "2 Einweisungen eingetragen" |
| Certification row menu (user detail tab "Einweisungen" or "Übersicht", tool detail tab "Einweisungen") – confirmation | pause, reactivate, revoke, delete | `PUT /api/v1/tool-certifications/customers/{userId}/tools/{toolId}/{pause,reactivate,revoke}`, `DELETE …/customers/{userId}/tools/{toolId}` → 204 | "Einweisung pausiert" / "… reaktiviert" / "… entzogen" / "… gelöscht" |
| Benutzer → Detail, RFID tag card | "Tag entfernen" | `PUT /api/v1/rfid-tag-assignments/unassign` → 204 | "RFID-Tag entfernt" |
| Benutzer → Detail, RFID tag card | "RFID-Tag zuweisen" (request), then "Zuweisung abbrechen" | `POST /api/v1/rfid-tag-assignments` → 201, `PUT /api/v1/rfid-tag-assignments/{userId}/cancel` → 204 | **no** snackbar (dialog / card show it) |
| Benutzer → Detail, open session | "Beenden & abrechnen" | `PUT /api/v1/workshop-sessions/{userId}/close` → 204 | "Sitzung beendet & abgerechnet" |
| RFID-Tags list | "Zuweisung aufheben"; delete a tag | `PUT /api/v1/rfid-tag-assignments/unassign`, `DELETE /api/v1/rfid-tags/{id}` → 204 | "Zuweisung aufgehoben" / "RFID-Tag gelöscht" |
| Delete on a detail page → list | delete a tool (or user / reader) on its detail page | `DELETE /api/v1/tools/{id}` → 204 (the list reload goes to the backend, the tool stays in the real list) | navigates to the list; "<name> gelöscht" **stays visible on the list page** (contract: to be confirmed in the browser check) |
| Delete from a list | user / tool / reader row menu | `DELETE /api/v1/customers/{id}`, `/tools/{id}`, `/rfid-readers/{id}` → 204 | "<name> gelöscht" (reader without name: MAC address) |
| A failing request | e.g. "Werkzeug bearbeiten" | `PUT /api/v1/tools/{id}` → 409 `{ "code": "TOOL_NAME_ALREADY_USED" }` | only the error snackbar ("Ein Werkzeug mit diesem Namen gibt es schon.", "Schließen", 6 s) – no success message |

English: the portal has no language switch yet (`docs/tasks.md`, "Sprachumschalter DE/EN") – the English texts
are only checked by `npm run check` / same keys in both files, not in the browser.

**Deviations, not done, open questions** – no deviation from the contract. Not done: the browser check (next role).
No open questions.

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

Checked on 06.12.2026 against the dev server (`ng serve`, started for the check) and the local backend. In every
Playwright call a route on `127.0.0.1:5000` let only `GET` through. Each write was answered in the route (`204`, or
`201` for `POST`; one `409`) and never reached the backend. Every intercepted write was logged with its body, and each
matches the table in section 3. Some states were simulated by changing a `GET` response (see the rows). The snackbar
was read from `mat-snack-bar-container`: its text, its buttons, its box and sideways scrolling. How long it stayed was
measured with a `MutationObserver` in the page. Screenshots are in
`/tmp/claude-1000/-home-piotr-source-schaffbar-kassensystem-software/6d25f3fb-8919-463f-a6dd-40ddbce54b2d/scratchpad/`
(named below).

**Looked at**

Every success snackbar on both sizes looked the same: text only, no button. Desktop (1440): 344 × 48 px, at the
bottom centre. Phone (390): 374 × 48 px, 8 px from each edge (68 px high when the text wraps to two lines). No
sideways scrolling, one snackbar at a time. It stayed 4.24–4.26 s from attach to detach (4000 ms plus the exit
animation).

| Page, action | State / simulated | Size | Seen |
| --- | --- | --- | --- |
| Werkzeug Bandsäge → "Bearbeiten", rename to "Bandsäge Neu" | `PUT /tools/{id}` → 204 | desktop, phone | "Bandsäge Neu gespeichert" – the new name (`tool-edit-desktop.png`, `tool-edit-phone.png`) |
| Same, failing | `PUT /tools/{id}` → 409 `{ code: TOOL_NAME_ALREADY_USED }` (name "Bandsäge Zwei"; an existing name is caught by the dialog itself and sends nothing) | desktop, phone | only "Ein Werkzeug mit diesem Namen gibt es schon." with "Schließen", gone after ~6.1 s; sampled every 0.5 s for 3 s – no success message (`tool-edit-409-desktop.png`, `tool-edit-409-phone.png`) |
| Werkzeug → tab "Hardware", WLAN relay: change IP, "Speichern"; "Relais entfernen …" + confirm | `PUT` / `DELETE /tools/{id}/wlan-relais` → 204 | desktop (both), phone (save) | "WLAN-Relais gespeichert" / "WLAN-Relais entfernt" (`tool-wlan-save-*.png`, `tool-wlan-clear-desktop.png`) |
| Same tab, switch box: choose another, "Speichern"; "Schaltbox trennen …" + confirm | GET `/rfid-readers` extended by a free switch box "Switch Test" (real data has none free); `PUT /tools/{id}/rfid-reader/{readerId}`, `DELETE /tools/{id}/rfid-reader` → 204 | desktop (both), phone (assign) | "Schaltbox zugeordnet" / "Schaltbox getrennt" (`tool-switchbox-*.png`) |
| Werkzeug → "Einweiser hinzufügen": one person, two persons; "Entfernen …" + confirm | `POST` / `DELETE /tools/{id}/instructors` → 204 | desktop | "Einweiser hinzugefügt" / "2 Einweiser hinzugefügt" / "Einweiser entfernt" (`tool-add-instructor-*.png`, `tool-remove-instructor-desktop.png`) |
| Werkzeug → tab "Einweisungen" → "Neue Einweisungen eintragen": one person, two persons | `POST /tool-certifications/batch` → 201 | desktop | "Einweisung eingetragen" / "2 Einweisungen eingetragen" (`tool-batch-*.png`) |
| Werkzeug → tab "Einweisungen", row menu: pause, reactivate, revoke, delete + confirm | `PUT …/pause`, `…/reactivate`, `…/revoke`, `DELETE …/customers/{u}/tools/{t}` → 204 | desktop | "Einweisung pausiert" / "… reaktiviert" / "… entzogen" / "… gelöscht" (`tool-cert-*-desktop.png`) |
| Werkzeug → "Werkzeug löschen …" → list | `DELETE /tools/{id}` → 204, list reload from the backend | desktop, phone | navigates to `/tools`; "Bandsäge gelöscht" stays on the list page for the full 4 s – confirms the contract row "Message after a delete that navigates" (`tool-delete-detail-to-list-*.png`) |
| Werkzeuge → "Werkzeug hinzufügen" | `POST /tools` → 201 | desktop | "Drechselbank angelegt" (`tool-create-desktop.png`) |
| Werkzeuge (view "Liste") → row menu "Werkzeug löschen …" | `DELETE /tools/{id}` → 204 | desktop | "Kappsäge gelöscht" (`tool-delete-list-desktop.png`) |
| Benutzer → "Benutzer hinzufügen" | `POST /customers` → 201 | desktop; phone with a long name | "Greta Gartner hinzugefügt"; on the phone "Maximiliane Konstanze Hohenzollern-Sigmaringen hinzugefügt" wraps to two lines inside the snackbar (`user-create-desktop.png`, `user-create-longname-phone.png`) |
| Benutzer → row menu "Benutzer löschen …" | `DELETE /customers/{id}` → 204 | phone | "Lena Schmitt gelöscht" (`user-delete-list-phone.png`) |
| Benutzer Hans Schmidt → "Bearbeiten": first name, e-mail and city changed ("3 ungespeicherte Änderungen") | the three `PUT`s (`/customers/{id}`, `/contact`, `/address`) each answered after 800 ms | desktop | the requests ran one after the other (answered at 1.15 / 1.96 / 2.76 s); one snackbar "Johannes Schmidt gespeichert" (the new name) only after the last one, nothing before (`user-edit-desktop.png`) |
| Hans Schmidt → RFID tag card "Tag entfernen …" | `PUT /rfid-tag-assignments/unassign` → 204 | phone | "RFID-Tag entfernt" (`user-unassign-tag-phone.png`) |
| Hans Schmidt → tab "Übersicht", certification menu "Reaktivieren …" | `PUT …/reactivate` → 204 | phone | "Einweisung reaktiviert" (`user-overview-cert-reactivate-phone.png`) |
| Hans Schmidt → tab "Einweisungen", row menu: pause, revoke, delete | `PUT …/pause`, `…/revoke`, `DELETE …` → 204 | desktop | "Einweisung pausiert" / "… entzogen" / "… gelöscht" (`user-certs-tab-*-desktop.png`) |
| Hans Schmidt (real open session, checked out) → "Sitzung beenden & abrechnen" → "Beenden & abrechnen" | `PUT /workshop-sessions/{id}/close` → 204 | phone | dialog closes; "Sitzung beendet & abgerechnet" (`user-close-session-dialog-phone.png`, `user-close-session-phone.png`) |
| Julia Schneider (no tag) → "RFID-Tag zuweisen …" → "Leihtag" → "Weiter – Tag auflegen", then "Zuweisung abbrechen" | `POST /rfid-tag-assignments` → 201, then the assignment GETs answered with a `WAITING_FOR_ASSIGNMENT` entry; `PUT …/{id}/cancel` → 204, then the GETs answered with `[]` | desktop | dialog steps "Tag auflegen" and back to "Art wählen" as described; no snackbar at all, the observer saw no `mat-snack-bar-container` (`user-assign-waiting-desktop.png`, `user-assign-cancelled-desktop.png`) |
| Julia Schneider → "Benutzer löschen …" → list | `DELETE /customers/{id}` → 204 | desktop | navigates to `/users`; "Julia Schneider gelöscht" stays on the list (`user-delete-detail-to-list-desktop.png`) |
| RFID-Lesegerät "Theke" → "Bearbeiten": rename; second run: clear the name | `PUT /rfid-readers/{id}` → 204 | desktop | "Theke links gespeichert"; with an empty name (`name: null`) "34:CD:B0:D3:A9:30 gespeichert" (`reader-edit-desktop.png`, `reader-edit-empty-name-desktop.png`) |
| Theke → card "Gerätetyp", "Typ ändern" → RFID-Tag-Register → "Typ speichern" | `PATCH /rfid-readers/{id}/type` → 204 | desktop, phone | "Gerätetyp gespeichert" (`reader-type-change-*.png`) |
| Theke → "Lesegerät löschen …" → list | `DELETE /rfid-readers/{id}` → 204 | phone | navigates to `/rfid-readers`; "Theke gelöscht" stays on the list (`reader-delete-detail-to-list-phone.png`) |
| RFID-Lesegeräte → row menu "Lesegerät löschen …" | GET `/rfid-readers` extended by two free switch boxes, one named "Switch Drechselbank", one without a name (real switch boxes all have a tool and offer only "Details"); `DELETE /rfid-readers/{id}` → 204 | desktop | "Switch Drechselbank gelöscht"; without a name "AA:BB:CC:DD:EE:B2 gelöscht" (`reader-delete-list-desktop.png`, `reader-delete-list-noname-desktop.png`) |
| RFID-Tags → row menu "Zuweisung aufheben …"; "Tag löschen …" | `PUT /rfid-tag-assignments/unassign`, `DELETE /rfid-tags/{id}` → 204 | desktop, phone | "Zuweisung aufgehoben" / "RFID-Tag gelöscht" (`tag-unassign-*.png`, `tag-delete-*.png`) |

Texts on screen are German, with no translation key visible. Console over the whole check: no zod and no Angular
error. The only two errors are the browser's "Failed to load resource … 409" lines of the simulated conflict.

**Findings**

None – no "must", no "should". Every message, text, name rule (new name after a rename, name at the time of the
call, MAC address without a name, `.one` / `.other`), duration, the missing button, the silence of
`assignRfidTag` / `cancelRfidTagAssignment`, the single message of `updateUser` and the message surviving the
navigation after a delete match the contract.

Two things seen on the way, outside this task (not findings of it, for whoever touches them):

- Phone: after a delete on a detail page the list page opens scrolled down, because `mat-sidenav-content` keeps its
  `scrollTop` (516 px measured after deleting Bandsäge from its detail page) – no scroll reset on navigation
  (`tool-delete-detail-to-list-phone.png`).
- Phone: while the snackbar is visible it covers the bottom of the page, e.g. the paginator of the user list, for
  4 s. That is Material's default, accepted by the contract ("Phone": no own layout) (`user-delete-list-phone.png`).

**Not checked**

- English texts: the portal has no language switch (section 3); only the German texts were looked at.
- Not every action on both sizes: the snackbar is one shared Material component, and its layout was measured the same
  for every message on desktop and on phone. Desktop only: instructors, batch certifications, the certification
  menus of the tool, create / delete of a tool, the user edit with three requests, the RFID tag request / cancel,
  the reader edit and the reader delete from the list. Phone only: user delete from the list, close session, remove
  tag, reactivate on the user overview, reader delete from its detail page.
- From the user detail page: the user delete was checked from Julia Schneider. Hans Schmidt's delete is blocked by
  his open session (danger zone with "Zur offenen Sitzung"), so it was not triggered.
- A failing request was checked once (tool edit, `409`). No failing confirmation and no failing
  `cancelRfidTagAssignment` (its `onError` reload) were looked at – `mutation.spec.ts` / the store specs cover "no
  message on error".
- A success replacing a visible error of another request (accepted in the contract) was not provoked.

## 5. Review

<!-- Findings against CLAUDE.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

Reviewed on 06.12.2026 against base `06a4024` (working tree, no own branch, no commits since the base).

**Findings:** none – no "must", no "should".

**Looked at:**

- Contract and scope: the only changed files are the ones the scope names (the 7 stores and their specs,
  `mutation.ts` / `mutation.spec.ts`, `snack-bar-constants.ts`, `de.json` / `en.json`, the five portal skills,
  `schaffbar-portal/CLAUDE.md`, `docs/tasks.md`). No page, dialog, `user-detail-dialogs.service.ts`, ESLint config,
  backend, `TODO.md` or feature README changed.
- `mutation.ts`: `successMessage` is built inside `exhaustMap` before the request (so at arrival, and not for an
  ignored call), shown after `onSuccess` in `next`, nothing in `error`; `snackBar.open(text, undefined, { duration:
  SUCCESS_SNACKBAR_DURATION_MS })` = 4000 ms, no button; `MatSnackBar` / `TranslateService` injected directly.
- Stores: 33 `mutation<` and 31 `successMessage:` counted; the two without one are `assignRfidTag` and
  `cancelRfidTagAssignment`. Each key matches the contract (`<feature>.messages.<mutation>`, the four certification
  texts under `shared.messages`, the two `unassignRfidTag` in their features). Names: create / update from the command
  (`UpdateUserCommand` / `UpdateToolCommand` have required names, so a name is always present); deletes from the loaded row
  or entity; reader `name || macAddress` in all three places; counts through `toCountMessage` → `.one` / `.other`
  with `{ count }`.
- Translations: de and en have the same keys (compared by script). Every text matches the table of question 2,
  in both languages.
- Tests (portal-testing, "Store specs"): every one of the 31 mutations checks its key and parameters with
  `expectSuccessMessage`. Silence is tested for both silent mutations and for failed requests (user list delete, tool
  detail delete, reader detail delete, cancel failure). The new name after an update is tested with a command name
  that differs from the loaded one (reader, tool, user). The list delete is tested with the list reloaded empty, so it
  proves the name is read when the command arrives. `updateUser` checks that no message appears between its requests.
  `mutation.spec.ts` covers the translated text, the duration, no button, the order after `onSuccess`, parameters taken
  at arrival, error, double click, and a mutation without a message. Each positive check would fail without the change.
- Skills and docs: `portal-feature` (Store example and rule), `portal-component` (two rows), `portal-design` (principle
  12; the renumbered 13 is not referenced anywhere), `portal-testing` (providers, mock, helper, checklist),
  `portal-api` (pointer), `schaffbar-portal/CLAUDE.md` "Translations". The row "Erfolgsmeldungen" is deleted from
  `docs/tasks.md`. The `// helper` sections follow the existing convention.
- Reports: section 3 holds against the code (31 mutations, files, keys, tests). I ran `npm run check`: lint and
  Prettier are clean, spec types are clean, **111 test files, 611 tests passed**, the build is OK – as section 3
  claims. Section 2 (backend not run) matches the scope.

**Not reviewed:** the browser behaviour itself (section 4 is taken as reported – no browser in this role); the English
texts on screen (the portal has no language switch).
