# Unassigning a tag takes the person in the path: `PUT /rfid-tag-assignments/{customerId}/unassign`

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

- **Source:** `docs/tasks.md`, "Backend-Funktionen für das Portal" → "RFID-Tag-Zuweisung", row "`/unassign`
  angleichen" ("nichts Sichtbares; die API-Schicht im Portal ruft den neuen Pfad ohne Body" – "`PUT
  /rfid-tag-assignments/unassign` mit der Person im Body → `PUT /rfid-tag-assignments/{customerId}/unassign` nach dem
  Skill `backend-rest-api`, wie `…/{customerId}/cancel` (…, 25.11.2026); vor oder zusammen mit „Beim Entfernen
  deaktivieren“"). Prototype: no artboard – nothing visible changes. Base commit `c889414`.
- **Branch:** –
- **State:** review done

## 1. Spec

### Task

Staff remove a person's RFID tag at the counter ("Tag entfernen …" on the user detail page, "Zuweisung aufheben …" on
the page RFID-Tags). Nothing changes for them: the endpoint behind it is aligned with the others of the counter, which
name the person in the path (`…/{customerId}/cancel`, `PUT /workshop-sessions/{customerId}/close`), instead of sending
the person in a body. This is done before TA-9 ("Beim Entfernen deaktivieren") adds an option to the same endpoint.

### Today

**Backend.**

- `domain/rfid_tag_assignment/web/RfidTagAssignmentController.java`:
  `@PutMapping(value = "/unassign", consumes = APPLICATION_JSON_VALUE) unassignRfidTag(@RequestBody @NotNull @Valid
  UnassignRfidTagRequestBody requestBody)` → `rfidTagAssignmentUnassignRfidTag.process(requestBody.customerId())` →
  `204`. Next to it `@PutMapping(value = "/{customerId}/cancel") cancelRfidTagAssignment(@PathVariable @NotNull @Valid
  CustomerId customerId)` with the comment "cancels the waiting request of the person (TA-10) – by the person the
  counter knows, like GET ?customerId=".
- `domain/rfid_tag_assignment/web/RfidTagAssignmentApiModel.java`: `record UnassignRfidTagRequestBody(@NotNull @Valid
  CustomerId customerId)` – used only by this endpoint.
- `use_case/RfidTagAssignmentUnassignRfidTag.java`: `process(CustomerId)` – customer exists (`404`
  `RESOURCE_NOT_FOUND`, `resource: CUSTOMER`), then `RfidTagAssignmentService.unassignRfidTag(customerId)` (TA-5:
  `NoRfidTagAssignedException`, `409` `NO_RFID_TAG_ASSIGNED`; TA-6: history entry, event `RFID_TAG_UNASSIGNED`).
  Unchanged by this task.
- `domain/rfid_tag_assignment/README.md`: TA-5, TA-6 name no path. TA-10, "Why": "the counter knows the person, not
  the request – so the person is in the path, like `PUT /workshop-sessions/{customerId}/close` (decided 2026-11-25);
  `PUT /rfid-tag-assignments/unassign` with the person in the body differs and stays until a task of its own aligns
  it". TA-9 (planned): "New option for unassigning; needs RT-4 in `RfidTag`" – RT-4 is not implemented
  (`docs/tasks.md`, "RFID-Tags" → "Deaktivieren / Reaktivieren").
- Skill `backend-rest-api`, "Paths and methods": "an action without values → `PUT /{id}/<verb>`, no body"; "A state of
  an aggregate that the portal knows by another id is a path of its own"; "The contract with the portal": backend and
  portal are deployed together, Bruno has every endpoint.
- Tests calling the path: `src/test/.../domain/rfid_tag_assignment/web/RfidTagAssignmentControllerTest.java`
  (`unassignRfidTag_is204`, `unassignRfidTag_withoutAssignedTag_is409WithTheCode`,
  `unassignRfidTag_ofAnUnknownCustomer_is404`; helper `unassignRfidTag(CustomerId)` sends the JSON body; no `400`
  test – cancel has `cancelRfidTagAssignment_withInvalidCustomerId_is400` with `expectNothingCancelled()`);
  `src/test/.../integration/fixture/SchaffbarApi.java` `unassignRfidTag(CustomerId)` – used by
  `integration/RfidTagAssignmentAcceptanceTest` (TA-5, TA-6) and `integration/RfidTagAcceptanceTest`; they go through
  the fixture only.
