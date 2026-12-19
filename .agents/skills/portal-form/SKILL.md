---
name: portal-form
description: How a form of schaffbar-portal (Angular 22 signal forms, Angular Material) is built – form or plain signal, the local form model (`signal` in a form dialog, `linkedSignal` from the input in a card), validation in the schema and in the feature's `<entity>.validators.ts`, errors at the field with `schbar-field-error`, the summary "Bitte N Felder prüfen", optional fields, the counter of unsaved changes, buttons and their texts, `submit()` and the command, the date field with the German datepicker, and the layout of the fields. Use when adding or changing a form, a field, a validator or an error text, when a form does not save or shows no error, or when reviewing a form. Opening and closing a form dialog is skill `portal-dialog`; testing a form is skill `portal-testing`.
---

# Forms in schaffbar-portal

Forms use Angular's signal forms (`@angular/forms/signals`: `form`, `FormRoot`, `FormField`, `submit`, the
validators) with Material fields. A form lives in one of two places:

| Where | Example | Model from | Saves with |
| --- | --- | --- | --- |
| **form dialog** (`<feature>/components/<name>-form/`) | `new-user-form`, `update-tool-form` | dialog data | `dialogRef.close(command)` |
| **card** of a detail page (a dumb component) | `tool-wlan-relais`, `tool-rfid-reader-assignment` | its input | `output()` with the command |

How a form dialog is opened, closed and laid out around the form: skill `portal-dialog`, "Form dialogs". Where the
component may get its data from: skill `portal-component`. Specs with Material harnesses: skill `portal-testing`,
"Forms and harnesses".

Reference implementations:

- form dialog that creates, with summary, optional fields, date and a duplicate hint:
  [new-user-form/](../../../schaffbar-portal/src/app/users/components/new-user-form/)
- form dialog that edits, with the counter of unsaved changes:
  [update-user-form/](../../../schaffbar-portal/src/app/users/components/update-user-form/)
- form dialog with a validator of the feature that needs other data:
  [update-tool-form/](../../../schaffbar-portal/src/app/tools/components/update-tool-form/)
- form in a card (`linkedSignal`, `hidden`, cancel and save only after a change):
  [tool-wlan-relais/](../../../schaffbar-portal/src/app/tools/components/tool-wlan-relais/)
- validators of a feature: [tool.validators.ts](../../../schaffbar-portal/src/app/tools/tool.validators.ts),
  [user.validators.ts](../../../schaffbar-portal/src/app/users/user.validators.ts)
- error text of a field: [field-error/](../../../schaffbar-portal/src/app/shared/components/field-error/)

## Form or not

- A form **saves data**: it has a form model, a `form(…)` and a save button.
- A field that only **filters** (search, autocomplete text) is no form – a plain `signal('')` in the component.

## Form model

```ts
interface WlanRelaisFormModel {
  // '' = no WLAN relais yet; removing a relais is its own action
  wlanRelaisType: WlanRelaisType | '';
  ipAddress: string;
}
```

- `<Name>FormModel` – an interface in the component's file, **not exported**. It describes what is edited; the
  ViewModel describes what comes in (skill `portal-component`).
- The values as the fields hold them: text `string` (`''` = empty, never `null`), a date `Date | null`, a select
  without a value `<Enum> | ''` – with a comment what `''` or `null` means.
- Filled by a pure mapper after the class, `to<Name>FormModel` (section `// mappers`):
  - form dialog: `model = signal<NewUserFormModel>({ … })` with start values, or
    `signal(toUpdateToolFormModel(this.data.tool))` to edit;
  - card: `model = linkedSignal(() => toWlanRelaisFormModel(this.toolWlanRelais()))` – it follows the input, so the
    form shows the saved values again after the store reloaded.
- The form: `protected readonly <subject>Form = form(this.model, (schema) => { … })` – `userForm`, `toolForm`,
  `wlanRelaisForm`.

## Validation

All rules of a form are in its schema function:

```ts
protected readonly toolForm = form(this.model, (schema) => {
  required(schema.name);
  validateUniqueToolName(schema.name, this.data.existingTools, () => this.data.tool.id);
  validateToolDescription(schema.description);
});
```

