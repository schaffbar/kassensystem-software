# Tools (`tools/`)

The list of tools and the detail page of a tool with its certifications, instructors and hardware (switch box, WLAN
relay).

What the user sees in this feature and was decided – above all where the portal differs from the prototype. Read
it before changing a page towards the prototype: a deviation recorded here stays. How it is built is in the skills
(`.agents/skills/portal-…`); a rule of the backend is in the `README.md` of its aggregate.

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## Tool list

- **Hardware set up** (2026-11-08) – "· N nicht eingerichtet" in the subtitle and a filter for it (not in the
  prototype): no tool stays without switch box and relay on purpose; "Anlegen & Hardware einrichten" is left out for
  now.

## Tool detail

- **Description at most 255 characters** (2026-11-08) – `tool.description` is `VARCHAR(255)` (T-16); the prototype
  says 500.
- **Danger zone** (2026-11-10) – also on the tool's detail page, although the prototype has none there
  (skill `portal-design`, "Detail page").
- **Tab Hardware** (2026-11-09) – only free switch boxes and the tool's own are offered; "Relais entfernen …" with a
  confirmation instead of an option "--" in the type.
- **Link to the tab Hardware** (2026-12-09) – `?tab=hardware` opens it; the reader detail leads there with "Zum
  Werkzeug" to disconnect a switch box (type locked, danger zone).
- **Every person can become an instructor** (2026-11-09) – the filter "Nur Personen mit aktiver Einweisung" in the
  dialog "Einweiser hinzufügen" is only a help.
- **"Einweiser hinzufügen" without locked rows** (2026-11-08) – only people who are no instructor yet appear – not
  "Bereits Einweiser" or "Erst reaktivieren" as in the prototype.