- Bruno: `core-pos/api/rfid tag assignment/Unassign RFID tag.bru` (`put …/rfid-tag-assignments/unassign`, `body: json`
  with `customerId`); the model for the new form is `Cancel RFID tag assignment.bru` (`…/:customerId/cancel`, `body:
  none`, `params:path`).
- `core-pos/docs/ddd-overview.md` (row `RfidTagAssignmentUnassignRfidTag`) names no path – unchanged.

**Portal.**

- `src/app/shared/api/rfid-tag-assignments/rfid-tag-assignments.api-service.ts`:
  `unassignRfidTag(request: UnassignRfidTagRequest)` → `http.put<void>(`${URL}/unassign`, request)`;
  `cancelRfidTagAssignment(customerId: string)` → `http.put<void>(`${URL}/${customerId}/cancel`, {})`.
- `src/app/shared/api/rfid-tag-assignments/rfid-tag-assignment.api-model.ts`: `interface UnassignRfidTagRequest {
  customerId: string }` – used only by the two mappers below.
- Feature `users`: `users/rfid-tag-assignment.mapper.ts` `toUnassignRfidTagRequest(command)` (spec
  `rfid-tag-assignment.mapper.spec.ts`, "should send the customer"); `users/pages/user-detail/user-detail.store.ts`
  `unassignRfidTag: mutation<UnassignRfidTagCommand>` calls the API with the mapper, reloads the assignment, success
  message `users.messages.unassignRfidTag`; `cancelRfidTagAssignment` calls the API with `command.userId` and no
  mapper. Spec `user-detail.store.spec.ts`, "should only reload the assignment after unassigning the RFID tag" expects
  `PUT ${api}/rfid-tag-assignments/unassign` with body `{ customerId: 'user-1' }`.
- Feature `rfid-tags`: `rfid-tags/rfid-tag.mapper.ts` `toUnassignRfidTagRequest(command)` (spec
  `rfid-tag.mapper.spec.ts`, "should send only the person"); `rfid-tags/rfid-tags.store.ts` `unassignRfidTag` with the
  mapper, reloads the assignments, success message `rfidTags.messages.unassignRfidTag`. Spec `rfid-tags.store.spec.ts`,
  "should send only the person when unassigning and reload the assignments" expects `PUT ${assignmentsUrl}/unassign`
  with body `{ customerId: 'user-1' }`. Its `UnassignRfidTagCommand` (`rfid-tags/rfid-tag.model.ts`) is `{ rfidTagId,
  userId }`; `rfidTagId` is not sent today.
- Skill `portal-api`, "Commands": "path variables as plain arguments, the body as `…Request`"; "Without payload pass
  `{}`"; "Check the body of every command" – the cancel spec checks `toEqual({})`.
- Translations: `shared.errors.NO_RFID_TAG_ASSIGNED` exists in `de.json` / `en.json`; no text changes.

**Not checked:** the prototype (nothing visible changes, no artboard concerned) and the running backend's data (the
task asks nothing about existing data).

### Contract

