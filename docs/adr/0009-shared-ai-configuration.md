# 0009 – Shared AI configuration

- **Status:** accepted
- **Date:** 09.12.2026

## Context

The project instructions, skills and pipeline roles were maintained under Claude-specific paths. Copilot and other
clients use different discovery locations and tool names. Separate copies would drift, while leaving the Claude
layout as the only source would make reuse less obvious.

## Decision

- Keep project and folder instructions in `AGENTS.md`, skills in `.agents/skills/`, and pipeline role instructions in
  `.agents/roles/`.
- Keep small client-specific entry points for Claude and Copilot. Claude instruction files import the shared
  instructions, skill paths link to the shared directories, and role adapters read the shared role definitions.
- Keep tool configuration client-specific. A role reports unavailable tools rather than claiming an unchecked result
  or relaxing the prohibition on database writes.

This changes the locations, not the pipeline or the role and skill responsibilities in ADR 0007 and ADR 0008.

## Consequences

- Guidance has one maintained source; adapters and links must be kept in sync when roles or skills are added.
- Symlink support is needed for skill discovery through the client-specific paths. Clients can discover duplicate
  entries, load nested instructions differently, or lack the tools needed by a role.
- Discovery and behavior must be checked in each client; instructions and tool lists do not enforce security.
