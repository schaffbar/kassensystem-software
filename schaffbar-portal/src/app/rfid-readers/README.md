# RFID readers (`rfid-readers/`)

The list of RFID readers and the detail page of a reader with the dialog "Lesegerät bearbeiten".

What the user sees in this feature and was decided – above all where the portal differs from the prototype. Read
it before changing a page towards the prototype: a deviation recorded here stays. How it is built is in the skills
(`.claude/skills/portal-…`); a rule of the backend is in the `README.md` of its aggregate.

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## Reader list

- **Readers without a type** (2026-11-08) – a section of their own, "Neue Geräte – Typ festlegen" (not in the
  prototype); the filter "Nicht zugeordnet" counts them too, not only switch boxes without a tool.

## Reader detail

- **Type without confirmation** (2026-11-08) – the type is saved without the dialog "Typ ändern" of the prototype.
- **Type locked by a tool** (2026-12-09) – a switch box with a tool (R-3) shows "Zum Werkzeug" (tab "Hardware" of the
  tool) instead of "Typ ändern", with the reason below the type – like the danger zone, whose button leads to the
  same tab; before: the portal asked the backend for the tools of the reader only after the new type was chosen and
  showed a snackbar.
- **Name optional** (2026-11-24) – in "Lesegerät bearbeiten" the name may stay empty, unlike the prototype ("Bitte
  einen Namen eingeben"); an empty field sends no name. New readers register without a name (R-9), and R-6 compares
  only readers with a name; a mandatory name would be a rule of its own in backend and portal.
- **Name comparison without trimming** (2026-11-24) – the error "Ein anderes Gerät heißt bereits so" compares like the
  backend (R-6): ignoring case, spaces at the edges count – "Theke " is another name than "Theke", a name of spaces
  only is compared. The prototype trims; the same as for tool names (T-15).
- **Socket name without format** (2026-12-02) – free text, optional, no hint and no warning; the prototype allows only
  `a–z`, `0–9`, `-`, says "Muss mit der Konfiguration auf dem Gerät übereinstimmen" and warns after a change. The
  socket is not part of the reader, and there is no rule for its name (R-4 removed).
