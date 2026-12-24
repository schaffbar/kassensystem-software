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
- **Three key figures** (2026-11-11, changed 2026-12-23) – "In der Werkstatt", "Werkzeuge in Benutzung" and
  "Besucher heute"; "Lesegeräte online" only when the backend delivers it.
- **"Besucher heute"** (2026-12-20) – everybody who checked in on the workshop's day, each person once, however often
  they came; below it "N bereits ausgecheckt" – those of them no longer in the workshop, not the number of check-outs.
  Whoever is still in since an earlier day and has not checked in today is not counted.
- **Times with a date** (2026-11-11) – a time of the session that is not from today shows its date (`timeWithDay`);
  whoever is checked in since an earlier day gets "Nicht ausgecheckt".
