---
name: portal-design
description: The design system of schaffbar-portal (Angular 22, Angular Material M3) and how pages are laid out – color tokens, the shared building blocks (page header, status badge, row menu, filter chips, empty state, danger zone, …), global layout classes, how a list page, a detail page and the overview are built, status vs. text vs. dash, buttons, phone layout, and the workflow for building a page from the prototype. Use when building or changing the look of a page, card, list, table, badge or button, choosing a building block, styling a component, converting a page to the prototype, or reviewing the UI.
---

# Design system and page layout in schaffbar-portal

The design comes from the prototype in [`docs/prototype/`](../../../docs/prototype/) (one artboard `<Page>.dc.html`
per page and dialog, how to read one in its `README.md`; clickable in the artifact
<https://claude.ai/artifact/MUj2FTVMMR2MEUWdbJ5vEM>, kept equal by the skill `prototype-sync`), derived from
the website schaffbar-bb.de: dark navy, the neon green of the logo, blue / amber / orange accents. This skill is the
design and its Angular side: principles, which token, which building block, which layout. A decision about a page is
recorded in the `README.md` of its feature (`src/app/<feature>/README.md`) and carried into the artboard; where the two
disagree, the README wins – read it before "fixing" a page towards the prototype.

Reference pages:

- list: [user-list/](../../../schaffbar-portal/src/app/users/pages/user-list/),
  [rfid-reader-list/](../../../schaffbar-portal/src/app/rfid-readers/pages/rfid-reader-list/)
- detail with tabs and two columns: [user-detail/](../../../schaffbar-portal/src/app/users/pages/user-detail/),
  [tool-detail/](../../../schaffbar-portal/src/app/tools/pages/tool-detail/)
- detail without tabs, one column:
  [rfid-reader-detail/](../../../schaffbar-portal/src/app/rfid-readers/pages/rfid-reader-detail/)
- overview: [dashboard/](../../../schaffbar-portal/src/app/dashboard/pages/dashboard/)

## The prototype

- The canvas has **one row per feature**: the overview or list first, then its dialogs, then the detail page and its
  dialogs; a note at the end of the row lists the main changes.
- The files in `docs/prototype/` are the source; read them as text (placeholders `{{…}}`, states as `sc-if`, see its
  `README.md`). Only the artifact renders them.
- **Play** (blue icon on an artboard, in the artifact) makes it clickable: navigation, tabs, filters, search, ⋯ menus
  and dialogs.
- **Tweaks** on an artboard: `dark` (dark mode), `tab` (the tab a detail page shows on the canvas), states of a page
  (`offline`, `toolAssigned`, `newReader`, `sessionState`, `rfidTag`, `list` / `load` for the empty, loading and error
  states), dialog variants (`action`, `blocked`, `inUse`, `state`, `variant`, `overMidnight`).
- Names, numbers and ids are example data; `[BETRAG]` or `[Beschreibung …]` mark missing content. The artboards were
  never tested against real data – the data the backend delivers decides (below, step 3).

## UX principles

1. **Exceptions first** – problems (reader without type, not checked out) are shown actively, not hidden in a table.
2. **Live instead of a refresh button** where a page stays open.
3. **Status = icon + text**, never a colored dot alone (red/green color blindness).
4. **The whole row is clickable** to the detail page; actions in the ⋯ menu.
5. **Never a red delete button in every row** – dangerous actions are bundled (⋯ menu, danger zone).
6. **A dialog's title is a question, its button names the action** ("Einweisung entziehen", not "OK").
7. **Explain the consequences first** ("Danach kann Anna Becker nicht mehr einchecken").
8. **Explain a blocked action** instead of disabling it silently, and offer the next step ("Zur offenen Sitzung").
9. **Focus on "Abbrechen"** for dangerous actions; for far-reaching ones also a checkbox or typing the name.
10. **Validation live** at the field plus a summary on submit ("Bitte 2 Felder prüfen"); optional fields say
    "(optional)" instead of a star on the required ones.
11. **Count unsaved changes**; "Speichern" is enabled only after a change.
12. **Confirm a saved change** in a short snackbar ("Bandsäge gespeichert", 4 s, no button) – staff at the counter
    otherwise do not know whether the dialog that closed at once has saved; errors come from the error interceptor
    (skill `portal-feature`, "Store") – except in a dialog that stays open and explains every outcome itself (skill
    `portal-api`, "Errors from the backend").
13. **Accessibility:** real `<button>` / `<a>` / `<label>`, dialogs with their role, `aria-expanded` on menus, a visible
    focus ring, touch targets of at least 44 × 44 px (tablet at the counter).

## Building a page from the prototype

1. **Read the artboard first** – the page's `docs/prototype/<Page>.dc.html` and the artboards of its dialogs, not
   only the row's note.
   Take sizes, colors, texts and order from it; never copy its inline-style HTML.
2. Map every part to a building block or global class below. A part without one: a dumb component in the feature
   (skill `portal-component`), styled with tokens.
3. **Check the data.** What the backend does not deliver yet is left out, not faked. Collect the gaps and ask before
   building when the prototype contradicts the backend (e.g. "close the session" while the backend forbids it).
4. Record every decision with its date in the feature's `README.md` (`src/app/<feature>/README.md`, under its
   page) and change the artboard in `docs/prototype/` to match (skill `prototype-sync`), backend gaps as an issue
   (skill `github-issue`), rules the portal checks for the backend in the aggregate's `README.md` ("Enforced only
   in the portal: <function>").
