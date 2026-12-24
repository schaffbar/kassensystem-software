#!/usr/bin/env bash
# Runs once after the Dev Container was created (postCreateCommand in devcontainer.json).
set -euo pipefail

# The volumes are created by root – hand them to the user of the container.
sudo chown -R vscode:vscode /home/vscode/.claude /home/vscode/.config/gh /home/vscode/.m2 schaffbar-portal/node_modules

# Portal: dependencies into the volume schaffbar-node-modules-… (the host keeps its own node_modules)
(cd schaffbar-portal && npm ci)

# Playwright MCP: Chromium in exactly the revision of the pinned MCP server (docs/playwright-wsl.md).
# sudo with PATH, because Node of the feature lives in nvm and sudo has a PATH of its own.
PLAYWRIGHT_MCP=@playwright/mcp@0.0.84
sudo env "PATH=$PATH" npx -y -p "$PLAYWRIGHT_MCP" playwright install-deps chromium
npx -y -p "$PLAYWRIGHT_MCP" playwright install chromium

# Backend: load the Maven dependencies once (cached in the volume schaffbar-m2)
(cd schaffbar-backend/core-pos && mvn -q dependency:go-offline) || echo "Maven go-offline failed – not fatal"

cat <<'EOF'

Dev Container ready. Once per container volume:
  gh auth login --hostname github.com --git-protocol ssh --web
  claude            # log in
  claude mcp add playwright -- npx @playwright/mcp@0.0.84 --browser chromium --headless --isolated
EOF
