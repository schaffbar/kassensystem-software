---
name: portal-dialog
description: How to write or change a dialog in schaffbar-portal (Angular 22, Angular Material) – a shared dialog in `src/app/shared/dialogs/` built as modal (+ container if it loads data) + service, a dialog of one feature built the same way in `<feature>/components/`, or a form dialog in a feature. Use when adding a new dialog or confirmation, a dialog that has to load data, opening a dialog from a page, changing dialog options, or reviewing or testing a dialog.
---

# Dialogs in schaffbar-portal

There are three kinds of dialogs:

| Kind                      | Where                                         | Example                                         |
| ------------------------- | --------------------------------------------- | ----------------------------------------------- |
| **shared dialog**         | `src/app/shared/dialogs/<name>-dialog/`       | `confirm-delete-dialog`, `close-session-dialog` |
| **dialog of one feature** | `src/app/<feature>/components/<name>-dialog/` | `delete-user-dialog`, `delete-tool-dialog`      |
| **form dialog**           | `src/app/<feature>/components/<name>-form/`   | `new-tool-form`, `update-user-form`             |

A **shared dialog** is the pattern for every dialog that is not a form: a confirmation, a summary, anything that
can be opened from more than one place. It always consists of a **modal** and a **service**, plus a **container**
when the dialog has to load data itself. A **dialog of one feature** is built exactly like it, but lives in its
feature: its content, its guard and its next step belong to that feature (see "Dialog of one feature"). A **form
dialog** holds a form with its own state and is opened by one page only – it stays one component (see "Form dialogs"
at the end).

Reference implementations:

- [confirm-delete-dialog/](../../../schaffbar-portal/src/app/shared/dialogs/confirm-delete-dialog/) – nothing to load:
  modal + service
- [confirm-action-dialog/](../../../schaffbar-portal/src/app/shared/dialogs/confirm-action-dialog/) – same, with a
  `destructive` flag
- [close-session-dialog/](../../../schaffbar-portal/src/app/shared/dialogs/close-session-dialog/) – loads data:
  container + modal + service
- [delete-user-dialog/](../../../schaffbar-portal/src/app/users/components/delete-user-dialog/) – dialog of one
  feature: modal + service, a checkbox as guard, a blocked state with the next step
- [delete-tool-dialog/](../../../schaffbar-portal/src/app/tools/components/delete-tool-dialog/) – dialog of one
  feature that loads data: container + modal + service, typing the name as guard

## Shared dialog: the parts

```
src/app/shared/dialogs/
  dialog-constants.ts                       DIALOG_WIDTH and other dialog constants
  <name>-dialog/                            one folder per dialog
    <name>-dialog-modal.component.{ts,html,scss,spec.ts}
    <name>-dialog-container.component.{ts,html,spec.ts}   only if the dialog loads data
    <name>-dialog.service.{ts,spec.ts}
```

| Part          | Gets                                     | Does                                                                                     | Knows `MatDialog` / `dialogRef`? |
| ------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------- |
| **modal**     | inputs: `viewModel`, loading/error state | the whole dialog UI (title, content, buttons), emits outputs                             | no                               |
| **container** | ids as `input.required()`                | loads with `httpResource`, maps to the view model, renders the modal, closes `dialogRef` | `dialogRef` only                 |
| **service**   | what the caller has (ids, texts)         | opens the dialog with the common options, returns the result as `Observable`             | `MatDialog`                      |

Without loading the service plays the container's part: it opens the modal directly and connects its outputs to
`dialogRef` with `outputBinding`.

A shared dialog belongs to no feature, so it doesn't reach into one:

- It imports only from `shared/` – the container from `shared/api` (API service and API model, see skill `portal-api`),
  everything from `shared/models` (enums). **Nothing from a feature**: no feature model, no command, no store.
- It therefore never builds or returns a command. It returns **yes/no** (`Observable<boolean>`) or, if the user
  chooses something, a result type of its own exported from the modal file. The caller builds the command from what
  it knows (its inputs) – see "Caller".
- The dialog's own texts (title, labels, hints, buttons) live under `shared.dialogs.<name>.*` in `public/i18n/*.json`
  (`shared.dialogs.closeSession.title`, `shared.dialogs.confirmDelete.actions.cancel`) – also when a page shows a
  similar text. Texts the caller passes in the view model (confirmations) are the caller's keys.