- The built-in validators: `required`, `email`, `minLength`, `maxLength`, `min`, `max`, `pattern` (with
  `{ message: '<translation key>' }`); `validate(path, …)` for an own rule.
- A field that only applies sometimes is `hidden(path, { when: … })` – a hidden field does not count for the validity
  of the form; the template leaves it out with `@if (!xForm.field().hidden())`. A field that cannot be used now is
  `disabled(path, () => …)`.
- **A rule used by more than one form, or one that follows the backend** (a column length), goes into the feature's
  `<entity>.validators.ts` as `validate<Subject>(path, …)`; its limit is an exported constant
  (`TOOL_DESCRIPTION_MAX_LENGTH`, `POSTAL_CODE_LENGTH`) that the template shows as a counter. A rule only one form
  needs stays in its schema.
- An own error returns `{ kind: '<kind>', message: '<feature>.….errors.<kind>' }`; built-in errors need no message –
  `schbar-field-error` translates them by their `kind` (`shared.errors.required`, `shared.errors.maxLength`, …).
- Data a validator needs (all tools for a unique name) comes as a `Signal` – in a form dialog through the dialog data
  (`existingTools: Signal<ExistingToolViewModel[]>`), in a card as an input; never from a store. As a signal the
  check runs again when the list changes while the form is open.
- The portal's validation helps before saving; the backend checks the rule as well (`ToolNameAlreadyUsedException`).
  A rule the portal checks **only** for the backend has its entry in the aggregate's `README.md` with "Enforced only
  in the portal: <function>" (skill `business-rule`).

## Template

```html
<form [formRoot]="userForm" (submit)="saveUser()">
  <div class="fields">
    <div>
      <label class="field-label" for="firstName">{{ 'users.shared.userProperties.firstName' | translate }}</label>
      <mat-form-field class="full-width" subscriptSizing="dynamic">
        <input id="firstName" matInput autocomplete="given-name" [formField]="userForm.firstName" />
        <mat-error>
          <schbar-field-error [field]="userForm.firstName" label="users.shared.userProperties.firstName" />
        </mat-error>
      </mat-form-field>
    </div>
    <div>
      <label class="field-label" for="phone">
        {{ 'users.shared.userProperties.phone' | translate }}
        <span class="optional">{{ 'users.dialogs.userForm.optional' | translate }}</span>
      </label>
      …
    </div>
  </div>
  …
</form>
```

- `<form [formRoot]="xyzForm" (submit)="saveXyz()">`, every field `[formField]="xyzForm.<field>"`; the component
  imports `FormRoot` and `FormField`.
- **The label above the field:** `<label class="field-label" for="…">` and the input with the same `id` – no floating
  `mat-label`. The field: `mat-form-field class="full-width" subscriptSizing="dynamic"`.
- **The error at the field:** `<mat-error><schbar-field-error [field]="…" label="<label key>" /></mat-error>` – Material
  shows it once the field is touched and invalid; `label` is the translation key of the field's label, the text reads
  "Vorname ist erforderlich".
- **Optional fields** say so in the label (`<span class="optional">`, "(optional)"); required fields get no star.
- `autocomplete`, `type` (`email`, `tel`) and `inputmode` (`numeric`) as the value needs them – the counter at the
  tablet types on a touch keyboard.
- **Layout:** fields side by side are a grid in the component's scss (`.fields` in `new-user-form`), groups a
  `<fieldset>` with `<legend>`. A form dialog gets its compact fields from `host: { class: 'form-dialog' }`, a form in a
  card from `class="compact-form"` on the `<form>`. A value that is shown but never edited (MAC address) is a
  `readonly-field`; the buttons of a form in a card sit in `form-actions`.

## Buttons

- The save button is `type="submit"`, **every other button `type="button"`** – otherwise cancel saves.
- The save button names the action:

  | Form | Save button |
  | --- | --- |
  | form dialog that creates | what is created – "Benutzer hinzufügen" (`<feature>.dialogs.<action>.confirm`) |
  | form dialog that edits | `shared.actions.saveChanges` |
  | form on a page or in a card | `shared.actions.save` |

  Cancel is always `shared.actions.cancel` – in a form dialog `[mat-dialog-close]="undefined"` (skill `portal-dialog`).
