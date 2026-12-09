# {The task in one sentence}

<!--
Handover file of the agent pipeline (docs/tasks.md, "Agenten-Pipeline"): one file per task, created by the role spec as
a copy of this template – docs/specs/<name>.md, the name in English kebab-case (r6-reader-names-unique.md). It lives
on the task's branch and is deleted after the merge.

- Each role writes only its own section; it reads the sections before it but does not change them.
- What a role has to know is in this file – not in the chat history.
- A question that comes up only later (the backend finds a contradiction to the spec) goes under "Open questions" in
  the role's own section – and the role stops instead of guessing.
- Only the maintainer answers questions and releases.
- The comments of this template may stay.
-->

- **Source:** {issue, section in docs/tasks.md, artboard of the prototype}
- **Branch:** {name}
- **State:** spec – waiting for release | released | backend done | portal done | checked | review done

## 1. Spec

### Task

<!-- What should change and why – two, three sentences, from the workshop's view. -->

### Today

<!-- What already exists: rules in the aggregate READMEs, endpoints, pages and dialogs in the portal, with paths. -->

### Contract

<!--
The decisions backend and portal build against. For a business rule the table from the skill business-rule ("The
contract"): id and rule, exact condition, when it is checked, existing data, where the rule lives, exception and code,
error text de/en, API change, portal behaviour, devices. For anything else: changed endpoints and fields, error codes,
portal behaviour, devices. Every row decided or an open question below.
-->

| Decision | Settled |
| --- | --- |
| | |

### Scope

<!-- What backend, portal and docs change (classes, pages, README, ADR, tasks.md) – and what explicitly does not
belong to it. -->

### Open questions

<!-- Each question with the options and a recommendation; the maintainer answers below it. No release without answered
questions. -->

- [ ] {question} – options: … – recommendation: …
  Answer:

### Release

<!-- Only the maintainer: "Released on <date>". Only then the backend starts. -->

## 2. Backend report

<!--
- Changed: rules (README rows), exceptions and codes, classes.
- Contract: as in the spec – or every deviation with its reason (the portal builds on this section).
- Tests: which ones, result of `mvn -q test` (count).
- For the deploy: restart, migration.
- Not done, not checked, open questions.
-->

## 3. Portal report

<!--
- Changed: API layer, feature, pages and dialogs, translations de/en.
- Decisions entered in a feature's README.md.
- Specs, result of `npm run check`.
- For the browser check: which pages, states and dialogs to look at in the browser and how each state comes about
  (which request is simulated with which response).
- Deviations from the contract, not done, open questions.
-->

## 4. Browser check

<!-- Pages, states (simulated responses too), desktop and phone; what was found. Nothing written to the database
(skill portal-verify-ui); screenshots are not in the repo. -->

## 5. Review

<!-- Findings against AGENTS.md and the skills: file and line, rule broken, must / should, state (open, fixed). Read
without the author's reasoning. -->
