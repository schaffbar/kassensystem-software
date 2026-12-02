# 0008 – Skills are the knowledge – unify first

- **Status:** accepted
- **Date:** 13.11.2026

## Context

Agents write code after what they find in the project: a rule in a text, an example in the code. If an agent finds two
patterns for the same thing, it picks one – or a third. Checks (ArchUnit, ESLint) catch only part of the rules.

## Decision

- **The skills are the documentation of the team:** every rule of how something is built here is in a skill – with a
  reason and an example; ArchUnit and ESLint enforce only part of it.
- **Unify first, then skills:** before a skill is written, the code is brought to one pattern – the backend was unified
  before its skills were written.

## Consequences

- A skill refers to real code as its model; the code does not contradict it.
- A new rule goes into the skill in the same change as the code; a task may change a skill when the spec names it in
  its scope ("Umfang").
- Agents and humans read the same rules; a gap in a skill shows up as a finding in the review.