5. Look at it in the browser on the desktop (skill `portal-verify-ui`; the phone is deferred, "Phone" below).

## Tokens

Defined on `:root` in [`src/styles.scss`](../../../schaffbar-portal/src/styles.scss) with `light-dark()` – dark mode
needs only `color-scheme: dark`. **Component styles use tokens only, never hex values.**

| Token | Use |
| --- | --- |
| `--bg`, `--surface`, `--surface-2` | page background, cards, subtle fills (avatars, counts, hover) |
| `--border` | every line and card border |
| `--text`, `--text-2`, `--text-3` | main text, secondary text (values, details), tertiary (labels, meta, times) |
| `--accent` | neon green **only as a surface** (main button, active bar, pulse dot) – as text it has 2:1 |
| `--accent-text` | green text and links |
| `--info`, `--warn`, `--danger` (+ `-soft`) | status colors: text/icon on the `-soft` background |
| `--on-accent`, `--on-danger` | text on a filled accent / danger button |
| `--nav`, `--nav-2`, `--nav-text*` | the navy of the sidebar – also icon tiles, avatars, the session button |
| `--focus` | focus outline (`outline: 2px solid var(--focus)`) |
| `--font-mono` | via the class `mono` |

A softer shade of a token: `color-mix(in srgb, var(--accent) 18%, transparent)`, not an `rgb()` value.

Contrast (WCAG AA, at least 4.5:1) – the reason behind the token rules:

| Combination | Contrast | Rule |
| --- | --- | --- |
| neon green on white | 2.0:1 | never as text – only as a surface |
| navy on neon green | 9.4:1 | the main button |
| dark green (`--accent-text`) on white | 6.4:1 | green as text |
| neon green on navy | 8.4:1 | green as text in dark mode |
| `--info` on its `-soft` background | 5.3:1 | badge "In Benutzung" |
| `--text-3` on white | 5.4:1 | the lightest gray (labels, meta) |

Type: **Inter**, **JetBrains Mono** for ids, MAC, IP and socket names (class `mono`).

| Style | Size / weight | Use |
| --- | --- | --- |
| page title | 28 / 700 | `h1` |
| dialog title | 20 / 700 | dialogs |
| card heading | 16–17 / 700 | `h2` in a card |
| body | 14 / 400 | text, table cells |
| label | 13 / 500–600 | form labels, meta |
| table head | 12 / 600, upper case | `th` |
| key figure | 34 / 700, `tabular-nums` | stat tiles, durations |

Sizes: spacing on a 4 px grid (4, 8, 12, 16, 20, 24, 32). Radii: 8 icon button, 10 button / input / small tile, 12–14
card, 16 dialog, `999px` badge and chip. Layout: a navy sidebar with the groups *Betrieb* and *Hardware*, a light
content area.

## Material

- The look of Material components comes from `mat.*-overrides(...)` – globally in `styles.scss`, locally in a
  component's scss for one special button (`.remove-button` in `tool-instructors`: a quiet text button), globally
  as a class when several components need the same look (`danger-button`, `nav-button`). Never
  `.mat-mdc-*` selectors or `!important`.
- Buttons: `matButton="filled"` main action, `matButton="outlined"` secondary, `matButton` (text) for a light action
  in a card header ("Bearbeiten" in a card), `matIconButton` with a translated `aria-label` – the attribute syntax,
  not `mat-flat-button` / `mat-stroked-button` / `mat-icon-button`. No `color="…"`: it has no effect in the M3 theme.
- Destructive: global class `danger-button` (any button variant) and `danger-menu-item` (menu entry) – both always
  ask first (skill `portal-dialog`).

## Building blocks (`src/app/shared/components/`)

Their texts are passed **translated**.

