# Architecture decisions (ADR)

Decisions with reach – those that shape several parts, rule out an alternative and are expensive to turn back. Each in
a file of its own, short, after Michael Nygard: status, context, decision, consequences.

What does not belong here:

- a convention (names, paths, test patterns) – it is a rule in the skill, its reason there in one sentence;
- a business decision of the backend – it is the "Why" below its rule in the aggregate's `README.md`;
- a behaviour of the portal – it is in the feature's `README.md` (`schaffbar-portal/src/app/<feature>/`).

Maintenance: a new ADR gets the next number (`NNNN-title-in-kebab-case.md`) and a row below. An ADR is not rewritten
when the decision changes: the new ADR supersedes it, the old one gets the status "superseded by NNNN". An addition
that does not change the decision is added with its date.

| No. | Decision | Status |
| --- | --- | --- |
| [0001](0001-use-cases-and-read-facade.md) | Changes through use cases, queries through the read facade | accepted |
| [0002](0002-event-for-every-database-change.md) | Every database change creates an event, the outbox is the change log | accepted |
| [0003](0003-errors-as-code-and-status.md) | Errors as code and status | accepted |
| [0004](0004-workshop-time.md) | Workshop time in `Europe/Berlin` | accepted |
| [0005](0005-firmware-contract.md) | The contract with the firmware stays | accepted |
| [0006](0006-scheduled-jobs.md) | Jobs for scheduled changes | accepted |
| [0007](0007-agent-pipeline-with-roles.md) | Agent pipeline with roles | accepted |
| [0008](0008-skills-are-the-knowledge.md) | Skills are the knowledge – unify first | accepted |
| [0009](0009-shared-ai-configuration.md) | Shared AI configuration | accepted |
| [0010](0010-prototype-in-the-repository.md) | The prototype lives in the repository | accepted |
| [0011](0011-device-calls-through-rest-clients.md) | Calls to devices go through a client in `rest.client`; a device that does not answer is a result, not an error | accepted |
