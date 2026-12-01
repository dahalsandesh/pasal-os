## Summary — What Changed (For QA / PM Review)

<!-- Briefly summarize user-facing behavior or deployment changes in this PR -->

## QA Verification Scope

- **Areas impacted:** <!-- e.g. Web POS / Inventory / Android Scanner / Backend API / Cloud Deploy -->
- **Manual QA tested by / URL:** <!-- e.g. Tested on local Docker / Staging / Cloudflare Preview -->
- **Environment / Secrets impact:** <!-- None, or list new Render / Cloudflare / GitHub env vars required -->

## Mandatory QA / PM Sign-Off Checklist

> **Release Gate:** Automated code lint, unit/integration tests, builds, and CodeQL security scans are verified by CI. Review the PR summary & QA notes above, then tick all 4 boxes (`- [x]`) to unlock merge.

- [ ] **Scope & Summary Verified:** Changes match what is requested for this release milestone (`develop` / `staging` / `main`)
- [ ] **UI / Functional Sanity Checked:** Key shopkeeper flows behave cleanly in staging/preview (or verified via CI reports for infra/docs PRs)
- [ ] **Environment & Secrets Ready:** Any required Aiven DB, Render Docker, or Cloudflare variables/secrets are noted and safe
- [ ] **Release Approval:** Ready to promote and merge into target branch (`staging` or `main`)
