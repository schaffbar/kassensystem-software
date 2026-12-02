# Overview (`dashboard/`)

The overview ("Übersicht"): who is in the workshop, which tools run, what needs attention.

What the user sees in this feature and was decided – above all where the portal differs from the prototype. Read
it before changing a page towards the prototype: a deviation recorded here stays. How it is built is in the skills
(`schaffbar-portal/.claude/skills/`); a rule of the backend is in the `README.md` of its aggregate.

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## Overview

- **Refresh** (2026-11-11) – the page reloads itself every minute (without a progress bar) and by a button.
- **"Braucht Aufmerksamkeit"** (2026-11-11) – only when there is something: readers without a type, tools without
  switch box or WLAN relay; one entry links straight to it, several show the first names and link to the list. Not
  "eingecheckt ohne Tag".
- **Two key figures** (2026-11-11) – "In der Werkstatt" and "Werkzeuge in Benutzung"; "Check-ins heute" and
  "Lesegeräte online" only when the backend delivers them.
- **Two lists, each half the width** (2026-11-11) – the prototype has 60/40.
- **Times with a date** (2026-11-11) – a time of the session that is not from today shows its date (`timeWithDay`);
  whoever is checked in since an earlier day gets "Nicht ausgecheckt".
- **Left out** (2026-11-11) – the global search and "Benutzer hinzufügen" in the header.
