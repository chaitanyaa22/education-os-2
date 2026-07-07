---
name: release
description: Run the Sahayak release pipeline — full regression, security pass, changelog, version tag — ending at Gate 3 (founder approves production deploy). Use when the founder wants to ship accumulated features to staging→production, e.g. "/release".
---

# /release — Gate 3 pipeline

1. **Freeze check:** no feature branches mid-pipeline (ask founder to finish or explicitly exclude).
2. **Full regression:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` + complete Playwright
   suite including the modules-disabled pass and permissions deny-suite. Any red stops the release.
3. **Security pass:** run `/security-review`; re-run tenant-isolation suite; check dependency audit
   (`pnpm audit --prod`); verify no secrets in diff since last release; DPDP checklist items for any
   new data surfaces.
4. **Safety check:** if student/parent-facing AI changed since last release, confirm the
   safety-reviewer record in `docs/research/SAFETY_REDTEAM.md` covers those changes (re-run if not).
5. **Changelog & version:** update `CHANGELOG.md` (founder-readable: what pilots will notice),
   bump version, tag `v<version>` (annotated).
6. **Staging soak:** deploy to staging, run the e2e suite against staging, walk the demo-institution
   pitch path yourself, screenshot key screens.
7. **GATE 3:** present to founder — changelog, regression/security/safety results, staging screenshots,
   rollback plan (previous tag + migration reversibility note). Ask approval via AskUserQuestion.
8. On approval: deploy production, verify health checks + one smoke flow, announce in CHANGELOG with
   deploy timestamp. On any post-deploy incident: roll back first, diagnose second.
