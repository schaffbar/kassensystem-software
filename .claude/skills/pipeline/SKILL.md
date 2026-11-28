---
name: pipeline
description: How the main session runs one task of SchaffBar through the agent pipeline - the roles spec, implement-backend, implement-portal, verify and review in their order, what each call gets, where Piotr answers and releases, when a role is left out, how findings go back to the role that wrote the code, and what the main session writes into docs/specs/<name>.md itself. Use when Piotr asks to run a task, an issue or a rule through the pipeline, to continue a pipeline run, or to call one of the roles.
---

# Running a task through the agent pipeline

The pipeline turns one task – a row of `docs/aufgaben.md`, an issue, a rule id – into a change that Piotr merges.
The work is done by five roles (subagents in `.claude/agents/`); **the main session only leads**: it calls the roles
in their order, puts their questions to Piotr and writes into the spec file what belongs to no role. It writes no code
and decides nothing – a decision is Piotr's.

| Role | Writes in `docs/specs/<kurzname>.md` | Sets the state |
| --- | --- | --- |
| `spec` | header and section 1 "Spec" (contract, scope, open questions) | "Spec – wartet auf Freigabe" |
| `implement-backend` | section 2 "Bericht Backend" | "Backend fertig" |
| `implement-portal` | section 3 "Bericht Portal" (incl. "Für die Abnahme") | "Portal fertig" |
| `verify` | section 4 "Abnahme im Browser" | "abgenommen" (without a "muss") |
| `review` | section 5 "Review" | "Review fertig" |

Background and the stages still to come (branch, rights, CI, GitHub Action): `docs/aufgaben.md`, "Agenten-Pipeline";
decisions about the collaboration: `docs/entscheidungen.md`, "Zusammenarbeit und Agenten".

## The handover is the file

Every role reads the spec file, not the chat – a role knows nothing of this session. So:

- A call names the spec file and what the call is for (first run, Piotr's answers, findings to fix, the base commit
  for the review) – nothing more. No summaries, no hints of your own.
- Something a role must know that is not in the file – Piotr's answer, a decision, a hint – is written into the file
  first, then the role is called. Refer a role only to what is there (pilot run 3: a hint that was only in a role's
  answer got lost, and the next role decided on its own).
- A role's answer to you only summarizes its section. Report it to Piotr; it is not a handover.

## The run

Start the session in the repo root. Before the first role, note the base commit: `git rev-parse HEAD` – the review
compares against it, also when Piotr commits between the roles.

**After every role: stop and report to Piotr** – what the role did, its findings with "muss" / "sollte", its open
questions word for word, what it did not check, and its duration and tokens (from the end of the call). Go on only
when Piotr says so.

1. **`spec`** with the task (the section or row of `docs/aufgaben.md`, the issue text, the rule id). Put its open
   questions to Piotr word for word, each with the options and the recommendation of the spec.
2. **Piotr's answers:** call `spec` again with the answers word for word – it writes them under its questions and
   carries them into the contract. Continue its run (`SendMessage` to the role) when that is possible; a new call
   works too, the file holds everything.
3. **Release:** only Piotr releases. He writes "Freigegeben am <Datum>" himself, or says it in the chat – then you
   write `Freigegeben am <Datum> (Piotr im Chat, eingetragen von der Hauptsitzung)` under "Freigabe" and set the
   state to "freigegeben".
4. **`implement-backend`** – when the scope has a backend part.
5. **`implement-portal`** – when the scope has a portal part; it builds against section 2.
6. **`verify`** – when the portal changed; the local backend and its database must be running (the role never starts
   the backend).
7. **`review`** with the base commit: `git diff <commit>` for the commits and the working tree, `git status` for new
   files.

When Piotr has the result, the change is his to commit and merge; the spec file is deleted after the merge.

### A role is left out

The spec decides in "Umfang" whether there is a backend or a portal part. Before you leave a role out, check its
reason in the code (pilot run 3: "the dialog jumps back to 'Art wählen' when the request is `null`" – checked in the
store). Then write into the section of the role that did not run, and tell Piotr what you based it on:

```markdown
Entfällt – die Aufgabe hat keinen Portal-Teil (Abschnitt 1, Umfang: „Portal: keine Änderung“); die Rolle Portal lief
nicht (Hauptsitzung, 28.11.2026).
```

Without a portal part `verify` is left out as well. Without a portal part the backend role deletes the finished task
in `docs/aufgaben.md`, otherwise the portal role does.

### A role stops with a question

A role that cannot build the contract or would change something outside "Umfang" writes the question under "Offene
Fragen" in its section and stops. Put it to Piotr word for word, write his answer under the question
(`Antwort (Piotr im Chat, <Datum>): …`), then call the same role again – it continues its section.

## Findings

`verify` and `review` find, the authors fix. For each finding of a section 4 or 5:

1. **Piotr decides when a finding needs it** – it lies outside the task (pilot run 1: dialogs on the phone, a task of
   its own), it changes the contract or the scope, or it is a gap in a skill (pilot run 2: a test pattern missing in
   the skill `testing`). Write the decision under the finding: `Entscheidung Piotr (im Chat, <Datum>): …`. A finding
   that only asks to build what the contract and the skills already say needs no decision – still tell Piotr which
   findings you send back.
2. **The role that wrote the code fixes it**, called again with the spec file and the numbers of the findings
   (backend code → `implement-backend`, portal code → `implement-portal`). It adds "Nachbesserung nach dem Review" (or
   "… nach der Abnahme") to its section, without rewriting it, and runs its tests again (pilot run 2: a third of the
   tokens of a full run).
3. **You set the state of each finding** under it: `Stand: behoben (Rolle Portal, erneut aufgerufen, <Datum> –
   „Nachbesserung nach dem Review“ in Abschnitt 3)`, or `Stand: nicht behoben – <Piotrs Entscheidung>`.

What no role owns – a change to a skill, a row in `docs/aufgaben.md` Piotr asks for – you do only on Piotr's word, and
note it under the finding. A fix that changes what the user sees is shown to Piotr; whether `verify` looks again is
his call.

## What the main session writes – and what not

| Writes | Never |
| --- | --- |
| the release on Piotr's word, the state "freigegeben" | code, tests, translations |
| "Entfällt – …" for a role left out | a role's section (beyond the lines on the left) |
| Piotr's answers under a role's question, his decisions under a finding | a decision of its own, an answer for Piotr |
| the state of each finding | `git commit`, `git push` |

The rules of every role hold for the main session too: never start, restart or migrate the running backend, never
write to its database; the browser only with the skill `verify-ui`.

## Checklist

- [ ] Session in the repo root; base commit noted.
- [ ] Each call: the spec file and what the call is for – everything else is in the file.
- [ ] After each role: stopped, reported, Piotr's go.
- [ ] Questions put to Piotr word for word; answers and decisions written into the file before the next call.
- [ ] A role left out only after its reason was checked in the code; "Entfällt – …" in its section.
- [ ] Findings: Piotr's decision where needed, fixed by the role that wrote the code, state set under each finding.
- [ ] Nothing committed.
