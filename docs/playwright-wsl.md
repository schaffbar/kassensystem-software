# Playwright for Claude Code (WSL)

So that Claude Code can open the portal in the browser, click through it and look at screenshots, Chromium runs in WSL
and is connected through the Playwright MCP server. All commands in the **WSL terminal**, not in Windows.

The MCP server brings its own Playwright, and every Playwright version expects exactly one Chromium revision
(`@playwright/mcp@0.0.84` → `chromium-1252`). That is why the version is **pinned** and Chromium is installed **through
the package of the MCP server** – not with a general `npx playwright install`, which downloads another revision.

## 1. Claude Code CLI in WSL

The VS Code extension brings its own Claude version, but the command `claude` is missing in WSL at first:

```bash
npm install -g @anthropic-ai/claude-code
claude --version
```

## 2. Install Chromium

```bash
# Linux libraries Chromium needs to start (libnss3, libgbm, fonts, …) – once
sudo env "PATH=$PATH" npx playwright install-deps chromium

# Chromium in the revision the MCP server expects (into ~/.cache/ms-playwright, without sudo)
npx -y -p @playwright/mcp@0.0.84 playwright install chromium
```

`sudo env "PATH=$PATH"` is needed when Node is installed with nvm: `sudo` has a `PATH` of its own without the nvm
folder and otherwise reports `sudo: npx: command not found`. Alternative without npx as root:

```bash
npx playwright install-deps --dry-run chromium   # only shows the apt-get command
sudo apt-get install …                           # run the command shown yourself
```

## 3. Add the MCP server

In the root folder of the project (where VS Code is open):

```bash
cd ~/source/schaffbar/kassensystem-software
claude mcp add playwright -- npx @playwright/mcp@0.0.84 --browser chromium --headless --isolated
```

- `--browser chromium` – without the option the server looks for Google Chrome at `/opt/google/chrome/chrome`
  (error "Chromium distribution 'chrome' is not found").
- `--headless` – no window, the most reliable under WSL.
- `--isolated` – every session starts without old cookies and old storage.
- The entry applies only to you and this folder (`~/.claude.json`), not in the repo.

## 4. Check

1. Restart Claude Code (close and reopen the session or the Claude panel in VS Code) – MCP servers are loaded only at
   start.
2. `/mcp` in Claude Code or `claude mcp list` in the terminal shows `playwright: … ✔ Connected`.
3. Ask Claude to open `http://localhost:4200` and take a screenshot.

Without MCP a single screenshot works directly too:

```bash
npx -y -p @playwright/mcp@0.0.84 playwright screenshot --browser chromium --viewport-size "1440,900" \
  --wait-for-timeout 4000 http://localhost:4200/ screenshot.png
```

## Update

New MCP version: replace the version number in steps 2 and 3, run both commands again (`claude mcp remove playwright`,
then `claude mcp add …`). Old revisions in `~/.cache/ms-playwright` can be deleted.

## For useful screenshots

- `ng serve` in the folder `schaffbar-portal` (Claude also starts it itself).
- Backend at `http://127.0.0.1:5000` (`environment.ts`) with some test data – users, tools, readers, tags. Without a
  backend the pages are empty or show loading errors.