Decide first: **does the dialog need data the caller doesn't already have, or that must be current at the time of
the action** (e.g. totals that change while the page is open)? → container. Otherwise → modal + service.

## Modal

```ts
export interface ConfirmDeleteDialogViewModel {
  // translation keys
  title: string;
  message: string;
  confirmLabel: string;
  // plain text
  entity?: string;
}

@Component({
  selector: 'schbar-confirm-delete-dialog-modal',
  templateUrl: './confirm-delete-dialog-modal.component.html',
  imports: [MatButtonModule, MatDialogModule, TranslatePipe],
})
export class ConfirmDeleteDialogModalComponent {
  readonly viewModel = input.required<ConfirmDeleteDialogViewModel>();

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
```

```html
@let currentViewModel = viewModel();

<h2 mat-dialog-title>{{ currentViewModel.title | translate }}</h2>

<mat-dialog-content>…</mat-dialog-content>

<mat-dialog-actions>
  <button matButton="outlined" type="button" cdkFocusInitial (click)="cancelled.emit()">…</button>
  <button class="danger-button" matButton="filled" type="button" (click)="confirmed.emit()">…</button>
</mat-dialog-actions>
```

Rules:

- Name `<Name>DialogModalComponent`, selector `schbar-<name>-dialog-modal`. The view model is
  `<Name>DialogViewModel`, exported from the modal file – it is the modal's input `viewModel`.
- **Inputs and outputs only.** No `MAT_DIALOG_DATA`, no `inject(MatDialogRef)`, no `[mat-dialog-close]`, no service,
  no store. The modal can be rendered and tested like any presentational component.
- The view model is shaped for display, not the API model: only the fields the modal shows, already combined
  (e.g. `workshop: { minutes, units }`). Comment only what the type can't say (translation key vs. plain text,
  what `null` means).
- Confirm is `confirmed = output<void>()` (or `output<…Result>()` for a choice of the user), cancel is always
  `cancelled = output<void>()`. No commands – the view model contains only what is displayed, no ids for a command.
- Layout: `mat-dialog-title`, `mat-dialog-content`, `mat-dialog-actions` – no `<mat-divider />`, the spacing comes
  from `mat.dialog-overrides` in `src/styles.scss`. Buttons: cancel first (`matButton="outlined"`), then confirm
  (`matButton="filled"`, `danger-button` for destructive actions), every button `type="button"`.
- `cdkFocusInitial` on cancel for destructive or irreversible actions (delete, closing a session) – an accidental
  Enter must not confirm.
- A modal that receives loading state shows a `<mat-spinner diameter="40" />` while loading, an error text
  (`shared.errors.loadFailed`) on a load error, a hint instead of the data when the action is not possible
  (no data, a running usage, …) – and disables confirm in all these cases with a `computed` (`canClose`).

## Dialog of one feature

A dialog that only one feature opens – from its list and its detail page – and that is more than a yes/no question
lives in `<feature>/components/<name>-dialog/`, with the same parts, names and rules as a shared dialog (modal,
service with one `open`, container only if it loads data, `bindings`, `DIALOG_WIDTH`, `disableClose: true`). The
differences:

- It may use what its feature has: its translation keys (`<feature>.dialogs.<action>.*`, AGENTS.md "Translations"),
  its pipes (`rfidReaderTypeKey`) – but still no store and no command, and no feature model in its view model (skill
  `portal-component`, "ViewModel"). It returns `true` / `false` (or a result type); the caller builds the command or
  navigates.
- Its container imports `shared/api` like the container of a shared dialog (ESLint allows every
  `*-dialog-container.component.ts`, and keeps the bans of a dumb component for it: no store, `Router`,
  `MatDialog`, snackbar).
- **Exception to "Container: gets only ids":** next to the id, its container may get the caller's view model of what
  the caller decides – `delete-tool-dialog-container` gets `toolId` and `viewModel` (name, the switch box and relay
  lines, `usedBy` for the blocked state) and loads only what must be current (the certifications). Why: the blocked
  state comes from the page's data (the running tools of the list, T-17) and the hardware lines from
  the tool the page shows; loading them again would duplicate the page's data without making the action safer – the
  backend's `409` stays the explanation for a stale page.
- Once a second feature needs it, it moves to `shared/dialogs/` and its texts to `shared.dialogs.<name>.*`.

Why: the delete dialogs of a person, a tool, a reader and a WLAN relay each have their own consequences, guard, data
and next step into their feature – a shared view model would carry a variant of each part per entity.