| Decision | Settled |
| --- | --- |
| New endpoint | `PUT /api/v1/rfid-tag-assignments/{customerId}/unassign`, no body, no `consumes`; `@PathVariable @NotNull @Valid CustomerId customerId` (converter `StringToCustomerIdConverter` exists, cancel uses it) – decided: the row in `docs/tasks.md` and TA-10 "Why" (2026-11-25), skill `backend-rest-api` ("an action without values → `PUT /{id}/<verb>`, no body") |
| Old endpoint | `PUT /api/v1/rfid-tag-assignments/unassign` with body is removed, no transition – decided: skill `backend-rest-api` ("Backend and portal are deployed together"); no device calls it (`web/device/` does not) |
| Request body record | `RfidTagAssignmentApiModel.UnassignRfidTagRequestBody` is removed – decided: no other user |
| Behaviour and use case | unchanged: `RfidTagAssignmentUnassignRfidTag.process(customerId)`, TA-5, TA-6, event `RFID_TAG_UNASSIGNED` – decided: the task changes only the path |
| Answers | `204` success; `404` `RESOURCE_NOT_FOUND`, `resource: CUSTOMER` (unknown person); `409` `NO_RFID_TAG_ASSIGNED` (TA-5); `400` without `code` for a path value that is not a UUID (new – before, a broken `customerId` in the body was a `400` too) – decided: skill `backend-rest-api`, "Status codes" |
| Error codes and texts | no new or changed code; `shared.errors.NO_RFID_TAG_ASSIGNED` stays – decided: nothing new is thrown |
| Rule ids | none new, none changed – decided: no rule changes |
| Portal API service | `unassignRfidTag(customerId: string): Observable<void>` → `http.put<void>(`${RFID_TAG_ASSIGNMENTS_API_URL}/${customerId}/unassign`, {})`, like `cancelRfidTagAssignment` – decided: skill `portal-api` ("path variables as plain arguments", "Without payload pass `{}`") |
| Portal request type and mappers | `UnassignRfidTagRequest` is removed from `rfid-tag-assignment.api-model.ts`; `toUnassignRfidTagRequest` is removed from `users/rfid-tag-assignment.mapper.ts` and `rfid-tags/rfid-tag.mapper.ts` with their spec cases; both stores call `unassignRfidTag(command.userId)`, as `cancelRfidTagAssignment` does – decided: skill `portal-api` (no `…Request` without a body), the cancel mutation in `user-detail.store.ts` |
| Portal behaviour | unchanged: same confirmation dialogs, same reloads, same success messages, same error snackbar – decided: the row ("nichts Sichtbares") |
| Feature commands | `UnassignRfidTagCommand` of both features stays as it is (`users`: `{ userId }`, `rfid-tags`: `{ rfidTagId, userId }`) – decided: the command is what the page knows, not the request (skill `portal-feature`); out of scope below |
| Devices | not affected – decided: the endpoint is the portal's, `web/device/` does not use it |
| Order with TA-9 | now, before TA-9 – decided: the row says "vor oder zusammen mit „Beim Entfernen deaktivieren“", and TA-9 needs RT-4, which does not exist yet; how TA-9's option reaches the new path is TA-9's decision |
| Deploy | backend and portal together; no migration, no new configuration – decided: skill `backend-rest-api` |

### Scope

**Backend** (`schaffbar-backend/core-pos/`):

- `RfidTagAssignmentController.unassignRfidTag`: path `/{customerId}/unassign`, path variable as in the contract, no
  body, no `consumes`; drop the import of `UnassignRfidTagRequestBody`. A comment like the one above
  `cancelRfidTagAssignment` is enough if it says something the code can't (the person the counter knows).
- `RfidTagAssignmentApiModel`: remove `UnassignRfidTagRequestBody`.
- `RfidTagAssignmentControllerTest`: the helper calls the new path without body; the three existing cases stay; a new
  `400` case for a path value that is not a UUID that also proves the use case was not called (skill
  `backend-testing`, "Controller" – load it, do not copy the cancel test).
- `integration/fixture/SchaffbarApi.unassignRfidTag(CustomerId)`: the new path, no body, with a URI template like
  `cancelRfidTagAssignment`. The acceptance tests need no change of their own.
- Bruno `api/rfid tag assignment/Unassign RFID tag.bru`: `url: {{domain_url}}/api/v1/rfid-tag-assignments/:customerId/unassign`,
  `body: none`, `params:path { customerId: … }`, no `Content-Type` header, `seq: 6` kept – as `Cancel RFID tag
  assignment.bru`.
- `domain/rfid_tag_assignment/README.md`: TA-10 "Why" – the sentence "`PUT /rfid-tag-assignments/unassign` with the
  person in the body differs and stays until a task of its own aligns it" is replaced by a short note that unassigning
  follows the same form (`PUT /rfid-tag-assignments/{customerId}/unassign`), with today's date next to 2026-11-25; TA-5
  may name the endpoint in "Enforced in" as TA-10 does. Nothing else in the README changes.
- `docs/tasks.md`: besides deleting the finished row, the row "Beim Entfernen deaktivieren" (same table) names
  "`PUT /rfid-tag-assignments/unassign`" – change it to "`PUT /rfid-tag-assignments/{customerId}/unassign`".
