# Users (`users/`)

The list of people (`Customer` in the backend) and the detail page of a person: data, RFID tag, certifications and
the open session.

What the user sees in this feature and was decided – above all where the portal differs from the prototype. Read
it before changing a page towards the prototype: a deviation recorded here stays. How it is built is in the skills
(`.claude/skills/portal-…`); a rule of the backend is in the `README.md` of its aggregate.

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## User list

- **Filter "Mit Leihtag"** (2026-11-09) – instead of "Unter 18" and "Ohne RFID-Tag" of the prototype: shows at the end
  of the day who has not given back their loan tag.
- **No sort selection** (2026-11-09) – sorted by last name; sorting by a value the list does not show confuses – only
  with "Zuletzt da".
- **Actions only on the detail page** (2026-11-10) – "Bearbeiten", "RFID-Tag zuweisen …" and "Sitzung beenden …" are
  not in the ⋯ menu of the list.
- **"Löschen" with an open session** (2026-12-09) – the list asks the backend first (C-5) and shows the dialog
  "Benutzer kann nicht gelöscht werden" with "Zur offenen Sitzung" (tab "Offene Sitzung" of the person) instead of
  the confirmation; before: a snackbar.
- **Dialog "Neuen Benutzer hinzufügen"** (2026-11-09) – without the heading "Person", without the age group (only the
  backend knows the limits, C-12), without "Anlegen & RFID-Tag zuweisen"; the hint on a duplicate comes from the
  loaded list.

## User detail

- **Edit in one dialog** (2026-11-10) – person, contact and address in one form; only the changed parts are saved –
  up to three calls, not atomic, until the backend has one endpoint for it.
- **Banner of the open session** (2026-11-09, 2026-11-10) – "In der Werkstatt seit …" from the first entry; "Sitzung
  beenden & abrechnen" is locked while the person is checked in or a tool runs (WS-5), free after that; without the
  running tool of the prototype.
- **Tab "Offene Sitzung"** (2026-11-11) – a timeline per workshop visit, below it the tools by start time instead of
  grouped by tool.
- **Times in the dialog "Sitzung beenden & abrechnen"** (2026-11-26; the dialog is
  `shared/dialogs/close-session-dialog/`, opened from here) – every row shows the start with its date, also when it
  is today. When all times of the table (workshop and tools) lie on one day, the end is a time only
  (`10.11.26, 17:50 – 23:08`); when one lies on another day, every row shows the end with its date too
  (`10.11.26, 18:03 – 11.11.26, 23:56`). The end of a running usage ("jetzt") does not count. Not `timeWithDay`:
  there an end of today had no date, and a visit over several days looked like one of a few hours.

## RFID tag of a person

- **"RFID-Tag zuweisen" waits** (2026-11-09) – the page polls the waiting assignment every 3 seconds, the dialog
  switches to "Tag zugewiesen" by itself; closed, the request stays – until the backend cancels it after the timeout
  (TA-13, 2026-11-28).
- **"Zuweisung abbrechen"** (2026-11-25) – in the dialog "RFID-Tag zuweisen" (step "Tag auflegen") and on the card
  "RFID-Tag" in the state "Wartet auf Tag", both outlined and without a confirmation – nothing is lost that two clicks
  cannot request again; the dialog stays open and goes back to "Art wählen". The button on the card is not in the
  prototype (there the card has no state "Wartet auf Tag"). In the step "Tag auflegen", "Zuweisung abbrechen" and
  "Schließen" stand side by side – the prototype has only "Zuweisung abbrechen" and closes with the X; two exits with
  different results (request gone / request stays) are both named. When the cancel fails (the tag was just
  assigned), the page reloads the assignment at once and shows the current state.
