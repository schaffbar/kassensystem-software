# Git

## Move parts of a branch to a new repository

### Phase 1: Prepare a temporary clone

Clone `kassensystem` into a temporary directory (branch `piotr`):

```bash
git clone --branch piotr /Users/krantzp/source/private/kassensystem /tmp/kassensystem-migrate
```

Install `git-filter-repo` (if not present):

```bash
brew install git-filter-repo
```

### Phase 2: Filter the history

Keep only the wanted paths — all other commits/files are removed:

```bash
cd /tmp/kassensystem-migrate
git filter-repo \
  --path schaffbar-backend/ \
  --path schaffbar-portal/ \
  --path deployment.md \
  --path interfaces.md \
  --path use-cases.md \
  --path workshop-usage.md
```

Commits that touched _only_ hardware files are dropped automatically.

### Phase 3: Merge into kassensystem-software

Add the filtered clone as a remote:

```bash
cd /Users/krantzp/source/private/kassensystem-software
git remote add migration /tmp/kassensystem-migrate
git fetch migration
```

Merge with `--allow-unrelated-histories` (the repo roots differ):

```bash
git merge migration/piotr --allow-unrelated-histories
```

Remove the temporary remote:

```bash
git remote remove migration
```

### Phase 4: Clean up

Delete the temporary clone: `rm -rf /tmp/kassensystem-migrate`
Push: `git push origin main`

### Verification

1. After filter-repo: `git log --oneline` in the temp clone → only relevant commits present
2. After the merge: `git log --oneline` in kassensystem-software → the history is complete
3. `ls` shows schaffbar-backend, schaffbar-portal and the doc files
4. No hardware files present: `find . -path './platine*' -o -path './ArduinoIDE*'` → empty

### Decisions

- timeMachine is **not** migrated
- Commits that only touched excluded files are dropped (intended)
- The original repo `kassensystem` stays completely unchanged
- The directory structure stays identical