- Pitfall: no route conflict – `PUT /assign` has one segment, `PUT /{customerId}/unassign` two, `GET /history` is a
  `GET`; a path value `assign` would be a `400` from the converter.

**Portal** (`schaffbar-portal/`):

- `shared/api/rfid-tag-assignments/rfid-tag-assignments.api-service.ts`: `unassignRfidTag(customerId: string)` as in the
  contract; drop the import of `UnassignRfidTagRequest`.
- `shared/api/rfid-tag-assignments/rfid-tag-assignment.api-model.ts`: remove `UnassignRfidTagRequest` (the section
  "requests" keeps `RequestRfidTagAssignmentRequest`).
- `users/rfid-tag-assignment.mapper.ts` + `.spec.ts`, `rfid-tags/rfid-tag.mapper.ts` + `.spec.ts`: remove
  `toUnassignRfidTagRequest` and its `describe`; clean the imports (`UnassignRfidTagCommand` is then unused in the
  `users` mapper, `UnassignRfidTagRequest` / `UnassignRfidTagCommand` in the `rfid-tags` mapper).
- `users/pages/user-detail/user-detail.store.ts`, `rfid-tags/rfid-tags.store.ts`: `request: (command) =>
  store._rfidTagAssignmentsApi.unassignRfidTag(command.userId)`; drop the mapper imports. `onSuccess` and
  `successMessage` stay.
- `user-detail.store.spec.ts`, `rfid-tags.store.spec.ts`: expect `PUT …/rfid-tag-assignments/user-1/unassign` with
  body `{}` (as the cancel spec); test names that say "send only the person" are reworded to what is now checked.
- No change to components, dialogs, translations or a feature `README.md`.

**Docs and building blocks:** no skill, `AGENTS.md`, ADR, ArchUnit rule or configuration changes. The skills
`backend-rest-api` and `portal-api` do not mention `/unassign`; `portal-feature`, `portal-component`,
`portal-testing` mention only `UnassignRfidTagCommand` / `rfidTagUnassigned`, which stay.

**Not part of this task:**

- TA-9 (deactivate when unassigning) and RT-4 – their own rows in `docs/tasks.md`.
- "Tag ersetzen" (unassign and request in one step) – its own row.
- `rfidTagId` in the `rfid-tags` feature's `UnassignRfidTagCommand` is not sent today and will not be after – it
  stays; whether it is needed (e.g. for TA-9 or "Zuweisung vom Tag aus") is decided there.
- The other body-carrying commands of the controller (`POST /` request, `PUT /assign` by tag id) – they fit the skill
  (create with body; the reader at the counter knows the tag, not an assignment) and stay.

### Open questions

None – the path, the removal of the old one and the order with TA-9 are decided by the row in `docs/tasks.md`, TA-10
"Why" (2026-11-25) and the skills `backend-rest-api` and `portal-api`.

### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->

Released on 09.12.2026 (pkrantz in the chat, entered by the main session)

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

**Changed**

- `domain/rfid_tag_assignment/web/RfidTagAssignmentController.java`: `unassignRfidTag` is now
  `@PutMapping(value = "/{customerId}/unassign")` with `@PathVariable @NotNull @Valid CustomerId customerId`, no body
  and no `consumes`. It still calls `rfidTagAssignmentUnassignRfidTag.process(customerId)` and answers `204`. The import of
  `UnassignRfidTagRequestBody` is gone. Comment above it: "by the person the counter knows, like cancel (TA-10)".
- `domain/rfid_tag_assignment/web/RfidTagAssignmentApiModel.java`: `UnassignRfidTagRequestBody` removed. The
  `CustomerId` / `Valid` imports stay because `RequestRfidTagAssignmentRequestBody` still uses them.
- `domain/rfid_tag_assignment/README.md`: TA-5 "Enforced in" now names `RfidTagAssignmentUnassignRfidTag`
  (`PUT /rfid-tag-assignments/{customerId}/unassign`). In the TA-10 "Why", the sentence about the old body form is
  replaced by "unassigning follows the same form, `PUT /rfid-tag-assignments/{customerId}/unassign` (decided
  2026-12-09)". Nothing else changed.
