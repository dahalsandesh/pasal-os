# GitHub Branch Protection & PR Checklist Lock Setup

To lock `staging` and `main` cleanly against unreviewed or messy direct pushes once your first baseline is in place:

## 1. Enable Repository Rulesets on GitHub

Open **`Settings -> Rules -> Rulesets -> New branch ruleset`**:

1. **Ruleset Name:** `Protect Main & Staging`
2. **Enforcement Status:** `Active`
3. **Target Branches:** Add `main` and `staging`
4. **Rules to Enable:**
   - [x] **Restrict deletions**
   - [x] **Block force pushes**
   - [x] **Require a pull request before merging**
     - Required approvals: `1` (or `0` when working solo so **your own PR review checklist + CI gate** acts as the lock!)
     - Dismiss stale pull request approvals when new commits are pushed: `ON`
   - [x] **Require status checks to pass before merging**
     - Add required checks:
       - `PR Review Checklist Gate`
       - `Backend Tests & Lint`
       - `Frontend Lint, Typecheck & Build`
       - `Android Mobile Tests & Build`
       - `Docker Compose Validation`

## 2. How the PR Review Checklist Unlock Works

1. Open a PR from `develop` -> `staging` (or `staging` -> `main`).
2. GitHub pre-fills [`.github/PULL_REQUEST_TEMPLATE.md`](../.github/PULL_REQUEST_TEMPLATE.md) with `- [ ]` review checkboxes.
3. Initially, **`PR Review Checklist Gate` intentionally fails** (`Waiting for checklist review...`) so the PR cannot accidentally be merged early.
4. Once you review the diff and check every box (`- [x]`), GitHub immediately triggers the `pull_request` (`edited`) workflow, turns `PR Review Checklist Gate` **green**, and unlocks merge!