The deletes of a person, a tool and an RFID reader use such a dialog (`delete-user-dialog`, `delete-tool-dialog`,
`delete-rfid-reader-dialog`): the title a question with the name, the consequences as a list, for far-reaching ones a
guard (a checkbox, typing the name) that enables the red button, `role: 'alertdialog'`, and a **blocked state** when
a rule forbids deleting – an icon in `warn` / `info`, the reason, "Schließen" and the next step as a filled navy
button (global class `nav-button`, skill `portal-design`); `true` then means "go to the next step", the caller knows
which state it opened.
The round icon above the title is `schbar-dialog-icon` (skill `portal-design`).

The delete of a WLAN relay (`wifi-relays/components/delete-wifi-relay-dialog/`) and its switch-off
(`switch-off-wifi-relay-dialog/`) are dialogs of one feature too, but without a guard or a blocked state: they switch
the relay off first and wait for that request ("A dialog that waits for its request" below).

## A dialog that waits for its request

Normally a dialog closes with `true` and the caller's store runs the command. A dialog that must show the outcome of
its own request – "Einchecken" / "Auschecken" (`users/components/check-in-dialog/`, `check-out-dialog/`): the gate
may have been faster, the request may fail and is retried; "WLAN-Relais jetzt ausschalten?" / "WLAN-Relais …
löschen?" (`wifi-relays/components/switch-off-wifi-relay-dialog/`, `delete-wifi-relay-dialog/`): the relay may not
answer, then retry or „Trotzdem löschen“ – stays open instead:

