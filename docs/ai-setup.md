# AI setup

The shared sources are independent of a particular client:

- `AGENTS.md` contains repository rules; `schaffbar-backend/AGENTS.md` and `schaffbar-portal/AGENTS.md` contain the
  rules for those folders. Clients differ in when they load nested instructions: read them explicitly if needed.
- `.agents/skills/<name>/SKILL.md` contains each skill. The Angular skills are externally maintained and tracked by
  `skills-lock.json`; the other skills are maintained here.
- `.agents/roles/<name>.md` contains each pipeline role. The `pipeline` skill describes when and how to call them.
  A client without custom agents can read the relevant role file, but must not claim a separate review or browser
  check was performed when it was not.

## Client entry points

- Claude Code: the three `CLAUDE.md` files import their corresponding `AGENTS.md`. `.claude/skills/` links each skill
  to the shared source; `.claude/agents/` contains role adapters with Claude tool names. The portal formatting hook
  remains Claude-specific.
- GitHub Copilot: `AGENTS.md` supplies the instructions; `.github/skills` links to the shared skills and
  `.github/agents/` contains role adapters. Copilot clients differ in discovery and available tools. The `verify`
  adapter leaves tools available so it can use the configured browser tools; the role instructions still restrict
  what it may do. Tool lists and instructions are not a security boundary.
- Other clients: use their support for `AGENTS.md` and Agent Skills, or explicitly attach/read the shared files.
  There is no guarantee that every client discovers them, supports subagents or provides the same tools.

Keep the symlinks when checking out the repository (on Windows, Git may require symlink support to be enabled). Edit
the shared source, not a copy. Some clients discover more than one linked location and may display duplicate skills
or roles; select the appropriate client adapter. Existing `CLAUDE.md` and `.claude/skills/` paths remain available
for older references.

A new skill is written in `.agents/skills/<name>/SKILL.md` (description at most 1024 characters, the limit of Agent
Skills) and linked for Claude Code: `ln -s ../../.agents/skills/<name> .claude/skills/<name>`; `.github/skills` links
the whole folder and needs nothing. A new role is written in `.agents/roles/<name>.md` and gets an adapter in
`.claude/agents/<name>.md` and `.github/agents/<name>.agent.md` – with the same `name` and `description`, the tools
of the client, and the one sentence that points to the role.

## Verify after setup or changes

Open the repository root and start a new session. Check the client's customization list for the skills and roles,
and ask it to identify the repository and a relevant folder's instructions; check that it actually reads them.
In Claude Code, `/context all` shows loaded memory files. In VS Code, use **Chat: Open Customizations** and select
the intended harness. Discovery alone does not prove instructions are followed: try a representative task and inspect
the tool activity and result.

The prototype is in `docs/prototype/` and needs no tool to read. Syncing it with its Claude artifact (skill
`prototype-sync`) needs Claude Code with the `claude-artifacts` tools and the artifact's owner.

The `verify` role needs browser tools capable of Playwright request interception before navigation; otherwise it must
stop without navigating. See `playwright-wsl.md` for the existing Claude/WSL setup. Configuring a client's browser
tools is separate from sharing these files.

Claude's hook does not format edits made by another client. Run Prettier on changed portal files and the checks in the
portal instructions. Do not start or migrate the backend or write to its database.
