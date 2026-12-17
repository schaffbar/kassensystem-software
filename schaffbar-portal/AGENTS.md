# schaffbar-portal

The staff portal of the SchaffBar workshop: people, their RFID tags, certifications and open sessions, tools with
their hardware, RFID tags and readers, and an overview of who is in the workshop. Angular 22 (zoneless, signals,
signal forms), Angular Material M3, NgRx signal store, ngx-translate, zod. Project overview, glossary (UI ↔ code) and
git rules: `../AGENTS.md`.

## Commands

```bash
npm start                                    # dev server on http://localhost:4200, backend on http://127.0.0.1:5000
npm run check                                # lint, prettier, spec types, all tests, build – before handing over
npx ng test --watch=false --include 'src/app/users/**/*.spec.ts'   # one folder (glob ends in .spec.ts)
npx prettier --write <files>                 # format and sort the imports
```

Imports are sorted by Prettier (`prettier-plugin-organize-imports`, the same order as "Organize Imports" in the IDE);
ESLint's `import/order` only checks the groups (Angular, Material, libraries, relative paths) with a blank line
between them. A Claude Code hook (`.claude/hooks/format-portal-file.js`) runs Prettier on files edited through Claude's
supported edit tools. Other clients and script edits are not covered – run `npx prettier --write` on changed files.

## Skills

The skills `portal-*` in `.agents/skills/` of the repo root have the rules of their topic with skeletons, references
and tests – load the skill before working on its topic. This file holds only what applies to every file of the portal
or to several skills.

| Skill | Task |
| --- | --- |
| `portal-feature` | where code belongs, feature folders, import boundaries, feature model, commands, mappers, stores, polling, subscriptions |
| `portal-api` | an endpoint: zod schema, `…ApiModel`, `…Request`, API service, fixtures |
| `portal-component` | a page or component: smart / dumb, ViewModel, names, tabs |
| `portal-dialog` | a dialog: shared dialog, confirmation, form dialog, page dialog service |
| `portal-form` | a form: form model, validation, field errors, buttons, saving, date field |
| `portal-design` | how it looks: tokens, Material, building blocks, list / detail page, status vs. dash, phone |
| `portal-testing` | writing or fixing specs |
| `portal-verify-ui` | looking at a change in the browser without touching the database |

## Code

- **Services:** `@Service()` (Angular 22), not `@Injectable({ providedIn: 'root' })`; dependencies via `inject()`.
  Only via a `providers` list: `@Service({ autoProvided: false })`. Signal stores keep
  `signalStore({ providedIn: 'root' }, …)`.
- **Pure functions** (no `this`, no signals, no injected services) are module-level, **not exported**, **after the
  class**; mapping functions are named `to` + the exact target type, plural for a list
  (`toToolCertificationRowViewModels`). Everything that needs `this` is a `private` method in the `// helper` section
  at the end of the class.
- **File sections:** a separator line ending at column 79 (indentation counts), then the section name:

  ```ts
  export class UserRfidTagCardComponent {
    …
    // --------------------------------------------------------------------------
    // actions
  }

  // ----------------------------------------------------------------------------
  // mappers
  ```

  Components: (no header) injected services, inputs, outputs, signals, form, `computed`, constructor → `// actions`
  → `// helper`; after the class `// mappers` → `// helper`. Mappers: `// API model → feature model` →
  `// command → request`. API models: schemas → `// requests`. Feature models: model → sections by content →
  `// commands` last. API services: `// queries` → `// commands`. A section only exists when it has content.
- **Comments only for what the code can't say** – why, a non-obvious rule, what `null` means. No class comments, no
  JSDoc that repeats a name or signature; a method that seems to need one gets a better name.

## Missing values

- Fields the backend can send as `null` are `| null` in the model, so the template has to handle them.
- A missing value is shown with the `orDash` pipe, not `?? '-'` – only for display; editable fields stay empty.
- An enum's translation key comes from a small pure pipe (`rfidReaderTypeKey`), including the `null` case – never
  built in the template.
- Dash, highlighted hint, badge or plain text: skill `portal-design` ("Status, text or dash").

## Translations

- Every text through ngx-translate, in `public/i18n/de.json` **and** `en.json` – always both, same keys.
- Keys by place: `<feature>.pages.<page>.…`, `<feature>.dialogs.<action>.{title,message,confirm}`, `<feature>.menu.…`,
  `<feature>.messages.<mutation>` for the success message of a mutation (`tools.messages.updateTool`); what several
  features use under `shared.…` (`shared.actions.save`, `shared.toolAreas.WOOD`, `shared.messages.<mutation>`). An
  unused key is removed.
- German texts address nobody directly – no "du", no "Sie": "Tag an das Lesegerät an der Theke halten", "Bitte 2
  Felder prüfen". Terms as in the glossary (`../AGENTS.md`).

## Definition of done

1. The change follows the rules above and its skills; specs for new or changed behaviour (skill `portal-testing`).
2. `npm run check` passes.
3. A UI change is looked at on the desktop without writing to the database (skill `portal-verify-ui`).
4. Decisions with their date in the feature's `README.md` (`src/app/<feature>/README.md`; `../AGENTS.md`,
   "Decisions"); a rule the portal checks for the backend in the aggregate's `README.md` ("Enforced only in the
   portal: <function>"); a backend gap found on the way named in the report – the maintainer files it as an issue.
5. Nothing committed (`../AGENTS.md`).
6. The report says what was checked and what was not.
