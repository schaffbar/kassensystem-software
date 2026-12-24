---
name: github-issue
description: How an issue of schaffbar/kassensystem-software is written and made ready - a feature (feature.md) or a bug (bug.md) from .github/ISSUE_TEMPLATE, in German, with its labels (part, feature or global, kind, priority, screenshots), the placeholders and the table of artboard and Tweak under "Wie es aussehen soll" / "Erwartet" that the design task in the Claude app reads, the screenshots of the portal for "Aktuell" of a visible bug (outside the repository, no real personal data), the handover to the design task in the Claude app, and what follows in Claude Code once the issue is ready (prototype-sync Pull, then the pipeline). Use when the maintainer asks to create, write or edit an issue, to take the "Aktuell" screenshots of a bug, to check whether an issue is ready, or to start work on an issue.
---

# Issues

New tasks are GitHub issues of `schaffbar/kassensystem-software`, in German, from the templates in
[`.github/ISSUE_TEMPLATE/`](../../../.github/ISSUE_TEMPLATE/) (AGENTS.md, "Open tasks"). An issue passes two places
before the work starts:

| Where | Who | What |
| --- | --- | --- |
| **Claude Code** (VS Code) | an agent with this skill | writes the issue, takes the screenshots of the portal ("Aktuell"), later builds it |
| **Claude app** (desktop) | the scheduled task "Issue: Prototyp entwerfen und Screenshots einfügen", started by the maintainer | designs in the prototype's artifact "SchaffBar Portal Redesign" when there is no design yet, renders the screenshots of the prototype, fills them into the issue |

1. **Write the issue** (Claude Code) – template, labels, placeholders; shown to the maintainer, created after their
   OK (section 1, 2).
2. **Visible bug only: screenshots of the portal** for "Aktuell" (Claude Code), into a folder outside the repository
   (section 3).
3. **Design task** (Claude app) for the issues with the label `screenshots` (section 4).
4. **Work** (Claude Code) once the issue is ready: prototype-sync "Pull", then the pipeline (section 5).

Two places because neither can do it all: `gh` cannot attach images, and the Claude app cannot write through the
GitHub API (it is not installed in the organization) – it edits the issue in its browser, where the maintainer drags
the images in. Screenshots never go into the repository; they show no real personal data – the repository is public.

## 1. Writing the issue

- **Template:** `feature.md` ("Funktion" – something new or a change of what exists) or `bug.md` ("Fehler" – something
  does not work or looks wrong). Keep its headings and their order. The comment at the top is guidance for the writer
  and stays out of the body; the placeholders under the headings stay (section 2, 3).
- **Title:** German, what it is about – a feature by what becomes possible ("Benutzer an der Theke einchecken"), a bug
  by what goes wrong ("Ladefehler erscheint doppelt (Zeile und Snackbar)"). No numbers or abbreviations.
- **Read first** what the issue touches: the feature's `README.md` in the portal
  (`schaffbar-portal/src/app/<feature>/`), the aggregate's `README.md` in the backend, and the artboards in
  [`docs/prototype/`](../../../docs/prototype/) – whether a design exists (section 2) and what the backend still lacks
  ("Backend"). A decision recorded there is not asked again. `gh issue list --search "<words>"` for an issue that
  exists already.
- **Labels** (AGENTS.md, "Open tasks"): the part (`portal`, `backend`, `prototype`), the feature (`dashboard`, `user`,
  `tool`, `rfid-tag`, `rfid-reader`, `wifi-relay`) or `global`, the kind (`bug`, `enhancement`, `question`), the
  priority (`prio: high`, `prio: medium`, `prio: low`), `technical` for a task without a change of behaviour
  (dependencies, tests, code quality), and **`screenshots`** when the issue needs images from the prototype – and a
  design, if there is none yet (section 2).
- **Show title, body and labels** to the maintainer; create only after their OK:

  ```bash
  gh issue create --repo schaffbar/kassensystem-software --title "…" \
    --body-file <scratchpad>/issue.md --label "enhancement,portal,user,prio: medium,screenshots"
  ```

  A change of an existing issue is shown the same way: `gh issue edit <n> --body-file … --add-label … --remove-label …`.
  Never change the design section of an issue the design task is working on.

## 2. The design section

Under "Wie es aussehen soll" (feature) or "Erwartet" (bug). The design task reads this section to decide what to do,
so its form is fixed:

| Situation | The section holds | `screenshots` |
| --- | --- | --- |
| no design in the prototype yet | only `<!-- Screenshots Prototyp -->` | yes – the task designs first (case A) |
| a design exists | `<!-- Screenshots Prototyp -->`, then the table below | yes – the task only renders it (case B) |
| bug without a design | in words, what should happen – no placeholder | no |
| feature without a visible change | "Keine sichtbare Änderung." – no placeholder | no |

The table, exactly so:

```markdown
<!-- Screenshots Prototyp -->

| Seite | Artboard | Tweak |
| --- | --- | --- |
| Benutzer (Detail) | `UserDetail` | `sessionState` = `checkedIn` / `none` |
| Dialog Einchecken | `CheckInDialog` | `state` = `confirm` / `alreadyIn` / `error` |
```

- An **artboard** is the file name without `.dc.html` in `docs/prototype/`. A **Tweak** is a key of its `data-props`;
  its values are those in `options`. Check both in the file – a name that does not exist cannot be rendered.
- Several pages in one row (`RfidTags`, `Users`) belong to the artboards in the same order.
- A section of the styleguide: `| Bausteine | `Styleguide` | Abschnitt „Laden & Fehler“ |`.
- **Text in a comment is no design.** Never write "Artboard `…`" into a comment under these headings – the task would
  overlook it, or take the section for case A.
