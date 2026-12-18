# Cheat-sheet · Git

Commands grouped by task. The model behind them (snapshots, branches as pointers, `HEAD`, safe vs
destructive undo) is in [03 · Git and GitHub](../01-foundations/03-git-and-github.md).

**Legend:** ⚠️ = rewrites or discards work; read twice before pressing Enter. Everything else is safe:
it only reads, or it adds history.

## Look around (always safe)

| Command | What it tells you |
|---|---|
| `git status` | Branch, staged vs unstaged changes, untracked files. Run it before and after everything. |
| `git diff` | Unstaged changes (working tree vs staging area) |
| `git diff --staged` | What the next commit will contain |
| `git diff main...feature/x` | What a branch changed since it left `main` |
| `git log --oneline --graph --decorate -20` | The history graph with branch and tag labels |
| `git log --first-parent --oneline main` | Just the merges on `main`: this repo's release list |
| `git log -p -- path/to/file` | Every change to one file, with diffs |
| `git log -S "someText"` | Commits that added or removed that text ("when did this appear?") |
| `git blame path/to/file` | Who last changed each line, and in which commit (VS Code shows this inline too) |
| `git show <commit or tag>` | One commit's message and diff; `--no-patch` for just the header |
| `git branch -a` · `git tag -n1` · `git tag --sort=-v:refname` | Branches (local + remote) · tags with messages · tags newest-version first |
| `git remote -v` | Where `origin` points |
| `git worktree list` | Extra checkouts of this repo (here: `.worktrees/v2`) |
| `git ls-files --eol` | Line endings per file (index vs working tree) |
| `git reflog` | Every place `HEAD` has been: the undo log for "lost" commits |

## Branches

| Command | What it does |
|---|---|
| `git switch -c learn/topic` | Create a branch at the current commit and switch to it |
| `git switch main` | Switch branches (uncommitted changes come along if they don't conflict) |
| `git switch --detach v2.9.0` | Look at an old release without being on a branch |
| `git branch -d learn/topic` | Delete a branch, but only if it's merged (safe) |
| ⚠️ `git branch -D learn/topic` | Delete a branch even if its commits exist nowhere else (recoverable via reflog for a while) |
| `git merge --no-ff feature/x` | Merge with a merge commit, always (this repo's style) |
| `git merge --abort` | Back out of a merge that hit conflicts |

## Make commits

| Command | What it does |
|---|---|
| `git add path/to/file` | Stage one file. Prefer named paths over `git add .` |
| `git add -p path/to/file` | Stage hunk by hunk (answer y/n per change) |
| `git restore --staged path/to/file` | Unstage (keeps your edits) |
| `git commit -m "Summary" -m "Details"` | Commit; each `-m` is a paragraph |
| `git commit --amend` | Replace the last commit (message or content). ⚠️ once pushed |
| `git stash push -m "wip"` / `git stash pop` | Park uncommitted work and bring it back |

## Undo

| Command | What it does |
|---|---|
| `git revert <commit>` | New commit that inverts an old one. The safe undo for shared history. |
| `git revert -m 1 <merge-commit>` | Undo a whole merged feature (keep parent 1, i.e. `main`'s side) |
| ⚠️ `git restore path/to/file` | Discard uncommitted edits to a file. **Not recoverable.** |
| ⚠️ `git restore .` | Discard all uncommitted edits to tracked files. Doesn't touch untracked (new) files. |
| ⚠️ `git clean -n` then `git clean -f` | List, then delete untracked files. `-n` is the dry run: always do it first. |
| `git reset --soft HEAD~1` | Un-commit the last commit, keep its changes staged |
| ⚠️ `git reset --hard <commit>` | Move the branch and overwrite the working tree. Uncommitted work is gone; commits survive in `git reflog`. |
| `git switch -c rescue <id-from-reflog>` | Recover a "lost" commit onto a new branch |

## Remotes

| Command | What it does |
|---|---|
| `git fetch origin` | Download new commits and update `origin/*`. Changes nothing of yours. |
| `git pull --ff-only origin main` | Update `main` only if it's a straight fast-forward; stops instead of making a surprise merge |
| `git push origin feature/x` | Publish a branch |
| `git push origin vX.Y.Z` | Publish one tag (tags aren't pushed by default) |
| ⚠️ `git push --force-with-lease` | Overwrite the remote branch, but only if nobody pushed since you fetched. Never on `main`. |
| ⚠️ `git push --force` | Overwrite the remote branch unconditionally. Avoid. |

## Tags

| Command | What it does |
|---|---|
| `git tag -a v1.2.0 -m "v1.2.0: summary"` | Annotated tag (an object with tagger, date, message): use for releases |
| `git tag practice-1` | Lightweight tag (just a name for a commit) |
| `git tag -d practice-1` | Delete a local tag |
| ⚠️ `git push origin :refs/tags/v1.2.0` | Delete a pushed tag. Don't move or reuse release tags; make a new version instead. |

## This repo's release flow

From the "How we work" section of `CLAUDE.md`. The owner runs this after testing a feature branch;
you don't need it for the course labs, which never push or deploy.

```powershell
git switch -c feature/x main                       # one feature per branch
# ...work, commit on the branch, push the branch, test...
git checkout main
git pull --ff-only origin main                     # stop if main diverged
git merge --no-ff -m "Merge feature/x: summary (vX.Y.Z)" -m "Co-Authored-By: ..." feature/x
git tag -a vX.Y.Z -m "vX.Y.Z: summary"             # marks exactly what gets deployed
npx wrangler whoami                                # refresh the Cloudflare login
npm run deploy                                     # check -> build -> migrate -> deploy
# verify the live site, then publish main and the tag together:
git push origin main
git push origin vX.Y.Z
```

The version is bumped in four places before merging: `package.json`, `package-lock.json` (two spots) and
`VERSION` in `worker/game/api.ts`. Code rollback of the live site is `npm run rollback` (Cloudflare's
deployment history), not Git.

## Course lab rules

- Practice branch: `git switch -c learn/<topic>` from `main`. Never commit to `main`, never push, never
  deploy.
- Stage only the files you created: `git add <path>`.
- Clean up: delete new files you made, `git restore .` (uncommitted edits), `git switch main`,
  `git branch -D learn/<topic>`.

## Never commit

`.dev.vars`, `.env`, `*.xlsx`, `backups/`, or any personal health data. They're in `.gitignore`, but a
`git add -f` overrides that. If a secret is ever pushed, rotate it: deleting it later doesn't remove it
from history or other clones.

## Windows notes

- Git commands are the same in PowerShell and Git Bash, with one trap: PowerShell treats `@{...}` as
  its own syntax, so reflog references must be quoted there: `git reset --hard 'HEAD@{1}'`. Unquoted,
  Git answers `fatal: Needed a single revision`.
- Line endings are fixed by the repo's `.gitattributes` (`* text=auto eol=lf`), so leave your global
  `core.autocrlf` as it is.

## Official references

- [Pro Git book](https://git-scm.com/book/en/v2) (free, by Git's maintainers)
- [Git reference manual](https://git-scm.com/docs)
- [GitHub Docs: Git cheat sheet and basics](https://docs.github.com/en/get-started/git-basics)
