# Schaffbar – Kassensystem

Software for the SchaffBar workshop (Werkstatt): people check in and out with an RFID tag, tools are unlocked by a
switch box only for people with a certification, and the stay and the tool usages are billed at the end of a session.
Staff run it at the counter with the portal.

## Repository

| Folder | What |
| --- | --- |
| `schaffbar-portal/` | the staff portal – Angular 22, Material M3, NgRx signal store; own `AGENTS.md`, skills `portal-*` |
| `schaffbar-backend/core-pos/` | the backend – Spring Boot 4.2, Java 25, PostgreSQL with Flyway; one aggregate per folder in `domain/` with a `README.md` of its rules, use cases in `use_case/`; Bruno collection in `api/`, DDD overview in `docs/`; `AGENTS.md` in `schaffbar-backend/`, skills `backend-*` |
| `infrastructure/` | `docker-compose.yml`, the database init and the Shelly mock for local development (`shelly-mock/`, profile `dev`) |
| `.agents/skills/` | all skills: `backend-*` and `portal-*` for one part, across both `business-rule` (one rule from the README to the portal) and `pipeline` (how the main session runs a task through the roles); `prototype-sync` (the prototype and its artifact); `github-issue` (an issue from the template to ready); `angular-*` installed from outside (`skills-lock.json`) |
| `.agents/roles/` | the roles of the agent pipeline – `spec`, `implement-backend`, `implement-portal`, `verify`, `review` (skill `pipeline`); they hand over through `docs/specs/<name>.md` |
| `docs/` | `adr/` (architecture decisions), `specs/` (the handover file of a task in the agent pipeline, from `specs/template.md`, deleted after the merge), `prototype/` (the design of the portal, one artboard per page and dialog, synced with its Claude artifact by the skill `prototype-sync`), setup notes (`playwright-wsl.md`, `github-cli-wsl.md`, …) |
| `TODO.md` | loose tasks and ideas of the maintainer |
| `deployment.md` | deployment on the workshop server |

## AI setup

Shared instructions, skills and pipeline role definitions are the source of truth. Client-specific entry points and
how to check their discovery are described in `docs/ai-setup.md`. Before backend or portal work, read the matching
folder's `AGENTS.md` if your client does not load it automatically. If skills or roles are not discovered, read the
relevant files in `.agents/` explicitly; do not assume unavailable tools or subagents are present.

## Languages

- Code, identifiers, code comments, `AGENTS.md`, skills, the aggregate READMEs and the technical docs – the specs in
  `docs/specs/`, the ADRs in `docs/adr/`, the setup notes in `docs/` (`playwright-wsl.md`, `github-cli-wsl.md`, …):
  English.
- File and folder names: English, also where the content is German (`TODO.md`).
- The UI is German (English as second language in `schaffbar-portal/public/i18n/`), so are the texts of the prototype in
  `docs/prototype/`; `TODO.md` is German (to be replaced by GitHub issues).
- Answer in the language of the request.

## Glossary

The UI speaks German, the code English – and not always word for word.

| UI (German) | Code | Notes |
| --- | --- | --- |
| Benutzer, Person | `Customer` (backend), `User` (portal) | the same person; the portal calls it `user`, the API `customers` |
| Werkstatt | workshop | |
| Sitzung, offene Sitzung | `WorkshopSession` (`OPEN` → `PAID`) | starts with the first check-in, ends when it is billed ("Sitzung beenden & abrechnen") |
| Werkstattbesuch, eingecheckt / ausgecheckt | `WorkshopUsage` (`entryTime`, `exitTime`) | one stay from check-in to check-out – at the gates or by staff in the portal (`entrySource` / `exitSource`); a session can have several |
| Werkzeug | `Tool` | belongs to an area (Bereich): `WOOD`, `METAL`, `CREATIVE`, `FABLAB` |
| Werkzeugnutzung, läuft | `ToolUsage` | switched on and off at the tool's switch box |
| Einheiten | units | what is billed (`BillableDuration`): one unit per started hour for the stay (WU-7), per started 6 minutes for each tool (TU-13) – each visit and each tool usage rounded on its own |
| Einweisung | `ToolCertification` (`ACTIVE`, `PAUSED`, `REVOKED`) | permission of a person to use a tool; pausieren, reaktivieren, entziehen |
| Einweiser | instructor (`Tool.instructorIds`) | may certify others for the tool |
| Einweisung empfohlen / Pflicht | `CertificationRequirement` `YELLOW` / `RED` | only `RED` blocks the switch box without certification |
| RFID-Tag | `RfidTag` | the physical tag; id = hex string (`04A31F9C`, shown `04A3 1F9C`) |
| Leihtag / fester Tag | `RfidTagAssignmentType` `TEMPORARY` / `FIXED` | a loan tag is given back at the counter when leaving |
| Zuweisung, wartet auf Tag, Zuweisung aufheben | `RfidTagAssignment` (`WAITING_FOR_ASSIGNMENT` → `ASSIGNED`), unassign | requested in the portal, completed when the tag is held to the reader at the counter; only one request may wait at a time; "Zuweisung aufheben" ends it (not "Tag entfernen") – the tag stays registered and is free again |
| RFID-Lesegerät | `RfidReader` | a device that reads tags; its type decides what it does |
| RFID-Tag-Register, -Zuweiser | `RFID_TAG_REGISTER`, `RFID_TAG_ASSIGNER` | registers new tags / completes a requested assignment (the reader at the counter) |
| Türwächter Eingang / Ausgang | `GATE_KEEPER_IN` / `GATE_KEEPER_OUT` | check-in / check-out at the gate |
| Schaltbox | `SWITCH_BOX` | the reader at a tool; unlocks it together with the WLAN relay |
| WLAN-Relais | `WifiRelay` (`WifiRelayType`: Shelly 1, Shelly 2, Shelly 1 Gen3) | switches the tool's power over HTTP; a feature of its own (issue #28) – the tool's old fields `wlanRelaisType` (`WlanRelaisType`) and `ipAddress` remain until #28 step 5 |
| Altersgruppe | `AgeGroup` `UNDER_16`, `UNDER_18`, `ADULT` | computed by the backend from the date of birth |
| Vereinsmitglied | `clubMember` | |
| Übersicht | dashboard | |

