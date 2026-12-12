# RFID readers (`rfid-readers/`)

The list of RFID readers and the detail page of a reader with the dialog "Lesegerät bearbeiten".

What the user sees in this feature and was decided. A decision that changes the design is carried into the prototype
too (`docs/prototype/`, skill `prototype-sync`); where the two disagree, this file wins and the artboard is out of
date. How it is built is in the skills (`.agents/skills/portal-…`); a rule of the backend is in the `README.md` of
its aggregate.

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## Reader list

- **Readers without a type** (2026-11-08) – a section of their own, "Neue Geräte – Typ festlegen"; the filter "Nicht
  zugeordnet" counts them as well as switch boxes without a tool.

## Reader detail

- **Type locked by a tool** (2026-12-09) – a switch box with a tool (R-3) shows "Zum Werkzeug" (tab "Hardware" of the
  tool) instead of "Typ ändern", with the reason below the type – like the danger zone, whose button leads to the
  same tab; before: the portal asked the backend for the tools of the reader only after the new type was chosen and
  showed a snackbar.
- **Name optional** (2026-11-24) – in "Lesegerät bearbeiten" the name may stay empty; an empty field sends no name.
  New readers register without a name (R-9), and R-6 compares only readers with a name; a mandatory name would be a
  rule of its own in backend and portal.
- **Name comparison without trimming** (2026-11-24) – the error "Ein anderes Gerät heißt bereits so" compares like the
  backend (R-6): ignoring case, spaces at the edges count – "Theke " is another name than "Theke", a name of spaces
  only is compared; the same as for tool names (T-15).
- **Socket name as free text** (2026-12-02) – optional: the socket is not part of the reader, and there is no rule for
  its name (R-4 removed).