| Block | Use |
| --- | --- |
| `schbar-page-header` | every page: `title` (`monoTitle` for an IP or MAC address; left out for a detail page with an unknown id – only the breadcrumbs remain), `subtitle`, `breadcrumbs` (detail pages), `icon` (navy tile) or `avatar` (initials of a person); actions projected; badges and meta with `pageHeaderMeta` |
| `schbar-status-badge` | a status as icon + text (`tone`: `success`, `info`, `warn`, `danger`, `neutral`); without icon only `neutral` for a plain property; not inside a `mat-option` – `mat-select` takes the icon name into the text |
| `schbar-certification-status-badge`, `schbar-certification-requirement-badge` | an enum mapped once to tone, icon and text – give a new enum its own badge like these |
| `schbar-row-menu` | the ⋯ menu of a row or a header; destructive entries last after `<mat-divider />` |
| `schbar-filter-chips` | the filters of a list with counts (`[(selected)]`); counts ignore the search |
| `schbar-toggle-chip` | one on/off filter (`[(pressed)]`) next to the chips |
| `schbar-segmented-control` | one choice out of a few (area, cards / list) with optional counts; inside a card for a local filter (tool status of the overview) |
| `schbar-empty-state` | instead of an empty list or table (`icon`, `title`, `message`); also for "no results" of a search |
| `schbar-danger-zone` | last card of a detail page (see below) |
| `schbar-dialog-icon` | the round 48 px tile above the title of a delete dialog (`tone`: `danger` deleting, `warn` blocked by a rule, `info` blocked by something running; `icon`) |
| `schbar-field-error` | the error text of a form field (skill `portal-form`) |

Pipes (`src/app/shared/pipes/`): `orDash` (missing value), `timeWithDay` (time of a session: `17:50` today,
`10.11.26, 17:50` otherwise), `rfidTagId` (`04A3 1F9C`, with class `mono`), `ageGroupKey`, `toolAreaKey`,
`certificationRequirementKey` (enum → translation key).

Times of a session always use `timeWithDay`, not `date: 'shortTime'` – except the table of the close-session dialog
(start with date, end with date only when the times lie on several days; `src/app/users/README.md`).

## Global classes (`src/styles.scss`)