- **A form in a card** shows cancel and save only after a change: `isDirty = computed(…)` compares the model with
  `to<Name>FormModel(input)`; cancel sets the model back and calls `xyzForm().reset()` (`discardWlanRelaisChanges`).
- **A form dialog that edits several fields** counts the unsaved changes next to the buttons ("2 ungespeicherte
  Änderungen", keys `shared.dialogs.unsavedChanges.*`) and enables save only after a change – `changedFieldsCount` in
  `update-user-form` and `update-tool-form`.

## Saving

```ts
protected saveUser(): void {
  this.saveAttempted.set(true);
  submit(this.userForm, async () => {
    const { dateOfBirth, phone, addressLine2, ...rest } = this.model();
    if (!dateOfBirth) return;

    const command: CreateUserCommand = {
      ...rest,
      dateOfBirth,
      phone: phone || undefined,
      addressLine2: addressLine2 || undefined,
    };
    this.dialogRef.close(command);
  });
}
```

- `save<Subject>()` calls `submit(this.xyzForm, async () => { … })`: `submit` marks every field as touched – so all
  errors show – and runs the callback only when the form is valid.
- Inside it builds the **command** as a typed variable (skill `portal-feature`, "Commands"): the ids from the dialog
  data or the input, an empty optional text becomes `undefined` (`phone || undefined`), a `Date | null` the validator
  made required is narrowed with `if (!dateOfBirth) return;`.
- Then it closes the dialog with the command or emits it (`this.wlanRelaisUpdated.emit(command)`). The form never
  calls the backend.
- **A form with many fields** says after a failed save how many fields still need attention: a `saveAttempted`
  signal, `invalidFieldsCount` over the required fields and `<p class="summary" role="alert">` with "Bitte 2 Felder
  prüfen" (`checkOneField` / `checkFields`) at the top of the form – `new-user-form`, `update-user-form`.

## Date field

- The form model holds `Date | null` (`null` = no date chosen).
- `<input matInput [formField]="…" [matDatepicker]="picker">` with `<mat-datepicker-toggle>` and `<mat-datepicker>`;
  the date-fns adapter with the German locale is provided once for the app (`provideDateAdapter()`,
  `src/app/shared/date/`). Typing (`31.1.1990`) and picking both work – **no `readonly`** on the input.
- Limits as `[min]` / `[max]` for the picker **and** a validator for typed dates (`validateDateOfBirth`, the range from
  `dateOfBirthRange()` – a function, so it moves with the year).
- With `[min]` / `[max]` the datepicker adds its own errors `matDatepickerMin` / `matDatepickerMax` (no text) before the
  form's; `schbar-field-error` shows the validator's error first, so a range error of its own gets a message
  (`validateCertificationDate`: „… darf nicht in der Zukunft liegen“).
- Between `Date` and the ISO string of the API the feature's mapper converts with `date-fns` (skill `portal-feature`,
  "Mapper").

## Checklist

- [ ] Form only where data is saved; a search is a plain `signal('')`
- [ ] `<Name>FormModel` local, not exported; `''` for empty text, `Date | null`; `to<Name>FormModel` after the class
- [ ] Form dialog: `signal(…)`; card: `linkedSignal(…)` from the input
- [ ] Rules in the schema; shared or backend-bound ones in `<entity>.validators.ts`; validator data as a signal, not
      from a store
- [ ] Every field with `field-label` + `for`/`id`, `full-width`, `subscriptSizing="dynamic"` and `schbar-field-error`
      in `mat-error`; optional fields marked "(optional)"
- [ ] Save `type="submit"`, all other buttons `type="button"`; button texts as in the table
- [ ] `submit(…)` builds a typed command and closes / emits it; empty optional text → `undefined`
- [ ] Many fields: summary "Bitte N Felder prüfen"; editing several fields: counter of unsaved changes
- [ ] New texts (labels, errors, hints) in `de.json` and `en.json`
- [ ] Spec with Material harnesses (skill `portal-testing`)
