# 03 · Git and GitHub

> **Time:** ~2–3 h · **Before this:** [00 · Setup and orientation](00-setup-and-orientation.md); keep the
> [Git cheat-sheet](../cheatsheets/git.md) open · **You'll be able to:** explain what a commit, branch,
> tag and `HEAD` really are; read this repo's history graph; follow its branch → merge → tag release flow;
> undo mistakes with the safe command instead of the destructive one.

## Why this matters

Git is the safety net under everything you build: code, notebooks, prompts, eval sets, infrastructure
config. With AI agents writing more of the code, it matters *more*, not less: an agent's work arrives as
a diff on a branch, and your job is to review it, keep it or throw it away cheaply. People who fear Git
avoid branches and commit huge blobs; people who understand the model branch freely, because almost
nothing in Git is truly lost.

## Concepts

### The mental model: snapshots in a graph

```
          feature/ema-planner
                 |
        e3ea278 (o)                       o = a commit: a full snapshot of the project,
               /    \                         its parent pointer(s), author, message
  55f6b9e (o)-------(o) 6fc2525  <- main   tag v2.10.0 points here (never moves)
                            ^
                           HEAD  (= "where you are": usually a branch name)
```

- A **commit** is a snapshot of every tracked file (not a diff; Git computes diffs on demand), with a
  pointer to its parent(s). Its id (`6fc2525…`) is a hash of all that, so history can't be silently
  edited.
- The commits form a **DAG** (directed acyclic graph). A merge commit has two parents.
- A **branch** is just a movable label pointing at one commit. Committing moves the label forward.
  Creating a branch costs 41 bytes, which is why "one branch per feature" is cheap.
- A **tag** is a label that never moves. An **annotated** tag (`git tag -a`) is a small object with its
  own message, author and date; a **lightweight** tag is a bare pointer.
- **`HEAD`** says which branch (or commit) you have checked out.
- A **remote** (`origin`) is another copy of the repository, for example on GitHub. `origin/main` is your
  local memory of where `main` was on the remote when you last fetched.

### The three places your work lives

```
working tree  --git add-->  staging area (index)  --git commit-->  repository (.git)
     ^                                                                  |
     +------------------- git restore / git switch ---------------------+
```

`git status` tells you what's in each. `git diff` = working tree vs staging; `git diff --staged` =
staging vs last commit. Stage **named files** (`git add path/to/file`), not `git add .`, so nothing you
didn't mean (a scratch file, someone else's half-finished change) sneaks into a commit.

### Undoing things: safe vs destructive

| Situation | Safe | Destructive (rewrites or discards) |
|---|---|---|
| Throw away uncommitted edits to a file | `git restore <file>` (irreversible for those edits) | — |
| Unstage a file | `git restore --staged <file>` | — |
| Undo a commit that's already shared | `git revert <commit>`: a *new* commit that inverts it | `git reset --hard <commit>` then force-push: rewrites shared history |
| Fix your last, unpushed commit | `git commit --amend` | (same thing once pushed: needs force-push) |
| "I lost a commit" | `git reflog`, then `git switch -c rescue <id>` | — |

Rule: **never rewrite history that someone else may have**, which on this repo means anything pushed to
`origin`. `revert` adds history; `reset --hard` deletes it from the branch (it stays reachable through
`git reflog` for about 90 days, which is your undo button).

### Ignoring files, and secrets

[.gitignore](../../.gitignore) lists what Git must never track:

```
node_modules/
dist/
.wrangler/
.dev.vars
# Personal legacy spreadsheets & backups never go into git
*.xlsx
backups/
.env
```

Generated folders (rebuildable), local databases, and **secrets and personal data**. `.dev.vars` holds
local secrets; the `.xlsx` files and `backups/` hold the owner's personal records. Two facts to
remember: `.gitignore` only affects *untracked* files (a file already committed stays tracked), and a
secret that was ever committed and pushed must be treated as leaked: rotate it, because removing it
later doesn't remove it from history or from other people's clones.

### Line endings on Windows

