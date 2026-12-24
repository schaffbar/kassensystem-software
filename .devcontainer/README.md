# Dev Container

A container with every tool of the repository – Java 25 and Maven 3.9.12, Node 24, `gh`, Claude Code, Chromium for the
Playwright MCP server, and the Docker CLI against the Docker of the host. On another computer only Docker and VS Code
with the extension "Dev Containers" are needed.

**First draft, to try out.** Your setup in WSL keeps working: the container is used only after "Reopen in Container".

`schaffbar-portal/node_modules` of the container is a volume of its own (`schaffbar-node-modules-…`), apart from the
one of the host: inside the container you see the container's, on the host the host's. Native packages (esbuild,
rollup) are built for Linux in the container and for macOS or Windows on the host, so neither breaks the other. After
a change of `package.json` run `npm ci` (or `npm install`) once in the container and once on the host, if you use both.
In a fresh clone Docker creates the empty folder `node_modules` on the host for the volume – on Linux and WSL owned by
root: `sudo chown $USER schaffbar-portal/node_modules` before running `npm` on the host.

## Start (a computer with Docker)

1. Docker running, VS Code with the extension `ms-vscode-remote.remote-containers` (on Windows also the extension
   `ms-vscode-remote.remote-wsl`).
2. Open the repository, then "Dev Containers: Reopen in Container" (or the notice at the bottom right).
3. The first build takes a few minutes (`post-create.sh`: `npm ci`, Chromium, Maven dependencies).
4. Once, in the terminal of the container (kept in volumes across rebuilds):

   ```bash
   gh auth login --hostname github.com --git-protocol ssh --web   # with a token: see "Git access"
   claude
   claude mcp add playwright -- npx @playwright/mcp@0.0.84 --browser chromium --headless --isolated
   ```

5. `infrastructure/.env` is git-ignored: on a new computer `cp infrastructure/.env.example infrastructure/.env` and set
   a password.

## Git access – SSH or token

VS Code copies `~/.gitconfig` of the host into the container. Choose one of the two ways to push.

### SSH key

The remote is `git@github.com:schaffbar/kassensystem-software.git`. VS Code forwards the SSH agent of the host – the key
itself is not copied. So an agent with the key must run where VS Code starts the container (WSL), e.g. at the end of
`~/.bashrc`:

```bash
if [ -z "$SSH_AUTH_SOCK" ]; then eval "$(ssh-agent -s)" > /dev/null; ssh-add -q ~/.ssh/id_ed25519; fi
```

Check in the container: `ssh-add -l` lists the key, `ssh -T git@github.com` greets you. `gh` logs in with
`--git-protocol ssh`.

### Personal access token (HTTPS)

Without an SSH key – e.g. on a borrowed computer. The token lives only in the container (volume `schaffbar-gh-…`), not on
the host.

1. Create a token on GitHub: Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate
   new token:
   - Resource owner: `schaffbar`, Repository access: only `schaffbar/kassensystem-software`
   - Permissions: Contents, Issues and Pull requests **Read and write** (Metadata read is added by GitHub)
   - Expiration: short, e.g. 30 days
   - If the organization requires approval of fine-grained tokens, an owner of `schaffbar` must approve it first.
2. The remote must be HTTPS. The repository is public, so cloning needs no token:

   ```bash
   git clone https://github.com/schaffbar/kassensystem-software.git
   # or switch an existing SSH clone:
   git remote set-url origin https://github.com/schaffbar/kassensystem-software.git
   ```

3. In the terminal of the container:

   ```bash
   gh auth login --hostname github.com --git-protocol https   # "Paste an authentication token", paste the token
   gh auth status
   ```

   Git uses `gh` as credential helper for `https://github.com` (`GIT_CONFIG_*` in `devcontainer.json`), so `git push`
   asks for nothing.

The container has no keyring: `gh` keeps the token in plain text in `~/.config/gh/hosts.yml` (in the volume). Before
leaving the computer: `gh auth logout` and delete the token on GitHub.

## A Windows computer without WSL and Docker

Needs administrator rights and virtualization enabled in the BIOS (usually on).