- Bruno `api/rfid tag assignment/Unassign RFID tag.bru`: `url: {{domain_url}}/api/v1/rfid-tag-assignments/:customerId/unassign`,
  `body: none`, `params:path { customerId: … }`, no `Content-Type` header, `seq: 6` kept.
- `docs/tasks.md`: the row "Beim Entfernen deaktivieren" now names `PUT /rfid-tag-assignments/{customerId}/unassign`.
- Use case, service, entity, exceptions, events: unchanged. No new or changed rule id or error code.
  `core-pos/docs/ddd-overview.md` is unchanged because it names no path.

**Contract**

As in the spec:

- `PUT /api/v1/rfid-tag-assignments/{customerId}/unassign`, no body. The portal may send `{}`: with no `consumes` and
  no `@RequestBody`, the body is ignored.
- `204`: success.
- `404` with `code: RESOURCE_NOT_FOUND` and `resource: CUSTOMER`: the person does not exist.
- `409` with `code: NO_RFID_TAG_ASSIGNED`: the person has no assigned tag (TA-5).
- `400` without `code`: the path value is not a UUID.
- The old `PUT /api/v1/rfid-tag-assignments/unassign` with a body no longer exists. A call to it now fails: the
  segment `unassign` does not match `/{customerId}/unassign`, and `/assign` is a different literal, so Spring answers
  with no handler (`404`/`405`). No error code is defined for that, and it should not happen once the portal is
  deployed with the backend.

**Tests**

- `RfidTagAssignmentControllerTest`:
  - The helper `unassignRfidTag(CustomerId)` now delegates to a new overload `unassignRfidTag(String customerId)`,
    which sends `PUT /api/v1/rfid-tag-assignments/<customerId>/unassign` with no body.
  - The three existing cases stay unchanged: `unassignRfidTag_is204`, `unassignRfidTag_withoutAssignedTag_is409WithTheCode`
    and `unassignRfidTag_ofAnUnknownCustomer_is404`.
  - New case `unassignRfidTag_withInvalidCustomerId_is400`: `"not-a-uuid"` gives `400`, and a new
    `expectNothingUnassigned()` (`verify(…, never()).process(any())`) proves the use case was not called.
- `integration/fixture/SchaffbarApi.unassignRfidTag(CustomerId)`: now
  `put().uri("/api/v1/rfid-tag-assignments/{customerId}/unassign", customerId.getValue())`, no body. TA-5/TA-6 in
  `RfidTagAssignmentAcceptanceTest` and `RfidTagAcceptanceTest` run through it unchanged and pass.
- `mvn -q spotless:apply`, then `mvn -q test` with Docker: exit 0. Counted from `target/surefire-reports/`: 697
  tests, 0 failures, 0 errors, 0 skipped.

**For the deploy**

- The backend and the portal must be deployed together: the portal still calls the old path until the portal part is
  built.
- The backend needs a restart.
- No migration and no new configuration.

**Not done, not checked, open questions**

- I did not delete the finished row "`/unassign` angleichen" from `docs/tasks.md`. The spec has a portal part, so by
  the role `implement-backend` the portal role deletes it.
- Not checked against the running backend; only the tests ran.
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

**Changed**

- API layer: `shared/api/rfid-tag-assignments/rfid-tag-assignments.api-service.ts`: `unassignRfidTag(customerId:
  string): Observable<void>` now calls `http.put<void>(`${RFID_TAG_ASSIGNMENTS_API_URL}/${customerId}/unassign`, {})`,
  the same way `cancelRfidTagAssignment` does. The import of `UnassignRfidTagRequest` is gone.
  `shared/api/rfid-tag-assignments/rfid-tag-assignment.api-model.ts`: `UnassignRfidTagRequest` is removed. The
  "requests" section keeps `RequestRfidTagAssignmentRequest`.
- Feature `users`: `toUnassignRfidTagRequest` is removed from `users/rfid-tag-assignment.mapper.ts`, along with the
  imports it alone used (`UnassignRfidTagRequest`, `UnassignRfidTagCommand`).
  `users/pages/user-detail/user-detail.store.ts` now has `unassignRfidTag` call
  `store._rfidTagAssignmentsApi.unassignRfidTag(command.userId)`. Its mapper import is gone, and `onSuccess` and
  `successMessage` are unchanged.