- The store keeps the result in its state (`checkInResult: 'checkedIn' | 'alreadyIn' | 'failed' | null`, set in the
  mutation's `onSuccess` / `onError`, cleared by the caller before it opens the dialog); the caller maps it with the
  mutation's `isPending` to the modal's state (`'saving'` while pending) in a `computed` and passes that signal and a
  callback that runs the command – `open(viewModel, state, checkInConfirmed)`.
- The modal gets the state as an input and emits `confirmed` on every click (again after a failure) – or a result
  type when the user chooses (`DeleteWifiRelayDialogChoice { force }`); it never closes.
- The part that holds `dialogRef` closes on success: the container with an `effect` on its `state` input, a service
  without container with an `effect` it destroys in `afterClosed()` (`{ injector, manualCleanup: true }`).
- Its request turns the snackbar of the error interceptor off (skill `portal-api`, "Errors from the backend").

Why: `mutation()` reports no outcome per call, and an outcome in the store is what the open dialog can follow – like
the RFID tag dialog follows the assignment (decided 2026-12-20, issue #8).

## Confirmations

A yes/no question before an action uses one of the two confirmation dialogs – no new dialog per action; only the
deletes of a person, a tool, a reader and a WLAN relay and the switch-off of a WLAN relay have their own dialog
("Dialog of one feature" above). **Every
button with `danger-button` asks first** (unassign a tag, remove instructors, clear a reader, …) – no red button acts
directly:

| Action                                    | Service                                                                      | Confirm button                                                                                                      |
| ----------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| delete                                    | `ConfirmDeleteDialogService.open({ title, message, confirmLabel, entity? })` | `confirmLabel`, always `danger-button`, focus on cancel                                                             |
| everything else (pause, revoke, clear, …) | `ConfirmActionDialogService.open({ …, confirmLabel, destructive })`          | `confirmLabel`; `destructive: true` → `danger-button` + focus on cancel, `false` → normal button + focus on confirm |

`confirmLabel` names the action as **verb + object** – "Benutzer löschen", "Einweisung entziehen", never just
"Löschen" or "OK": users often read only the button, and similar actions (delete vs. revoke a certification) must
stay apart. It is the caller's translation key, next to title and message: `users.dialogs.deleteUser.confirm`.

`destructive` follows the button on the page: an action whose page button has `danger-button` is destructive in the
dialog too. Inside the modal a conditional focus is bound as an attribute:
`[attr.cdkFocusInitial]="destructive ? '' : null"`.

**An action that is not possible** – the page learns it only at the click (a one-off check, skill `portal-feature`)
or a list offers it in every state – is explained in a dialog, not with a snackbar: title "… kann nicht gelöscht
werden", the reason, "Schließen" and as confirm the next step ("Zur offenen Sitzung"); on `true` the caller leads
there (`user-list.component.ts`, `explainUserHasOpenSession` with the blocked state of `delete-user-dialog`). Without
a dialog of its own: `ConfirmActionDialogService` with `destructive: false` and
`cancelLabel: 'shared.actions.close'`. A snackbar disappears and offers nothing.

A confirmation looks different from a form dialog on purpose: centered, without header line and close button – a question, not a form.

## Container (only if the dialog loads data)

```ts
@Component({
  selector: 'schbar-close-session-dialog-container',
  templateUrl: './close-session-dialog-container.component.html',
  imports: [CloseSessionDialogModalComponent],
})
export class CloseSessionDialogContainerComponent {
  private readonly dialogRef = inject(MatDialogRef<CloseSessionDialogContainerComponent, boolean>);

  readonly customerId = input.required<string>();

  private readonly sessionResource = inject(WorkshopSessionsApiService).openWorkshopSessionResource(this.customerId);

  protected readonly isLoading = computed(() => this.sessionResource.isLoading());
  protected readonly hasLoadError = computed(() => !!this.sessionResource.error());
  protected readonly viewModel = computed(() => {
    const session = this.sessionResource.hasValue() ? this.sessionResource.value() : null;
    return session ? toCloseSessionDialogViewModel(session) : null;
  });

  // --------------------------------------------------------------------------
  // actions

  protected closeConfirmed(): void {
    this.dialogRef.close(true);
  }

  protected closeCancelled(): void {
    this.dialogRef.close(false);
  }
}

// ----------------------------------------------------------------------------
// mappers

function toCloseSessionDialogViewModel(session: WorkshopSessionApiModel): CloseSessionDialogViewModel { … }

// ----------------------------------------------------------------------------
// helper

function hasRunningUsage(session: WorkshopSessionApiModel): boolean { … }
```

```html
<schbar-close-session-dialog-modal
  [isLoading]="isLoading()"
  [hasLoadError]="hasLoadError()"
  [viewModel]="viewModel()"
  (confirmed)="closeConfirmed()"
  (cancelled)="closeCancelled()" />
```

Rules:

- Name `<Name>DialogContainerComponent`, selector `schbar-<name>-dialog-container`. Template = the modal, nothing
  else; no `styleUrl`.
- Gets **only ids**, as `input.required()` – never whole entities (they could be outdated, which is why the dialog
  loads in the first place). Exception: the container of a dialog of one feature ("Dialog of one feature").
- Loads with the `httpResource` of the API service (see skill `portal-api`) and passes the input signal itself
  as the getter: `openWorkshopSessionResource(this.customerId)`. The container holds the resource directly, **no store** –
  it is a single resource that lives exactly as long as the dialog. It loads on every open, so the data is current.
- The resource holds the **API model**; the container maps it straight to the view model with a pure, unexported
  function after the class (`to<Name>ViewModel`, see AGENTS.md "Code"). There is no feature model in
  between – the dialog belongs to no feature. Logic the view model needs (`hasRunningUsage`) is computed there too,
  even if a feature has the same function on its own model.
- `hasValue() ? value() : null` – a load error must not throw in the template.
- The container closes with `true` / `false` (or the result type) – never with a command.

## Service

Without loading – opens the modal directly and connects inputs and outputs:

```ts
@Service()
export class ConfirmDeleteDialogService {
  private readonly dialog = inject(MatDialog);

  open(viewModel: ConfirmDeleteDialogViewModel): Observable<boolean> {
    const dialogRef: MatDialogRef<ConfirmDeleteDialogModalComponent, boolean> = this.dialog.open<
      ConfirmDeleteDialogModalComponent,
      void,
      boolean
    >(ConfirmDeleteDialogModalComponent, {
      bindings: [
        inputBinding('viewModel', () => viewModel),
        outputBinding('confirmed', () => dialogRef.close(true)),
        outputBinding('cancelled', () => dialogRef.close(false)),
      ],
      minWidth: DIALOG_WIDTH.medium,
      disableClose: true,
    });

    return dialogRef.afterClosed().pipe(map((confirmed) => confirmed === true));
  }
}
```

With loading – opens the container and passes the ids:

```ts
@Service()
export class CloseSessionDialogService {
  private readonly dialog = inject(MatDialog);

  open(customerId: string): Observable<boolean> {
    return this.dialog
      .open<CloseSessionDialogContainerComponent, void, boolean>(CloseSessionDialogContainerComponent, {
        bindings: [inputBinding('customerId', () => customerId)],
        minWidth: DIALOG_WIDTH.medium,
        disableClose: true,
      })
      .afterClosed()
      .pipe(map((confirmed) => confirmed === true));
  }
}
```

Rules:

- Name `<Name>DialogService`, `@Service()`, `inject(MatDialog)`. **One method, always called `open`.**
- Inputs and outputs are connected with `bindings` (`inputBinding`, `outputBinding` from `@angular/core`) –
  **no `data` / `MAT_DIALOG_DATA`**.
- Options: `minWidth: DIALOG_WIDTH.small | medium | large` from `dialog-constants.ts` and `disableClose: true` –
  the dialog is closed by its buttons only.
- `open<Component, void, Result>` is typed, so `afterClosed()` is `Observable<Result | undefined>`. A yes/no dialog
  maps `undefined` to `false` (`map((confirmed) => confirmed === true))`).
- The service only opens. It neither loads data nor builds or executes a command.

## Caller

```ts
// user-detail-dialogs.service.ts – the header, its menu and the banner of the user page open it
private readonly closeSessionDialog = inject(CloseSessionDialogService);
private readonly store = inject(UserDetailStore);

closeWorkshopSession(): void {
  const user = this.store.user();
  if (!user) return;

  this.closeSessionDialog.open(user.id, `${user.firstName} ${user.lastName}`).subscribe((confirmed) => {
    if (confirmed) {
      const command: CloseWorkshopSessionCommand = { userId: user.id };
      this.store.closeWorkshopSession(command);
    } else {
      // the dialog loaded the session itself and may have shown a newer state than the page
      this.store.reloadOpenSession();
    }
  });
}
```

- The caller passes what it has (ids, texts), subscribes and – on `true` – **builds the command** from its own inputs
  (skill `portal-feature`, "Commands": the component that knows the ids builds the command) and hands it to its store's
  `mutation()`, which reloads on success.
- If the dialog loaded data itself, the caller reloads its own data **also on cancel** – the dialog may have shown a
  newer state than the page.
- A button that opens a dialog for an action that is not possible right now is disabled on the page already
  (with a hint), the dialog checks again with current data.

## Testing

General patterns (trigger/settle, harnesses, overlays, timers, locale): skill `portal-testing`.

Modal – a presentational component, set inputs, subscribe to outputs:

- `fixture.componentRef.setInput('viewModel', …)`, then `await fixture.whenStable()`.
- One test per state (loading, error, no data, action not possible, data) incl. the disabled state of confirm; one
  test per output (`fixture.componentInstance.confirmed.subscribe(spy)`, click, expect).

Container – real `httpResource` with `HttpTestingController`, `MatDialogRef` as `{ close: vi.fn() }`:

- `fixture.componentRef.setInput('customerId', 'user-1')`, then **`fixture.detectChanges()`, not `whenStable()`** –
  `whenStable()` (and every harness) waits for the pending request and hangs. After
  `httpMock.expectOne(url).flush(…)` `await fixture.whenStable()` works again.
- Check what reaches the modal: `fixture.debugElement.query(By.directive(…Modal)).componentInstance.viewModel()`.
- Test data is the **API model** (complete, it is validated – use the fixtures of the resource, e.g.
  `workshopSessionFixture()` from `shared/api/workshop-sessions/workshop-session.api-fixtures.ts`).
- Close: emit the modal's outputs and expect `dialogRef.close` with `true` / `false`
  (`toHaveBeenCalledExactlyOnceWith(true)`).

Service – with the **real** `MatDialog`, so the bindings are tested too:

- Providers: `provideZonelessChangeDetection(), provideTranslateService()` (+ `provideHttpClient()`,
  `provideHttpClientTesting()` for a container); `afterEach(() => TestBed.inject(MatDialog).closeAll())`.
- `service.open(…)`, `TestBed.tick()`, then check `TestBed.inject(MatDialog).openDialogs[0].componentInstance`, the
  request with the passed id (container) or click the buttons in `document.querySelector('schbar-…-modal')`.
- `afterClosed()` emits only after the close animation – `const result = firstValueFrom(service.open(…))`, close,
  `expect(await result)…`.

Caller – mock the service: `{ provide: CloseSessionDialogService, useValue: { open: vi.fn() } }`,
`open.mockReturnValue(of(true))` resp. `of(false)`; expect the command the caller built on its store.

## Form dialogs

A dialog whose content is a form (`new-tool-form`, `update-user-form`, …) lives in the feature
(`<feature>/components/<name>-form/`) and is opened directly by the one page that needs it. The form itself – model,
validation, fields, buttons, `submit` – follows skill `portal-form`; the dialog around it closes itself:

- data via `MAT_DIALOG_DATA`, `inject(MatDialogRef<…, Result>)`, `this.dialogRef.close(command)` in `save<Subject>()` (`saveTool()`);
- cancel: `<button matButton="outlined" type="button" [mat-dialog-close]="undefined">` (not `mat-dialog-close`
  without a value – that closes with `''`); no `cdkFocusInitial`, the first field gets the focus (in a text field
  Enter saves; in a `mat-select` Enter opens the options);
- the page opens it typed – `this.dialog.open<NewUserFormComponent, void, CreateUserCommand>(…)`, with data
  `this.dialog.open<NewToolFormComponent, NewToolDialogData, CreateToolCommand>(…, { data: … })` – with
  `...FORM_DIALOG_CONFIG` (`disableClose`, at the top of the window, focus on the first field – otherwise the close
  button in the header would get it) and `minWidth: DIALOG_WIDTH.…`;
- layout like the prototype – reference: `rfid-readers/components/update-rfid-reader-form/`:

  ```html
  <schbar-form-dialog-header
    [title]="'rfidReaders.dialogs.updateRfidReader.title' | translate"
    [subtitle]="rfidReader.name + ' · ' + (rfidReader.type | rfidReaderTypeKey | translate)" />

  <form [formRoot]="rfidReaderForm" (submit)="saveRfidReader()">
    <mat-dialog-content>
      <div>
        <label class="field-label" for="name">{{ 'rfidReaders.shared.rfidReaderProperties.name' | translate }}</label>
        <mat-form-field class="full-width" subscriptSizing="dynamic">
          <input id="name" matInput [formField]="rfidReaderForm.name" />
          <mat-hint>…</mat-hint>
          <mat-error><schbar-field-error [field]="rfidReaderForm.name" label="…" /></mat-error>
        </mat-form-field>
      </div>
      …
    </mat-dialog-content>
    <mat-dialog-actions>
      <button matButton="outlined" type="button" [mat-dialog-close]="undefined">
        {{ 'shared.actions.cancel' | translate }}
      </button>
      <button matButton="filled" type="submit">{{ 'shared.actions.saveChanges' | translate }}</button>
    </mat-dialog-actions>
  </form>
  ```

  with `host: { class: 'form-dialog' }` on the component (lines below the header and above the buttons, padding,
  44px fields with the label above instead of a floating `mat-label`) and `form { display: contents; }` in its
  styles. The header's close button closes with `undefined` like cancel.

Once a form dialog is needed in a second place, it moves to `shared/dialogs/` and gets a service.

## Checklist

- [ ] Kind decided: shared dialog (modal + service, + container if it loads data), dialog of one feature (the same
      parts in `<feature>/components/`), confirmation (existing `confirm-delete-dialog` / `confirm-action-dialog`)
      or form dialog
- [ ] Folder `shared/dialogs/<name>-dialog/` (or `<feature>/components/<name>-dialog/`), names
      `<name>-dialog-modal|container`, `<Name>DialogService.open`
- [ ] Modal: inputs (`viewModel`, loading state) and outputs only (`confirmed` / `cancelled`), no command
- [ ] Container: ids as `input.required()` (a dialog of one feature: plus the caller's view model, see its
      exception), API service resource directly, pure `to<Name>ViewModel` from the API model, closes `dialogRef`
      with `true` / `false`
- [ ] Service: `bindings` instead of `data`, `DIALOG_WIDTH`, `disableClose: true`, typed `open<…>`
- [ ] Caller builds the command on `true` and executes it via its store, reloads also on cancel if the dialog
      loaded data
- [ ] Buttons: cancel first, `type="button"`, `danger-button` / `cdkFocusInitial` for destructive actions
- [ ] Specs for modal, container and service (real `MatDialog`), caller spec with mocked service
- [ ] Shared dialog: imports only from `shared/` (`shared/api` in the container), nothing from a feature; own texts
      under `shared.dialogs.<name>.*` (de + en). Dialog of one feature: its feature's texts and pipes, no store, no
      command
- [ ] Comments only where the code can't say it
- [ ] `npx ng build`, `npx ng lint`, `npx ng test --watch=false`, `npx prettier --check "src/**/*.{ts,html,scss}"`
