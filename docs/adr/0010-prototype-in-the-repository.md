# 0010 – The prototype lives in the repository

- **Status:** accepted
- **Date:** 11.12.2026, amended 11.12.2026

## Context

The design of the portal was a Claude artifact (a canvas of HTML artboards, one per page and dialog). Only people with
access to it in Claude, and only Claude Code with the artifact tools, could read it – a developer working with
GitHub Copilot could not, nor could the `spec` role in another client. The artifact had no review and no history next
to the code, and deliberate deviations of the portal were recorded only in the feature READMEs, not in the prototype.

Ruled out: Figma – the artboards would have to be rebuilt, the free plan allows three design files and a few MCP calls
a month, and it would be a second source next to the code; keeping the artifact as the source with a copy in git –
the copy would drift.

## Decision

- **The artboards are files in `docs/prototype/`** (`<Name>.dc.html` and `canvas.json`), byte for byte as in the
  artifact; they are the source of the prototype, changed through git and review.
- **The artifact stays the clickable view.** The runtime that renders the artboards is the artifact's, not ours, and
  is not copied into the repository – the files are read as source.
- **Synced by the skill `prototype-sync`:** one direction per change, checked by sha256, the last synced artifact
  version recorded in `docs/prototype/README.md`; when both sides changed, the maintainer decides per file.
- **The prototype follows the portal's recorded decisions:** a deviation recorded in a feature's `README.md` is carried
  into the artboard.

## Consequences

- Every client and role reads the prototype without a tool; the `spec` role no longer needs the artifact tool.
- Only the artifact's owner can publish to the artifact, from Claude Code. A change made in the repository is not
  visible on the canvas until it is published.
- A change made in the artifact must be pulled into the repository; a forgotten pull shows up as a version mismatch in
  the next check.

## Addition 11.12.2026

The base of the sync is the list of checksums `docs/prototype/sync.sha256`, not the artifact version: the version also
moves when the artifact type updates its runtime, and a publish on an older version was applied over the newer one
instead of being refused.