## Git

- Never run `git commit` or `git push` unless explicitly asked to. Leave all changes uncommitted in the working tree.
- If a tool refuses to run on a dirty working tree (e.g. `ng update`: "Repository is not clean"), do not commit to work around it. Ask first.

## Open tasks

- New tasks are GitHub issues of `schaffbar/kassensystem-software`, in German, from the templates in
  `.github/ISSUE_TEMPLATE/` (`bug.md`, `feature.md`); `TODO.md` moves there step by step. An issue is closed when its
  change is merged; a decision made on the way goes where "Decisions" says.
- The commit (or the pull request) that finishes an issue says `Closes #<n>` in its message, so GitHub closes the issue
  when it reaches `main` – one keyword per issue (`Closes #43, closes #44`); `[issue #<n>]` alone only links it.
- Labels of an issue: the part (`portal`, `backend`, `prototype`, `production` – the server of the workshop), the
  feature (`dashboard`, `user`, `tool`, `rfid-tag`, `rfid-reader`, `wifi-relay`) or `global` for several, the kind
  (`bug`, `enhancement`, `question`), the priority (`prio: high` – disturbs the work at the counter or gives wrong
  data, next in line; `prio: medium` – planned, no hurry; `prio: low` – nice to have), `technical` for a task without
  a change of behaviour (dependencies, tests, code quality), and `screenshots` while it still needs images – and a
  design – from the prototype.
- An issue is ready (Definition of Ready) when a visible bug has a screenshot of today ("Aktuell") and a bug or a
  feature with a design has a screenshot of the prototype ("Erwartet" / "Wie es aussehen soll", artboard and Tweak
  named), and a feature's open questions are answered; screenshots show no real personal data – the repository is
  public. Work starts on a ready issue only.
- The way of an issue – skill `github-issue`: an agent in Claude Code writes it and takes the screenshots of the portal;
  the task "Issue: Prototyp entwerfen und Screenshots einfügen" in the Claude app designs in the prototype's artifact
  and renders its screenshots; then Claude Code pulls the design (skill `prototype-sync`) and runs the pipeline.
- Agents create and edit issues with `gh` (setup: `docs/github-cli-wsl.md`) and show title, body and labels before
  creating one. `gh` cannot attach images – the maintainer drags the screenshots into the issue by hand.
- Tasks have no numbers or abbreviations – they are named by what they are about. Rule ids (`R-6`, `TA-3`) stay: they
  live in the aggregate READMEs and the test names.

## Decisions

A decision is recorded with its date where the next person – or agent – working on that part reads it:

| Decision | Where |
| --- | --- |
| consequences for several parts, an alternative ruled out (a building block, a contract, the pipeline) | an ADR in `docs/adr/` – English, `docs/adr/README.md` |
| a convention – how something is built here | the rule in its skill, the reason in one sentence |
| a business decision of the backend – an accepted risk, a path chosen, a value | `- Why: …` below its rule in the aggregate `README.md` (skill `backend-aggregate`, "README") |
| what the portal shows | the feature's `README.md`, `schaffbar-portal/src/app/<feature>/README.md`; a change of the design also in its artboard in `docs/prototype/` (skill `prototype-sync`) |

A changed decision replaces the old one (both dates); an ADR is not rewritten but replaced by a new one.
