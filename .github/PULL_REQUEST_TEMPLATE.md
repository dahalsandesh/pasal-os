## Summary

<!-- Describe what this PR adds or fixes cleanly -->

## Branch Target & Scope Check

- **Modules touched:** (`backend` / `frontend` / `mobile` / `infra` / `docs`)
- **Database migrations included?** (`Yes` / `No`)

## Mandatory Pre-Merge Review Checklist

> **Automated Gate:** Every checkbox below MUST be ticked (`- [x]`) after review before **`PR Review Checklist Gate`** unlocks merging.

- [ ] Code changes respect module boundaries and file length guidelines (`<= 300` lines, readable comments)
- [ ] Tenant isolation (`storeId`), RBAC permissions, and atomic transactions verified for touched endpoints
- [ ] All relevant automated tests, linters, typechecks, and production builds pass locally and in CI
- [ ] Reviewed diff carefully and verified no secrets, hardcoded credentials, or temporary debug code remain