1. **WSL** – PowerShell as administrator, then restart:

   ```powershell
   wsl --install
   ```

   Ubuntu opens and asks for a user name and a password.

2. **Docker Engine in WSL** – in the Ubuntu terminal:

   ```bash
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER
   ```

   Close Ubuntu, `wsl --shutdown` in PowerShell, open Ubuntu again; `docker run hello-world` must work. If Docker does not
   start: `[boot]` / `systemd=true` in `/etc/wsl.conf`, then `wsl --shutdown` again.
   Alternative: Docker Desktop for Windows with the WSL 2 backend – easier to install, but not free for every
   organization (check the license).

3. **VS Code for Windows** with the extensions **WSL** and **Dev Containers**.

4. **Git** – in the Ubuntu terminal:

   ```bash
   git config --global user.name "<name>"
   git config --global user.email "<email of the GitHub account>"
   ```

5. **Access** – one of the two ways in "Git access" above:
   - SSH: a key of its own for this computer (`ssh-keygen -t ed25519`, `cat ~/.ssh/id_ed25519.pub` → GitHub, Settings
     → SSH and GPG keys), and the agent in `~/.bashrc`.
   - Token: nothing to do in WSL, the token is entered in the container (step 8).

6. **Clone** into the file system of WSL – not to `C:\`, where file access is very slow:

   ```bash
   mkdir -p ~/source/schaffbar && cd ~/source/schaffbar
   git clone git@github.com:schaffbar/kassensystem-software.git        # SSH
   # git clone https://github.com/schaffbar/kassensystem-software.git  # token
   cd kassensystem-software
   cp infrastructure/.env.example infrastructure/.env                  # set a password
   ```

7. **Open** – `code .` in the Ubuntu terminal opens VS Code on Windows, connected to WSL; then "Dev Containers: Reopen in
   Container". The first build takes a few minutes.

8. **Once in the terminal of the container** – `gh auth login` (SSH or token, see above), `claude` and
   `claude mcp add playwright …` as in "Start", step 4.

9. Optional – the running application with example data:

   ```bash
   cd infrastructure && docker compose up -d --build
   node ../schaffbar-backend/core-pos/data/seed.mjs
   ```

## A Mac with Docker and VS Code

"Start" above, plus:

1. **Port 5000** – since macOS Monterey the AirPlay Receiver listens on port 5000: `docker compose up` fails for the
   backend ("address already in use"), and the portal calls `127.0.0.1:5000` and reaches AirPlay instead of the
   backend. Turn it off: System Settings → General → AirDrop & Handoff → **AirPlay Receiver**.
2. **SSH** – macOS starts the SSH agent itself, the line in `~/.bashrc` is not needed. Once:

   ```bash
   ssh-add --apple-use-keychain ~/.ssh/id_ed25519
   ```

   The token works as described in "Git access".
3. **Memory** – Maven, the Angular build, Testcontainers and Chromium at the same time need room: Docker Desktop →
   Settings → Resources, at least 6–8 GB.
4. **Where to clone** – anywhere below `/Users/…`. Docker Desktop shares it by default, so `docker compose` inside the
   container finds `infrastructure/database/init.sql`.
5. If git in the container reports `'credential-osxkeychain' is not a git command`: the `~/.gitconfig` of the Mac was
   copied with its `credential.helper`. Only a warning – the login of `gh` takes over.

Not yet tried on Apple silicon (arm64). All images (Ubuntu, Postgres, Python of the Shelly mock) and tools (Java 25,
Node, Chromium for Playwright) are published for arm64.

## What works

- `mvn test` – Testcontainers starts its PostgreSQL on the Docker of the host.
- `npm run check`, `ng serve` in `schaffbar-portal/` – port 4200 is forwarded to the host.
- `docker compose up` in `infrastructure/` – runs on the Docker of the host, as without the container.
- Postgres of `infrastructure/` from the container: `host.docker.internal:5432`.

## Not yet

- The backend started inside the container (IDE, `mvn spring-boot:run`) does not reach the Shelly mocks
  (`172.28.10.x`): the container is not in the network `shelly`. Next step: join the compose network.
- Not tried in GitHub Codespaces, nor on a Mac.
