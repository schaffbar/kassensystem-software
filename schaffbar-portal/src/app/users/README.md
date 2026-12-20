# Users (`users/`)

The list of people (`Customer` in the backend) and the detail page of a person: data, RFID tag, certifications and
the open session.

What the user sees in this feature and was decided. A decision that changes the design is carried into the prototype
too (`docs/prototype/`, skill `prototype-sync`); where the two disagree, this file wins and the artboard is out of
date. How it is built is in the skills (`.agents/skills/portal-…`); a rule of the backend is in the `README.md` of
its aggregate.

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## User list

- **Filter "Mit Leihtag"** (2026-11-09) – shows at the end of the day who has not given back their loan tag.
- **Sorted by last name** (2026-11-09) – the order is fixed.
- **⋯ menu of the list** (2026-11-10) – "Profil öffnen" and "Benutzer löschen …"; the other actions are on the detail
  page.
- **"Löschen" with an open session** (2026-12-09, 2026-12-19) – the list asks the backend first (C-5) and opens the
  dialog "Benutzer löschen" in its blocked state: "Benutzer kann nicht gelöscht werden", "Schließen" and "Zur offenen
  Sitzung" (tab "Offene Sitzung" of the person); before: the general confirmation (2026-12-09), a snackbar before
  that. The detail page keeps hiding "Benutzer löschen …" while a session is open – its danger zone explains it.
- **Dialog "Benutzer löschen"** (2026-12-19, issue #10) – its own dialog (`components/delete-user-dialog/`), opened by
  the list and the detail page: the consequences as a list, the checkbox "Mir ist klar, dass das nicht rückgängig
  gemacht werden kann." (unticked at every open) enables "{{name}} löschen". The lines follow the data: "alle
  Einweisungen und die Rolle als Einweiser" always (C-9), the line about the RFID tag only when a tag is assigned –
  a waiting request is cancelled too (C-4), but no tag becomes free.
- **Dialog "Neuen Benutzer hinzufügen"** (2026-11-09) – the hint on a duplicate comes from the loaded list; the age
  group is computed by the backend only (C-12).

## User detail

- **Edit in one dialog** (2026-11-10) – person, contact and address in one form; only the changed parts are saved –
  up to three calls, not atomic, until the backend has one endpoint for it.
- **Banner of the open session** (2026-11-09, 2026-11-10) – "In der Werkstatt seit …" from the first entry; "Sitzung
  beenden & abrechnen" is locked while the person is checked in or a tool runs (WS-5), free after that.
- **Tab "Offene Sitzung"** (2026-11-11) – a timeline per workshop visit, below it the tools by start time.
- **Times in the dialog "Sitzung beenden & abrechnen"** (2026-11-26; the dialog is
  `shared/dialogs/close-session-dialog/`, opened from here) – every row shows the start with its date, also when it
  is today. When all times of the table (workshop and tools) lie on one day, the end is a time only
  (`10.11.26, 17:50 – 23:08`); when one lies on another day, every row shows the end with its date too
  (`10.11.26, 18:03 – 11.11.26, 23:56`). The end of a running usage ("jetzt") does not count. Not `timeWithDay`:
  there an end of today had no date, and a visit over several days looked like one of a few hours.
- **Units of the workshop and of the tools** (2026-12-16, issue #32) – the portal shows the units the backend sends:
  a unit of a workshop visit is each started hour (WU-7), of a tool usage each started 6 minutes (TU-13). The label
  stays "Einheiten" for both – in the tab "Offene Sitzung" (column "Einheiten" of stay and tool rows,
  "Werkstatt-Einheiten", "Werkzeug-Einheiten") and in "Sitzung beenden & abrechnen".

## RFID tag of a person

- **"RFID-Tag zuweisen" waits** (2026-11-09) – the page polls the waiting assignment every 3 seconds, the dialog
  switches to "Tag zugewiesen" by itself; closed, the request stays – until the backend cancels it after the timeout
  (TA-13, 2026-11-28).
- **"Zuweisung abbrechen"** (2026-11-25) – in the dialog "RFID-Tag zuweisen" (step "Tag auflegen") and on the card
  "RFID-Tag" in the state "Wartet auf Tag", both outlined, they cancel at once – nothing is lost that two clicks
  cannot request again; the dialog stays open and goes back to "Art wählen". In the step "Tag auflegen", "Zuweisung
  abbrechen" and "Schließen" stand side by side: two exits with different results (request gone / request stays) are
  both named. When the cancel fails (the tag was just assigned), the page reloads the assignment at once and shows the
  current state.