Windows editors traditionally end lines with CRLF, Linux and macOS with LF. Mixed endings make every line
of a file look changed in a diff. [.gitattributes](../../.gitattributes) settles it for this repo:

```
* text=auto eol=lf
*.png binary
*.woff2 binary
```

"Git decides what's text; store text with LF and check it out with LF, on every machine", plus "never
touch the bytes of images and fonts". This overrides each developer's own `core.autocrlf` setting, which
is the point: the rule travels with the repo, not with whoever happens to clone it.

### Pull requests and code review

A **pull request (PR)** is a GitHub page that proposes merging one branch into another: it shows the diff,
runs automated checks (CI) and collects review comments before anything reaches `main`. Branch protection
can *require* a passing CI run and an approval. This repo doesn't use PRs yet (one developer and an AI
assistant, working branch by branch). Automated checks come back in
[13 · Testing strategy](../05-devops/13-testing-strategy.md) and
[14 · Build, deploy, operate](../05-devops/14-build-deploy-operate.md).

## Tour: where this lives in AP Life Quest

1. **The history graph.** In a terminal at the repo root:

   ```powershell
   git log --oneline --graph --decorate -12
   ```

   You'll see a ladder: each release is a short side branch (`feature/ema-planner`,
   `feature/chinese-pet-chat`, `fix/camp-polish`) joined back to `main` by a merge commit such as
   `Merge feature/ema-planner: 30-day EMA planner and your own EMA bands (v2.10.0)`, with a tag on the
   merge. Earlier, `v2.5.0` shows a branch merged into a feature branch before *that* was merged to
   `main`: nested work, still readable.

2. **The tags.** `git tag -n1` lists them with their messages. Plain `git tag` sorts as text (`v2.10.0`
   before `v2.2.0`); `git tag --sort=-v:refname` sorts by version, newest first. They run `v1.0.0`,
   `v2.1.0` … `v2.11.0`; v2.0 itself was merged as `Merge branch 'v2'` without a tag. `git show v2.11.0
   --no-patch` shows that it's an **annotated** tag (`tag v2.11.0`, a tagger, a message) pointing at the
   merge commit.

3. **The release flow** (from the "How we work" section of `CLAUDE.md`):

   ```
   git switch -c feature/x main      # 1. one branch per feature
   ...commit on the branch, push the branch, the owner tests it...
   git checkout main && git pull --ff-only origin main
   git merge --no-ff -m "Merge feature/x: summary (vX.Y.Z)" feature/x
   git tag -a vX.Y.Z -m "vX.Y.Z: summary"
   npm run deploy                    # 2. deploy what was just tagged
   git push origin main && git push origin vX.Y.Z
   ```

   Why each piece:
   - `pull --ff-only` refuses to create a surprise merge if the local `main` and the remote's have
     diverged; it stops and makes you look.
   - `merge --no-ff` always creates a merge commit, even when Git could just slide `main` forward. One
     merge commit per feature means `git log --first-parent main` reads as a release list, and
     `git revert -m 1 <merge>` can undo a whole feature in one step.
   - The **annotated tag** records exactly which commit was deployed as vX.Y.Z. To rebuild or inspect an
     old release: `git switch --detach v2.9.0`. (Rolling back the *live* site uses Cloudflare's own
     versions, `npm run rollback`; see [14 · Build, deploy, operate](../05-devops/14-build-deploy-operate.md).)
   - Deploy before push, then push `main` and the tag together, so the remote never shows a release that
     isn't live.

4. **Worktrees.** `git worktree list` shows a second checkout in `.worktrees/v2` (git-ignored). A
   worktree is another working folder attached to the same repository, so two branches can be checked
   out at once without stashing. Don't touch that folder; just know what it is.

5. **Line endings, observed.** `git ls-files --eol` shows, per file, the ending in the index (`i/lf`) and
   in your working tree (`w/lf` or `w/crlf`). A couple of files may show `w/crlf`; the index still says
   `i/lf`, so Git normalises them on commit and `git status` stays clean.

## Lab: branch, commit, tag, revert, recover (~40 min)

**Goal:** practise the whole lifecycle on a throwaway branch, including undoing a commit safely and
recovering a "lost" one.

