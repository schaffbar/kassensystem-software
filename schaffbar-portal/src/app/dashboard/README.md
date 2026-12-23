# Overview (`dashboard/`)

The overview ("Übersicht"): who is in the workshop, which tools run, what needs attention.

What the user sees in this feature and was decided. A decision that changes the design is carried into the prototype
too (`docs/prototype/`, skill `prototype-sync`); where the two disagree, this file wins and the artboard is out of
date. How it is built is in the skills (`.agents/skills/portal-…`); a rule of the backend is in the `README.md` of
its aggregate.

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## Overview

- **Refresh** (2026-11-11) – the page reloads itself quietly every minute, and at once by a button.
- **"Braucht Aufmerksamkeit"** (2026-11-11) – only when there is something: readers without a type, tools without
  switch box or WLAN relay; one entry links straight to it, several show the first names and link to the list.
- **Two key figures** (2026-11-11) – "In der Werkstatt" and "Werkzeuge in Benutzung"; "Besucher heute" and
  "Lesegeräte online" only when the backend delivers them.
- **"Besucher heute"** (2026-12-20) – shown when the backend delivers the dedicated metric; the tile title is
  "Besucher heute" and its detail is "N bereits ausgecheckt". The compatibility fields remain
  `totalCheckIns` and `checkedOutCheckIns`, but the backend counts distinct people: a person with several stays today
  counts once, and the checked-out count is the number of those people who have no running usage. It is not the number
  of check-outs that occurred today.
- **Times with a date** (2026-11-11) – a time of the session that is not from today shows its date (`timeWithDay`);
  whoever is checked in since an earlier day gets "Nicht ausgecheckt".