- Feature `rfid-tags`: `toUnassignRfidTagRequest` is removed from `rfid-tags/rfid-tag.mapper.ts`, together with its
  now empty "command → request" section and its imports. `rfid-tags/rfid-tags.store.ts` makes the same change as
  the `users` store. `UnassignRfidTagCommand` (`{ rfidTagId, userId }`) stays as it is.
- Pages, dialogs, components, translations: unchanged.
- `docs/tasks.md`: the finished row "`/unassign` angleichen" is deleted. The backend had already rewritten the row
  "Beim Entfernen deaktivieren".

**Decisions**

- None. Nothing was entered in a feature `README.md`, because nothing visible changes and no portal rule is new.

**Tests**

- `users/rfid-tag-assignment.mapper.spec.ts` and `rfid-tags/rfid-tag.mapper.spec.ts`: the `describe` blocks of
  `toUnassignRfidTagRequest` are removed.
- `users/pages/user-detail/user-detail.store.spec.ts`: the case is now "should unassign the RFID tag without a body
  and only reload the assignment". It expects `PUT …/rfid-tag-assignments/user-1/unassign` through the spec's
  `expectPut` helper, with body `{}`. The assignment reload and the success message `users.messages.unassignRfidTag`
  are checked as before.
- `rfid-tags/rfid-tags.store.spec.ts`: the case is now "should unassign by the person without a body and reload the
  assignments". It expects `PUT ${assignmentsUrl}/user-1/unassign` with body `{}`. The command carries `rfidTagId:
  'id-1'`, and the URL shows that the person is used and not the tag. The assignments reload and the success message
  `rfidTags.messages.unassignRfidTag` are checked as before.
- `npm run check`: exit 0. Lint and Prettier are clean, the spec types are clean, 111 test files with 612 tests
  passed (two fewer than before because the two mapper cases are removed), and the build succeeds.

**For the browser check**

Nothing visible changes. What can be checked is that the request goes to the new path and that both places behave
as before:

- User detail page, Overview tab, RFID tag card of a person with an assigned tag → "Tag entfernen …". Confirming the
  dialog sends `PUT /api/v1/rfid-tag-assignments/<userId>/unassign` with body `{}`. To avoid writing to the database,
  simulate the answers:
  - `204`: the card reloads the assignment (simulate `GET /rfid-tag-assignments?customerId=<userId>` → `[]`) and
    shows the success message `users.messages.unassignRfidTag`.
  - `409` with `code: NO_RFID_TAG_ASSIGNED`: the snackbar shows the text of `shared.errors.NO_RFID_TAG_ASSIGNED`.
  - `404` with `code: RESOURCE_NOT_FOUND`: the snackbar shows that text.
  - Cancelling the dialog sends no request.
- Page RFID-Tags, row menu of an assigned tag → "Zuweisung aufheben …". This is the same request with the
  assignee's id in the path, followed by a reload of `GET /rfid-tag-assignments`. The same three answers apply, and
  the success message is `rfidTags.messages.unassignRfidTag`.
- Check that no request goes to the old `PUT /api/v1/rfid-tag-assignments/unassign`.

**Deviations, not done, open questions**

- Deviations from the contract: none.
- Not done: no browser check (that is the next role) and no check against the running backend.
- Open questions: none.

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

Checked on 09.12.2026 against the local backend (`127.0.0.1:5000`) and a dev server started for this check
(`localhost:4200`). In every Playwright call that navigated, `unrouteAll` ran first and every request to the backend
except `GET` was intercepted. Each `PUT …/unassign` was answered by the route (`204` / `409` / `404`) or aborted, and
none reached the backend. After the check, `GET /rfid-tag-assignments` returns the same two assignments as before.
Screenshots are in `/tmp/claude-1000/s/701374084088/scratchpad/`.

**Looked at**

- User detail page of Hans Schmidt (real person with fixed tag `C385 A62C`), tab Übersicht, card RFID-Tag, button
  "Tag entfernen …". Desktop 1440 and phone 390.
  - Dialog "RFID-Tag entfernen?": the text explains the consequence, the focus is on "Abbrechen", and the confirm
    button is "Tag entfernen". "Abbrechen" sends no request.
  - Confirm, simulated `204`: one `PUT /api/v1/rfid-tag-assignments/e5d24bd1-…/unassign` with body `{}`, then only
    `GET /rfid-tag-assignments?customerId=e5d24bd1-…` reloads (simulated → `[]`). The snackbar shows "RFID-Tag
    entfernt". The card switches to "Kein RFID-Tag zugewiesen." with "RFID-Tag zuweisen …", and the tag badge
    leaves the header. Checked on desktop and phone (`user-unassign-204-desktop.png`, `user-unassign-204-phone.png`).
  - Confirm, simulated `409` `NO_RFID_TAG_ASSIGNED`: same request. The snackbar shows "Der Person ist kein RFID-Tag
    zugewiesen.", nothing reloads, the card stays (`user-unassign-409-desktop.png`).
  - Confirm, simulated `404` `RESOURCE_NOT_FOUND` (`resource: CUSTOMER`): the snackbar shows "Der Eintrag existiert
    nicht (mehr).", nothing reloads (`user-unassign-404-desktop.png`).
- Page RFID-Tags, desktop 1440 and phone 390, real list (3 tags, 2 assigned). Row menu "Aktionen für 2373 C001"
  (Jan Bauer, loan tag) shows "Profil von Jan Bauer" and "Zuweisung aufheben …".
  - Dialog "Zuweisung aufheben": the consequence text is shown, the focus is on "Abbrechen", and "Abbrechen" sends no
    request.
  - Confirm, simulated `204`: one `PUT /api/v1/rfid-tag-assignments/f48143e5-…/unassign` with body `{}`. The path has
    the assignee's id and not the tag id. Then `GET /rfid-tag-assignments` reloads (simulated: the real list without
    Jan Bauer). The snackbar shows "Zuweisung aufgehoben". The row becomes "Frei –", and the subtitle and chips count
    1 assigned and 2 free. Checked on desktop and phone (`rfid-tags-unassign-204-desktop.png`,
    `rfid-tags-unassign-204-phone.png`).
  - Confirm, simulated `409` / `404`: the same snackbar texts as on the user page, and the row stays "Zugewiesen".
- In the network log of the whole session, no request went to the old `PUT /api/v1/rfid-tag-assignments/unassign`.
  All 10 unassign requests used `…/{customerId}/unassign`.
- No horizontal scrolling on either page on the phone (`scrollWidth` = 390). All texts were German, with no
  translation keys. The console showed only the expected "Failed to load resource" lines for the simulated or aborted
  `PUT`s (409, 404, `ERR_FAILED`), with no zod or Angular error.

**Findings**

- **should** (exists before this task and is already in `docs/tasks.md`, row "Dialoge auf dem Handy"; not caused by
  this task): user detail page and page RFID-Tags, both unassign dialogs, phone 390. The dialog is cut off.
  `confirm-action-dialog.service.ts` opens it with `minWidth: DIALOG_WIDTH.medium` (600 px), and the panel measures
  x = −105, width 600. The title, the start of the text and the confirm button ("Tag entfernen" / "Zuweisung
  aufheben") lie partly outside the screen. Expected by skill `portal-verify-ui`, "What to look for": no dialog cut off
  on the phone. Screenshots: `user-unassign-dialog-phone.png`, `rfid-tags-unassign-dialog-phone.png`. Nothing to do
  in this task: the existing row covers it ("wohl alle mit `DIALOG_WIDTH`"), and the confirm dialogs could be named
  there as affected too.

  Decision pkrantz (in the chat, 10.12.2026): not fixed in this task; the confirm dialogs
  (`confirm-action-dialog.service.ts`) are added to the row "Dialoge auf dem Handy" in `docs/tasks.md`.

  State: not fixed – outside the task; the row "Dialoge auf dem Handy" in `docs/tasks.md` now names the confirm
  dialogs (main session on the maintainer's word, 10.12.2026).

No finding against the contract: both places behave as before, and the request goes to the new path with body `{}`.

**Not checked**

- The real backend's answer to the new path: by the rules of this role, every write was simulated.
- `400` for a path value that is not a UUID: the portal always sends the id of a loaded person, so this state can't
  be reached from the UI.
- Phone screenshots of the `409` / `404` snackbars: checked on desktop only. The snackbar is the same global
  component as in the `204` case, which was looked at on the phone.

## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->

Reviewed on 10.12.2026 against base `c889414` (`git diff c889414`, `git status`; no own branch).

**Findings:** none – 0 must, 0 should.

**What I looked at**

- **Contract, backend.** `RfidTagAssignmentController.java:101-107`: `PUT /{customerId}/unassign`,
  `@PathVariable @NotNull @Valid CustomerId`, no body, no `consumes`, calls `process(customerId)`, `204`. The import of
  `UnassignRfidTagRequestBody` is gone. `RfidTagAssignmentApiModel.java`: the record is removed, and the `CustomerId` /
  `Valid` imports are still used by `RequestRfidTagAssignmentRequestBody`. There is no route conflict with `PUT /assign`
  or `GET /history`. The use case, service, exceptions and codes are unchanged. `git grep` finds no rest of the old path,
  `UnassignRfidTagRequest` or `toUnassignRfidTagRequest` outside this spec.
- **Contract, portal.** `rfid-tag-assignments.api-service.ts:51-53` is
  `unassignRfidTag(customerId: string)` → `put<void>(…/${customerId}/unassign, {})`, the same as cancel (skill
  `portal-api`, "Commands": path variable as a plain argument, `{}` without a payload). `UnassignRfidTagRequest` is
  removed from `rfid-tag-assignment.api-model.ts` ("requests" keeps `RequestRfidTagAssignmentRequest`). Both mappers
  have lost `toUnassignRfidTagRequest`, their spec cases and the now unused imports. The empty "command → request"
  section is gone from `rfid-tags/rfid-tag.mapper.ts`. Both stores call `unassignRfidTag(command.userId)`, with
  `onSuccess` and `successMessage` unchanged. Both feature commands are unchanged. No component, dialog, translation or
  feature `README.md` was touched. Prettier is clean on the changed portal files.
- **Tests.** `RfidTagAssignmentControllerTest`: the request goes through the `// when` method with a `String` overload,
  as skill `backend-testing`, "Structure of a test" asks. The three cases stay. The new
  `unassignRfidTag_withInvalidCustomerId_is400` (`:381-389`) checks `400` and, through `expectNothingUnassigned()`, that
  the use case is never called. It would fail without the change, because the old route has no `/{x}/unassign`.
  `SchaffbarApi.unassignRfidTag` uses the URI template without a body, so the TA-5 / TA-6 acceptance tests now run
  through the new path in the Spring context. `MediaType` is still used in the fixture. Both store specs expect the new
  URL and body `{}` and would fail against the old path. The `rfid-tags` spec passes `rfidTagId: 'id-1'` and expects
  `user-1` in the path. The success message and the reload of exactly the affected resource are still checked
  (skill `portal-testing`, "Store specs").