**Rules:** practice branch only; never commit to `main`; never `git push`. Run `git status` first. If it
lists modified files (yours or someone else's work in progress), leave them alone: `git switch` carries
them along untouched, and you'll only ever `git add` the one practice file.

1. **Branch:**

   ```powershell
   git status
   git switch -c learn/git
   ```

2. **First commit.** In VS Code, create `learn/playground/notes.txt` with one line, e.g.
   `Mochi likes salad.` (Create it in VS Code rather than with PowerShell's `>`, which in Windows
   PowerShell 5.1 writes UTF-16 by default and makes Git treat the file as binary.) Then:

   ```powershell
   git status
   git add learn/playground/notes.txt
   git commit -m "Practice: first note"
   ```

3. **Second commit.** Add a second line (`Mochi naps after lunch.`), save, and look before you stage:

   ```powershell
   git diff
   git add learn/playground/notes.txt
   git diff --staged
   git commit -m "Practice: second note"
   ```

4. **Look at the graph and tag it:**

   ```powershell
   git log --oneline --graph --decorate -4
   git tag practice-1
   git cat-file -t practice-1        # what kind of object is this tag?
   ```

5. **Undo the second commit, safely:**

   ```powershell
   git revert HEAD --no-edit
   git log --oneline --decorate -4
   Get-Content learn/playground/notes.txt
   ```

6. **The danger zone, on purpose** (only on this branch): throw away the revert commit, then get it back.

   ```powershell
   git reset --hard HEAD~1           # DESTRUCTIVE: moves the branch back one commit
   git log --oneline -3              # the revert is gone from the branch...
   git reflog -5                     # ...but not from the reflog
   git reset --hard 'HEAD@{1}'       # back to where HEAD was one move ago (quotes: see below)
   git log --oneline -3
   ```

   The quotes matter in PowerShell: unquoted, `@{...}` is parsed as PowerShell syntax and Git replies
   `fatal: Needed a single revision`. Git Bash doesn't need them.

7. **Clean up:**

   ```powershell
   git switch main
   git branch -d learn/git           # read the message
   git branch -D learn/git
   git tag -d practice-1
   git status
   ```

**You're done when** you can explain the output of every command above, `learn/playground/` has vanished
after switching to `main`, and `git branch` and `git tag -l "practice*"` show no trace of the exercise.

<details><summary>Solution</summary>

- Step 1: `Switched to a new branch 'learn/git'`. The new branch label points at the same commit as `main`.
- Step 3: `git diff` shows `+Mochi naps after lunch.` before staging; after `git add`, `git diff` is empty
  and `git diff --staged` shows it.
- Step 4: two new commits on top of `main`'s, `(HEAD -> learn/git)` on the newest. `git cat-file -t
  practice-1` prints `commit`: a lightweight tag is just a name for a commit (`git cat-file -t v2.11.0`
  prints `tag`, because annotated tags are objects of their own).
- Step 5: a third commit, `Revert "Practice: second note"`; the tag still points at "second note"; the
  file is back to one line. History grew, nothing was erased: that's what makes `revert` safe on shared
  branches.
- Step 6: after `reset --hard HEAD~1` the revert commit is gone from `git log`, and the file has two lines
  again. `git reflog` lists every move of `HEAD` (`HEAD@{0}: reset: moving to HEAD~1`,
  `HEAD@{1}: revert: Revert "Practice: second note"`, …), so `reset --hard 'HEAD@{1}'` restores it.
- Step 7: `git branch -d` refuses with `error: the branch 'learn/git' is not fully merged`, a safety
  check because its commits exist nowhere else. `-D` deletes anyway. The commits are still in the
  reflog for a while, then Git garbage-collects them. `learn/playground/notes.txt` was only ever
  committed on the branch, so it disappeared when you switched to `main`.
</details>

**Clean up:** step 7 is the clean-up. If anything is left over: `git restore .` (uncommitted edits to
tracked files), `git switch main`, `git branch -D learn/git`, `git tag -d practice-1`, and delete
`learn/playground/` if it still exists.

## Transfer it: beyond this app

- **Notebooks.** `.ipynb` files are JSON with outputs and execution counts baked in, so diffs are noise.
  Strip outputs on commit (nbstripout as a Git filter or pre-commit hook), or pair notebooks with plain
  `.py` files (Jupytext) so reviews show code, not base64 images.
- **Data and models don't belong in Git**, but their *versions* do. DVC (or LakeFS, or a model registry
  such as MLflow's) stores large files elsewhere and commits a small pointer file, so a Git tag pins code
  + data + model together. That's exactly the "tag = what was deployed" idea from this repo.
- **Small, reviewable diffs** matter even more when an AI agent writes code: one branch per task, a
  clear commit message, and a diff short enough to actually read. If an agent's change is too big to
  review, ask for it in smaller commits, or throw the branch away (cheap!) and re-scope.
- **Same flow, bigger teams.** Branch → PR → CI → review → merge → tag → deploy is the standard trunk-based
  workflow at most companies; GitHub Actions, GitLab CI and Azure DevOps all hang off the same events.
  Semantic versioning tags (`vMAJOR.MINOR.PATCH`) tell users what kind of change to expect.
- **Secrets hygiene carries over unchanged:** `.env` and credentials in `.gitignore` from day one,
  secret scanning on the remote, and rotation (not deletion) when something leaks. API keys for LLM
  providers are the most commonly leaked secret type in AI projects.

## Check your understanding

1. A branch "contains" five commits. What does deleting the branch actually delete?
2. You pushed a commit to `main` that broke something. Revert or reset? Why?
3. Why does this repo use `--no-ff` for feature merges and annotated tags for releases?
4. You accidentally committed `.dev.vars` on a branch but haven't pushed. What do you do? What if you had
   pushed?
5. What does `* text=auto eol=lf` in `.gitattributes` protect against?

<details><summary>Answers</summary>

1. Only the label. The commits remain in the object database (reachable via `git reflog` for a while)
   and are garbage-collected later if nothing points to them.
2. `git revert`: it adds a new commit that undoes the change, so everyone else's history stays valid.
   `reset` + force-push rewrites shared history and breaks other clones.
3. `--no-ff` keeps one merge commit per feature, so the first-parent history of `main` is a clean list of
   releases and a whole feature can be reverted at once. Annotated tags record who tagged what, when and
   why, and mark exactly the commit that was deployed.
4. Unpushed, in your last commit: `git rm --cached .dev.vars`, then `git commit --amend`, and
   check `.gitignore` covers it. Pushed: treat every secret in it as leaked and rotate it; cleaning history
   afterwards is optional hygiene, not a fix.
5. CRLF/LF churn between Windows and other systems: files are stored and checked out with LF regardless
   of each person's Git settings, so diffs show only real changes.
</details>

## Go deeper

- [Pro Git, chapter 3: Git Branching](https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell) — the snapshot-and-pointer model, with diagrams.
- [Pro Git: Tagging](https://git-scm.com/book/en/v2/Git-Basics-Tagging) — annotated vs lightweight tags.
- [Pro Git: Undoing things](https://git-scm.com/book/en/v2/Git-Basics-Undoing-Things) — restore, amend, and their limits.
- [git-revert](https://git-scm.com/docs/git-revert) and [git-reset](https://git-scm.com/docs/git-reset) — the reference pages, including reverting merges (`-m 1`).
- [gitattributes](https://git-scm.com/docs/gitattributes) — `text`, `eol` and `binary` in full.
- [GitHub Docs: About pull requests](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests) — the review workflow this repo will grow into.
- [GitHub Docs: About secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning) — what GitHub catches if a key slips through.
- [Semantic Versioning](https://semver.org/) — what `v2.11.0` promises.
- [Martin Fowler: Patterns for Managing Source Code Branches](https://martinfowler.com/articles/branching-patterns.html) — feature branches vs trunk-based development, and their trade-offs.
- [DVC: Get started](https://dvc.org/doc/start) — versioning data and models alongside Git.

Next: [04 · Architecture overview](../02-architecture-backend/04-architecture-overview.md).
