---
name: pipeline
description: How the main session runs one task of SchaffBar through the agent pipeline - the roles spec, implement-backend, implement-portal, verify and review in their order, what each call gets, where the maintainer answers and releases, when a role is left out, how findings go back to the role that wrote the code, and what the main session writes into docs/specs/<name>.md itself. Use when the maintainer asks to run a task, an issue or a rule through the pipeline, to continue a pipeline run, or to call one of the roles.
---

# Running a task through the agent pipeline

The pipeline turns one task – a row of `docs/tasks.md`, an issue, a rule id – into a change that the maintainer merges.
The work is done by five roles (defined in `.agents/roles/`, called as subagents through the adapters in
`.claude/agents/` and `.github/agents/`); **the main session only leads**: it calls the roles in their order, puts their
questions to the maintainer and writes into the spec file what belongs to no role. It writes no code and decides nothing
– a decision is the maintainer's.

The maintainer is the person who leads the session (`git config user.name`); an answer, a decision or a release
written into the spec file names them.

| Role | Writes in `docs/specs/<name>.md` | Sets the state |
| --- | --- | --- |
| `spec` | header and section 1 "Spec" (contract, scope, open questions) | "spec – waiting for release" |
| `implement-backend` | section 2 "Backend report" | "backend done" |
| `implement-portal` | section 3 "Portal report" (incl. "For the browser check") | "portal done" |
| `verify` | section 4 "Browser check" | "checked" (without a "must") |
| `review` | section 5 "Review" | "review done" |

Background and the stages still to come (branch, rights, CI, GitHub Action): `docs/tasks.md`, "Agenten-Pipeline";
the decision behind it: ADR 0007 (`docs/adr/0007-agent-pipeline-with-roles.md`).

**This skill and the skill `business-rule`:** this skill says *who* does what and when – for any task, a rule, a
feature or backend only; it says nothing about how something is built. `business-rule` says *what* a rule needs and in
which order it is built; for a rule the roles read their part of it as a file. You do not load it: the main session
only leads. Without the pipeline – a rule built directly in a session – `business-rule` alone is the guide.

## The handover is the file

Every role reads the spec file, not the chat – a role knows nothing of this session. So:

- A call names the spec file and what the call is for (first run, the maintainer's answers, findings to fix, the base
  commit for the review) – nothing more. No summaries, no hints of your own.
- Something a role must know that is not in the file – the maintainer's answer, a decision, a hint – is written into the
  file first, then the role is called. Refer a role only to what is there (pilot run 3: a hint that was only in a role's
  answer got lost, and the next role decided on its own).
- A role's answer to you only summarizes its section. Report it to the maintainer; it is not a handover.

## The run

Start the session in the repo root. Before the first role, note the base commit: `git rev-parse HEAD` – the review
compares against it, also when the maintainer commits between the roles.

**An issue** goes in only when it is ready (skill `github-issue`, "Ready, then work"); otherwise tell the maintainer
what is missing. Before the first role, run prototype-sync "1. Check" and "2. Pull": the design of the issue was made
in the artifact, and the roles read it in `docs/prototype/`.

**After every role: stop and report to the maintainer** – what the role did, its findings with "must" / "should", its
open questions word for word, what it did not check, and its duration and tokens (from the end of the call). Go on only
when the maintainer says so.

1. **`spec`** with the task (the section or row of `docs/tasks.md`, the issue text, the rule id). Put its open
   questions to the maintainer word for word, each with the options and the recommendation of the spec.
2. **The maintainer's answers:** call `spec` again with the answers word for word – it writes them under its questions
   and carries them into the contract. Continue its run with the client's follow-up mechanism when possible (Claude
   Code: `SendMessage` to the role); a new call works too, the file holds everything.
3. **Release:** only the maintainer releases. They write "Released on <date>" themselves, or say it in the chat – then
   you write `Released on <date> (<name> in the chat, entered by the main session)` under "Release" and set the state to
   "released".
4. **`implement-backend`** – when the scope has a backend part.
5. **`implement-portal`** – when the scope has a portal part; it builds against section 2.
6. **`verify`** – when the portal changed; the local backend and its database must be running (the role never starts
   the backend).
7. **`review`** with the base commit: `git diff <commit>` for the commits and the working tree, `git status` for new
   files.

When the maintainer has the result, the change is theirs to commit and merge; the spec file is deleted after the merge.

### A role is left out

The spec decides in "Scope" whether there is a backend or a portal part. Before you leave a role out, check its
reason in the code (pilot run 3: "the dialog jumps back to 'Art wählen' when the request is `null`" – checked in the
store). Then write into the section of the role that did not run, and tell the maintainer what you based it on:

```markdown
Left out – the task has no portal part (section 1, Scope: "Portal: no change"); the role portal did not run (main
session, 28.11.2026).
```

Without a portal part `verify` is left out as well. Without a portal part the backend role deletes the finished task
in `docs/tasks.md`, otherwise the portal role does.

### A role stops with a question

A role that cannot build the contract or would change something outside "Scope" writes the question under "Open
questions" in its section and stops. Put it to the maintainer word for word, write the answer under the question
(`Answer (<name> in the chat, <date>): …`), then call the same role again – it continues its section.

## Findings

`verify` and `review` find, the authors fix. For each finding of a section 4 or 5:

1. **The maintainer decides when a finding needs it** – it lies outside the task (pilot run 1: dialogs on the phone, a
   task of its own), it changes the contract or the scope, or it is a gap in a skill (pilot run 2: a test pattern
   missing in the skill `portal-testing`). Write the decision under the finding: `Decision <name> (in the chat, <date>):
   …`. A finding that only asks to build what the contract and the skills already say needs no decision – still tell the
   maintainer which findings you send back.
2. **The role that wrote the code fixes it**, called again with the spec file and the numbers of the findings
   (backend code → `implement-backend`, portal code → `implement-portal`). It adds "Fix after the review" (or
   "… after the browser check") to its section, without rewriting it, and runs its tests again (pilot run 2: a third of
   the tokens of a full run).
3. **You set the state of each finding** under it: `State: fixed (role portal, called again, <date> –
   "Fix after the review" in section 3)`, or `State: not fixed – <the decision>`.

What no role owns – a change to a skill, a row in `docs/tasks.md` the maintainer asks for – you do only on the
maintainer's word, and note it under the finding. A fix that changes what the user sees is shown to the maintainer;
whether `verify` looks again is their call.

## What the main session writes – and what not

| Writes | Never |
| --- | --- |
| the release on the maintainer's word, the state "released" | code, tests, translations |
| "Left out – …" for a role left out | a role's section (beyond the lines on the left) |
| the maintainer's answers under a role's question, their decisions under a finding | a decision of its own, an answer for the maintainer |
| the state of each finding | `git commit`, `git push` |

The rules of every role hold for the main session too: never start, restart or migrate the running backend, never
write to its database; the browser only with the skill `portal-verify-ui`.

## Checklist

- [ ] Session in the repo root; base commit noted.
- [ ] Each call: the spec file and what the call is for – everything else is in the file.
- [ ] After each role: stopped, reported, the maintainer's go.
- [ ] Questions put to the maintainer word for word; answers and decisions written into the file before the next call.
- [ ] A role left out only after its reason was checked in the code; "Left out – …" in its section.
- [ ] Findings: the maintainer's decision where needed, fixed by the role that wrote the code, state set under each
      finding.
- [ ] Nothing committed.
