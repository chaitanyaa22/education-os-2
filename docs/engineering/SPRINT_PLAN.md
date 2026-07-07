# Sahayak Sprint Plan v2 — Full HDOS Beta (24 weeks)

Supersedes v1 (Teacher-Copilot MVP) per MODULE_ROADMAP.md. Stack per CLAUDE.md.
Status: ⬜ todo · 🟡 in progress · ✅ done. Founder gates: G1 spec · G2 demo · G3 release.

## Phase 0 — Pipeline + scaffold (week 1) 🟡
- ✅ Foundation docs v2 (CLAUDE, DOMAIN_MODEL, PERMISSIONS, MODULE_CONTRACT, MODULE_ROADMAP,
  AGENT_PLATFORM_SPEC, SAFETY_POLICY draft, this file)
- ✅ `.claude/agents/` (product-spec, architect, implementer, code-reviewer, qa, safety-reviewer)
- ✅ `.claude/skills/` (/feature, /module, /release with G1/G2/G3 pauses)
- ✅ Pre-commit hook (lint+typecheck), `.github/workflows/ci.yml`
- ✅ pnpm monorepo: apps/web (Next.js PWA shell), services/api (NestJS), libs/{shared,hdg,ai-agents}
- ✅ infra/docker-compose.yml (postgres16) — ⚠ founder: install Docker Desktop (or local Postgres)
- 🟡 Prisma spine schema from DOMAIN_MODEL v2 written; migration + seed script blocked on a running
  Postgres (founder installs Docker Desktop, then `docker compose -f infra/docker-compose.yml up -d`
  and `corepack pnpm --filter api exec prisma migrate dev --name spine`)
- ✅ **Accept (partial):** builds green; hello web (:3000) + api (:4000/health) verified live.

## Phase 1 — Platform spine (weeks 2–4)
- ⬜ Auth (email/password+OTP, JWT), invite flows for all 5 roles
- ⬜ Tenancy middleware + RBAC guards + guardianship/assignment scoping (deny-tests per matrix cell)
- ⬜ Module registry + ModuleActivation + terminology layer (Class/Batch proof)
- ⬜ HDG core: DevelopmentEvent bus + dimension seed + timeline API
- ⬜ Onboarding: institution wizard, CSV import (students/classes/subjects), NCERT 6–8 chapter seed +
  coaching batch/test-cycle seed
- ⬜ Design system: tokens, shadcn base, mobile-first shell, PWA service worker (cache + offline reads)
- **Accept:** school AND coaching onboarded <30 min each on one deployment; cross-tenant test suite
  green; module toggle demo; observation queued offline syncs on reconnect.

## Phase 2 — teacher-copilot, deep (weeks 5–8) — one feature/week through /feature
- ⬜ Wk5 Lesson Generator (chapter-grounded, edit-first UX, PDF)
- ⬜ Wk6 Assessment Generator (school tests + coaching batch/mock tests, marking scheme, per-question regen)
- ⬜ Wk7 Observations (30-sec capture → dimensions → DevelopmentEvents) + marks entry/import + student timeline
- ⬜ Wk8 PTM prep + parent report drafts + approval workflow
- **Accept:** real grade-7 lesson & printable paper usable with <10 min edits (design-partner verdict);
  every artifact visible on the student timeline.

## Phase 3 — student-companion + parent-portal (weeks 9–12) ⚠ SAFETY-GATED
- ⬜ Wk9–10 Student: curriculum-grounded doubt chat (Socratic), study planner, reflections, own timeline
- ⬜ Wk10 Safeguarding config + escalation flow (blocking prerequisite)
- ⬜ Wk11 Red-team run per SAFETY_POLICY.md → founder signs → G2
- ⬜ Wk12 Parent: child timeline, approved reports, weekly digest, parent-guide chat
- **⚠ Demand gate (wk 12): 5 pilot commitments or pause.**

## Phase 4 — principal-intelligence + admin-office + demo mode (weeks 13–15)
- ⬜ Principal: engagement + development-dimension dashboards, rule-based at-risk flags, ask-the-graph
- ⬜ Admin: announcements, timetable-lite, records
- ⬜ **Demo institution with 1 year synthetic data + role-switcher walkthrough** (the sales weapon)
- **Accept:** founder runs full 6-surface pitch from one login in <15 minutes.

## Phase 5 — voice + hardening (weeks 16–17)
- ⬜ Voice on student/parent/teacher agents (Hinglish tested); PWA offline pass on low-end Android +
  throttled 3G; performance; empty states; `/security-review`; DPDP checklist; backups; Sentry
- **Accept:** voice demo on phone hotspot; throttled-network walkthrough clean.

## Phase 6 — pilots (weeks 18–24)
- ⬜ Deploy production; onboard 3–5 institutions (≥1 school, ≥1 coaching); train staff
- ⬜ Weekly: usage review, top-3 frictions fixed, module-level metrics
- **Beta success:** per MODULE_ROADMAP.md definition.

## Founder track (parallel, non-negotiable)
- Wks 1–12: 2–3 institution conversations/week → `docs/research/CUSTOMER_RESEARCH.md`
- Wk 2: Anthropic API key ($150–300/mo) · Wk 1: Docker Desktop install · Wk 4+: hosting ($50–100/mo)
- Wks 5–12: pilot outreach → 5 commitments · Wk 13+: pilot ops + design partners weekly
