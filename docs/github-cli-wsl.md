# GitHub CLI in WSL

So that an agent can create, read and label the issues of `schaffbar/kassensystem-software`, the GitHub CLI `gh` runs
in WSL and is logged in there. All commands in the **WSL terminal**, not in Windows: a login of `gh.exe` in PowerShell
does not count for WSL, which keeps its own in `~/.config/gh/hosts.yml`.

## 1. Install

```bash
sudo apt install gh
gh --version
```

## 2. Log in

```bash
# optional: lets gh open the Windows browser – WSL has no xdg-open of its own
export BROWSER="/mnt/c/Windows/explorer.exe"

gh auth login --hostname github.com --git-protocol ssh --web
```

1. `gh` shows a one-time code (`XXXX-XXXX`) – copy it.
2. Open https://github.com/login/device in the Windows browser (by hand if no browser opened), enter the code and
   confirm.
3. Leave the terminal open and press nothing until `gh` reports "Logged in as …".

SSH as the protocol, because `origin` is an SSH remote (`git@github.com:…`).

## 3. Check

```bash
gh auth status                                       # account, protocol ssh, scopes incl. repo
gh repo view schaffbar/kassensystem-software --json nameWithOwner,hasIssuesEnabled,viewerPermission
```

Creating issues needs at least `WRITE` (`viewerPermission`).

## Troubleshooting

| Message | Cause and fix |
| --- | --- |
| `Failed opening a web browser … xdg-open,x-www-browser,www-browser,wslview: executable file not found` | WSL has no browser opener – open the URL by hand, or set `BROWSER` as above |
| `failed to authenticate via web browser: Too many requests … (slow_down)` | too many attempts in a short time – wait one or two minutes, then log in again and don't press anything while `gh` waits |
| `You are not logged into any GitHub hosts` although you logged in | logged in in Windows or as another user – log in again in the WSL terminal |

## Alternative: token

If the browser login does not work:

1. GitHub → Settings → Developer settings → Personal access tokens:
   - fine-grained: access to `schaffbar/kassensystem-software`, Issues "Read and write", Metadata "Read";
   - or classic: scope `repo`.
2. Log in with it – paste the token, finish with Ctrl+D:

   ```bash
   gh auth login --with-token
   ```

The token is stored in `~/.config/gh/hosts.yml`, never in the repository.
