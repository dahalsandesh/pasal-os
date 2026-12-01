# Contributing to PasalOS

## Branching & Release Workflow

```text
feature/<topic>  ──▶  PR (CI + Checklist)  ──▶  develop
                                                 │
                                                 ▼  (Integration PR)
                                               staging
                                                 │
                                                 ▼  (Release PR + Tick Checklist)
                                                main  ──▶  tag vX.Y.Z (Auto APK Release)
```

- **`develop`**: Active integration branch for day-to-day features and experiments.
- **`staging`**: Pre-release verification branch. Protected — merge only via PR.
- **`main`**: Production-ready baseline and release tags (`v1.0.0`, ...). Protected — merge only via PR.

## Pull Request Rules & Checklist Lock

Every PR uses [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md):
1. Title must follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `ci:`).
2. The **PR Review Checklist Gate** workflow automatically **blocks merging** while any `- [ ]` box remains unticked. Once the reviewer verifies changes and ticks every box (`- [x]`), GitHub Actions re-runs on the `edited` event and unlocks the PR.
3. All CI jobs (`backend`, `frontend`, `mobile`, `docker`) must pass cleanly.

## Local Quality Commands

```bash
# Backend (with PostgreSQL running)
cd backend && npm run lint && npm run typecheck && npm test

# Frontend
cd frontend && npm run lint && npm run typecheck && npm test && npm run build

# Mobile Android
cd mobile && ./gradlew testDebugUnitTest assembleDebug

# Infrastructure
docker compose config
```