- Whether a design exists, decide by `docs/prototype/`; when the artifact may be ahead of the repository, run
  prototype-sync "1. Check" first.

## 3. Screenshots of the portal ("Aktuell")

Only for a bug the user can see. A bug of the backend alone describes "Aktuell" in words.

- **After the issue was created** – its number names the folder. The body has the placeholder from the start: under
  "Aktuell" `<!-- Screenshots Portal -->` and one sentence how the screenshots were made ("Ladefehler – alle
  GET-Anfragen mit 500 beantwortet, Desktop."). "Nachstellen" says how to get the state again.
- **How:** skill `portal-verify-ui` – write protection first, the state simulated, on the desktop (1440); the phone
  is deferred (#9).
- **No real personal data.** The portal runs against the real database: answer every request whose response shows
  people, dates of birth or tag ids with example data in the style of the prototype (`route.fulfill`, names like
  "Anna Becker"). Read every screenshot before it is kept; one with a real name, date of birth or tag id is deleted.
- **Folder:** outside the repository, where the maintainer drags from in Windows – `schaffbar-issues/issue-<n>/` in
  the Windows pictures folder, the files `aktuell-<page>-desktop.png` (`<page>` in English kebab-case: `rfid-tags`,
  `user-detail`). The folder under WSL:

  ```bash
  pictures=$(wslpath "$(powershell.exe -NoProfile -Command '[Environment]::GetFolderPath("MyPictures")' | tr -d '\r')")
  mkdir -p "$pictures/schaffbar-issues/issue-<n>"
  ```

  Tell the maintainer the folder (as a Windows path) – they drag the images in during the design task, or by hand when
  the issue has no `screenshots`.

## 4. The design task in the Claude app

The task has its own instructions; this section only says what it expects and what comes back, so both sides fit.

- It takes the open issues with `screenshots` (or the number it is given) and reads the design section: only the
  placeholder → **case A**, it designs in the artifact and waits for the maintainer's OK; the table → **case B**, it
  only renders.
- It gives the maintainer a ZIP of the prototype's screenshots; the maintainer drags them, with those of "Aktuell",
  into the issue being edited. The task sorts them in, adds in case A the table, the open questions and "Backend",
  saves after the maintainer's yes and removes `screenshots` when asked.
- **Before case A** the repository and the artifact are equal (prototype-sync "1. Check"; publish the repository's
  changes first). Otherwise both sides change and the next pull stops.

## 5. Ready, then work

An issue is **ready** (Definition of Ready, AGENTS.md "Open tasks") when:

- a visible bug has its screenshots of the portal under "Aktuell";
- the design section has the prototype's screenshots with artboard and Tweak named – or the words of section 2;
- a feature's open questions are answered;
- no screenshot shows real personal data.

Check it with `gh issue view <n>` (images appear as `https://github.com/user-attachments/…`). Work starts on a ready
issue only – otherwise tell the maintainer what is missing. Then:

1. **prototype-sync** "1. Check" and "2. Pull": a design of the task is in the artifact, not yet in
   `docs/prototype/`, where the roles read it.
2. **pipeline** with the issue text (`gh issue view <n>`); the spec names `#<n>` as its source.

## Examples

**Feature with a design** (case B) – labels `enhancement`, `portal`, `user`, `prio: medium`, `screenshots`:

```markdown
## Worum es geht

Wurde der Tag einer Person am Eingang nicht gelesen, soll man sie an der Theke von Hand einchecken können – auf ihrer
Seite, mit Bestätigung.

## Wie es aussehen soll

<!-- Screenshots Prototyp -->

| Seite | Artboard | Tweak |
| --- | --- | --- |
| Benutzer (Detail) | `UserDetail` | `sessionState` = `checkedIn` / `none` |
| Dialog Einchecken | `CheckInDialog` | `state` = `confirm` / `alreadyIn` / `error` |

## Backend

Ein Endpunkt, der einen Werkstattbesuch ohne Tag beginnt.

## Offene Fragen

- [ ] Darf man jemanden einchecken, der eine offene Sitzung von gestern hat?

## Fertig, wenn
…
```

Without a design yet (case A) the section holds only `<!-- Screenshots Prototyp -->`; the task adds the table.

**Bug without a design** – labels `bug`, `portal`, `global`, `prio: low`, no `screenshots`:

```markdown
## Was passiert

Ein Ladefehler erscheint zweimal: als rote Zeile auf der Seite und als Snackbar unten.

## Aktuell

<!-- Screenshots Portal -->

Ladefehler – alle GET-Anfragen mit 500 beantwortet, Benutzer-Liste, Desktop.

## Erwartet

Der Fehler erscheint nur auf der Seite; die Snackbar nur nach einer Änderung (`POST`, `PUT`, `DELETE`).

## Nachstellen

Benutzer-Liste öffnen, alle GET-Anfragen mit 500 beantworten (Skill portal-verify-ui, "Simulating states").

## Fertig, wenn
…
```

## Checklist

- [ ] Template kept, German, title without numbers; the template's top comment left out
- [ ] Labels: part, feature or `global`, kind, priority; `technical` without a change of behaviour; `screenshots` when
      images from the prototype are needed
- [ ] Design section in one of the four forms; artboards and Tweaks checked in `docs/prototype/`; no "Artboard `…`" in
      a comment
- [ ] Title, body and labels shown; created only after the OK
- [ ] Visible bug: `<!-- Screenshots Portal -->` with the sentence; screenshots in `schaffbar-issues/issue-<n>/`, no
      real personal data, folder named to the maintainer
- [ ] Before the work: ready, prototype-sync Pull, then the pipeline