| Class | Use |
| --- | --- |
| `card` + `card-header` | a section of a detail page; `h2` left, actions right; a dumb component that is one card: `host: { class: 'card' }` |
| `table-card` + `table-scroll` | frame of a list table (and paginator); the table scrolls inside on narrow screens; also a card whose rows run to the edge (certifications, people in the workshop) – then the host needs `display: block` |
| `clickable-row` | table row that opens the detail page; its ⋯ menu offers "Details" too (a row can't be reached by keyboard) |
| `detail-list` | `<dl>` with the read-only values of a card |
| `search-field` | the search `mat-form-field` next to the filter chips |
| `chip`, `chip-count` | look of the filter chips (used by the blocks) |
| `radio-card`, `radio-card-text`, `radio-card-label`, `radio-card-description` | a choice with an explanation instead of a `mat-select` |
| `mono`, `mono-field` | IDs, MAC / IP addresses, tag IDs |
| `nav-button` | a filled button in the navy of the sidebar (`--nav`): a main action that is not saving – "Sitzung beenden & abrechnen" of the session banner, the next step of a blocked delete dialog ("Zur offenen Sitzung", "Zum Werkzeug") |
| `button-spinner` | the small spinner inside a button that waits (`<mat-spinner class="button-spinner" diameter="16" />`, the button disabled), in the color of the button text – one class instead of a copy per component (decided 2026-12-26) |
| `form-dialog`, `compact-form`, `field-label`, `form-actions`, `full-width`, `readonly-field` | forms (skill `portal-form`) |

## Status, text or dash

| Situation | Show |
| --- | --- |
| a state the user should notice (active, paused, in use, waiting) | `schbar-status-badge` with icon – never color alone |
| a plain property (type of a reader, age group) | neutral badge without icon, or plain text in the meta line |
| a value that does not exist (yet) – end time of a running usage, no phone | `orDash` (`–`) |
| a missing value someone has to act on – reader without type, not checked out since yesterday | translated text with warning icon in `--warn` / `--danger`, and a hint where it can be fixed |
| something normal that is just absent – a user without tag at home | dash or nothing, not a warning |
| a running thing | "läuft" in `--info`, badge `tone="info"` icon `play_circle` |

## Loading and errors

As drawn in the prototype (artboard `Styleguide`, "Laden & Fehler"; Tweaks `list` / `load` on the pages). Decided
13.12.2026; the pages still show the progress bar and the red error line until issue #3 is done.

| State | Shows |
| --- | --- |
| first load of a page (list, overview, detail) | skeleton: grey `.skel` blocks in the shape of the page, shimmering (none with reduced motion); the header keeps its title, counts and hints that depend on data wait for the data |
| reload of a page that already shows data | the thin progress bar under the header – the page stays and does not jump |
| loading inside a dialog, a button that saves | spinner (`mat-spinner`; in a button small with the class `button-spinner`, the button disabled, its text kept) |
| load error | instead of the content, under the header: a card like `schbar-empty-state` with a danger icon, "Daten konnten nicht geladen werden", the cause in one sentence and "Erneut laden" – never an empty list with "0" counts |
| detail page with an unknown id | a neutral card "… nicht gefunden" with the way back to the list |

On a detail page that is loading or failed there is no name for the header: only the breadcrumb back to the list.

## List page

Header with count in the subtitle and the main action ("Benutzer hinzufügen") → `schbar-filter-chips` with the
search next to it → `table-card` with `table-scroll` and `mat-table` (or cards, `schbar-segmented-control` to switch)
→ `schbar-empty-state` instead of an empty table, a second one for "no results". Rows are `clickable-row`, the last
column a `schbar-row-menu` ("Details" first, destructive entries last). Sorted by what the user looks for (name),
never by a value the list does not show.

## Detail page

```
schbar-page-header   breadcrumbs · icon/avatar · title · meta badges (pageHeaderMeta) · Bearbeiten · reload · ⋯
[banner]             one flat line for a state that needs action now (open session) – optional
mat-tab-group        mat-stretch-tabs="false" mat-align-tabs="start", count in the label (.tab-count)
  first tab          .columns: main column (flex 2) + side column (flex 1), wrapping to one column
                     schbar-danger-zone – last, over the full width below both columns
```

- **Meta in the header:** one element per `@if` – content projection with `pageHeaderMeta` does not reach into a
  nested `@switch` (the badge lands among the actions). Compute the case in the class or use `@if / @else if`.
- **Danger zone:** every detail page that can delete its entity has one, the ⋯ menu of the header offers the same.
  When a rule forbids deleting (open session, tool in use, reader assigned to a tool) the card explains why – with a
  link to where it can be resolved – instead of the button, and the menu hides the entry. A **list** has no danger zone: its ⋯ menu
  offers the delete entry in every state, and the delete dialog explains why it is not possible and offers the next
  step (user, tool and reader list) – so the user learns the reason where the entry is.
- **Editing:** values are read-only in a card (`detail-list` or a list with icons); "Bearbeiten" opens a form dialog.
- **Dialogs opened from several places** (header, menu, banner, tabs): a page service (skill `portal-dialog`).
- **Live data:** a page that stays open (overview, a waiting RFID tag) reloads with `rxMethod` + `interval`, and its
  `isLoading` only counts the first load, so the progress bar does not flicker (skill `portal-feature`).

## Overview

Header with date and "aktualisiert um" → "Braucht Aufmerksamkeit" (warn-soft block, only when there is something,
one line per kind with a link to where it is fixed) → key figures (`stat-tile` of the dashboard, grid
`minmax(150px, 1fr)`) → two cards side by side, half and half (`flex: 1 1 400px`). Rows that open something are `<a>`
with `routerLink`, not click handlers.

## Rows inside a card

`<ul>` without bullets, each `<li>` with `border-top: 1px solid var(--border)`, min height ~58–60px, padding
`10px 20px`; text block `flex: 1 1 auto; min-width: 0` (name in `font-weight: 600`, detail in `--text-3` 13px);
badges below the name, not between name and time, so they never squeeze it; time / numbers right with
`font-variant-numeric: tabular-nums`. A whole row as link: `<a>` with `display: flex`, hover `--surface-2`,
`:focus-visible` outline inside.

## Phone (< 600px)

**Deferred** (14.12.2026, issue #9): the portal is built and checked for the desktop at the counter only, until the
questions of #9 are answered. A defect on the phone is no finding of a task – it goes into #9. The rules below stay
for what already follows them; nothing new is built for the phone.
- Why: who uses the portal on a phone, and for what, is not decided yet.

- Columns (`flex-wrap` with a `flex-basis`) fall to one column by themselves; key figures stay two side by side.
- Nothing scrolls sideways except a `table-scroll`. Long values wrap (`overflow-wrap: anywhere`), a time column may
  wrap, badges do not get cut.
- Cards use `padding: 16px` (global `card` does it).

## Checklist

- [ ] Artboard read; every deviation and backend gap asked, decided and recorded with date
- [ ] Only tokens, no hex values; neon green only as surface
- [ ] Building blocks and global classes instead of own copies
- [ ] Status = icon + text; missing value = dash or a highlighted hint, as above
- [ ] Every `matIconButton` has a translated `aria-label`; destructive actions ask first
- [ ] Danger zone last on the first tab, over the full width
- [ ] Desktop looked at in the browser (skill `portal-verify-ui`)
