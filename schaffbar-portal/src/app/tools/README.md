# Tools (`tools/`)

The list of tools and the detail page of a tool with its certifications, instructors and hardware (switch box, WLAN
relay).

What the user sees in this feature and was decided. A decision that changes the design is carried into the prototype
too (`docs/prototype/`, skill `prototype-sync`); where the two disagree, this file wins and the artboard is out of
date. How it is built is in the skills (`.agents/skills/portal-…`); a rule of the backend is in the `README.md` of
its aggregate.

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## Tool list

- **Hardware set up** (2026-11-08) – "· N nicht eingerichtet" in the subtitle and a filter for it: no tool stays
  without switch box and relay on purpose.

## Tool detail

- **Description at most 255 characters** (2026-11-08) – `tool.description` is `VARCHAR(255)` (T-16).
- **Tab Hardware** (2026-11-09) – only free switch boxes and the tool's own are offered; the relay is removed with
  "Relais entfernen …" and a confirmation.
- **Link to the tab Hardware** (2026-12-09) – `?tab=hardware` opens it; the reader detail leads there with "Zum
  Werkzeug" to disconnect a switch box (type locked, danger zone).
- **Every person can become an instructor** (2026-11-09) – the filter "Nur Personen mit aktiver Einweisung" in the
  dialog "Einweiser hinzufügen" is only a help.
- **"Einweiser hinzufügen"** (2026-11-08) – lists only people who are no instructor yet.
- **Date of the certification** (2026-12-19) – "Einweisungen eintragen" has the field "Datum der Einweisung" next to
  "Eingewiesen von": one day for all people of the batch, starts with today ("Standard: heute"), required, any day from
  01.01.2025 up to today (TC-6; the workshop has certifications only since 2025 – an earlier day, also a typed
  two-digit year "12.10.26" = the year 26, is a typo). Without instructors the field is not shown either – nothing can
  be saved.