- **Docs.** README TA-5 "Enforced in" names the endpoint. In TA-10 "Why", the sentence about the body form is replaced,
  and both dates (2026-11-25, 2026-12-09) stand, as `AGENTS.md`, "Decisions" asks. Bruno `Unassign RFID tag.bru` has
  the same shape as `Cancel RFID tag assignment.bru` (`:customerId`, `body: none`, `params:path`, no header, `seq: 6`).
  `docs/tasks.md`: the finished row is deleted and the TA-9 row names the new path. The other change there (row
  "Dialoge auf dem Handy") is outside "Scope", but it was made by the main session on the maintainer's word
  (section 4), not by the implementing roles. `ddd-overview.md` names no path and is correctly unchanged.
- **Reports.** Every claim in sections 2 and 3 about files, signatures, removed code and test names matches the code.

**Not reviewed**

- I did not rerun `mvn -q test` or `npm run check`, because no finding depends on them. The counts (697 backend, 612
  portal) are taken from the reports and not verified.
- I did not repeat the browser check of section 4. This role uses no browser.
- How this review was done: my first Read of this file covered all of it, so I saw sections 2–4 before the code, which
  breaks role `review`, "Read – in this order". To make up for it, I checked every claim of those sections against the
  diff and the full files instead of taking it over.
