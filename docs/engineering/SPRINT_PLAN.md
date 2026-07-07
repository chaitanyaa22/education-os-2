# Sahayak Sprint Plan — 12 weeks to pilot

Stack: Next.js + NestJS + PostgreSQL + Claude API (see CLAUDE.md). Status legend: ⬜ todo · 🟡 in progress · ✅ done

## Week 1 — Foundation docs + repo ✅→🟡
- ✅ Repo init, monorepo skeleton, PRD archive
- ✅ CLAUDE.md, MVP_LOCK.md, DOMAIN_MODEL.md, PERMISSIONS_MATRIX.md, SPRINT_PLAN.md
- ⬜ AI_PLATFORM_SPEC.md (prompt contracts + output schemas per copilot)
- ⬜ SCREEN_SPEC.md (~12 teacher screens, mobile-first)
- ⬜ pnpm workspace scaffold: `apps/web` (Next.js), `services/api` (NestJS), `libs/shared`
- ⬜ docker-compose (Postgres), Prisma init from DOMAIN_MODEL (this becomes the DB spec), CI (lint+test+build), .env.example
- **Accept:** `docker compose up` + `pnpm dev` serves a hello-world web+api talking to Postgres.

## Week 2 — Auth + tenancy
- ⬜ Email/password auth, JWT sessions, invite flow (ADMIN invites teachers)
- ⬜ Tenant scoping middleware + role guards per PERMISSIONS_MATRIX
- ⬜ Tenant-isolation test harness (two seeded schools, cross-access must 403)
- **Accept:** teacher from School A can never read School B data — proven by tests.

## Week 3 — School onboarding + core CRUD
- ⬜ School setup wizard; classes, subjects, teaching assignments
- ⬜ Student CSV/Excel import (real school formats; forgiving parser + preview screen)
- ⬜ NCERT grades 6–8 chapter seed data (all subjects available; content quality iterated later)
- ⬜ Web shell: login, nav, class list, student list (mobile-first)
- **Accept:** a new school fully onboarded with real class data in <30 minutes.

## Week 4 — AI platform core
- ⬜ Claude client, prompt template engine (versioned files), zod-validated JSON outputs, retry-once policy
- ⬜ AiGenerationLog (cost/latency/tokens), per-school daily budget cap
- ⬜ Content safety pass + PII-minimization in prompts (first names only)
- **Accept:** API call generates a schema-valid lesson plan for a real seeded chapter; log row written.

## Week 5 — Lesson Generator (first visible feature)
- ⬜ Flow: class → subject → chapter → options → generate → edit (rich editing UX) → approve → PDF export
- **Accept:** founder generates + prints a real grade-7 lesson plan usable in an actual class.

## Week 6 — Assessment Generator  ⚠ DEMAND GATE: 5 pilot LOIs due
- ⬜ Config (marks, duration, difficulty/type mix) → paper + marking scheme → per-question edit/regenerate → PDF
- **Accept:** a teacher-reviewer says the paper is usable with <10 min of edits.

## Week 7 — Student profiles + observation notes
- ⬜ Student profile + timeline; 30-second observation capture (phone); mark entry + CSV import
- **Accept:** capturing an observation takes ≤30s on a 375px screen, measured.

## Week 8 — PTM Generator + Parent Reports
- ⬜ PTM talking points from marks+observations; termly parent report drafts; approval workflow; PDF export
- **Accept:** approval gate provably blocks unapproved exports (test), outputs reviewed by a real teacher.

## Weeks 9–10 — Hardening + deploy
- ⬜ Empty/loading states, onboarding polish, performance pass, Sentry, analytics events
- ⬜ `/security-review`, tenant-isolation re-audit, DPDP-basics checklist, backups
- ⬜ Deploy (Railway/Render + managed Postgres), custom domain, teacher training one-pager
- **Accept:** production URL, real school onboarded, error monitoring live.

## Weeks 11–12 — Pilot launch
- ⬜ 5 schools onboarded + trained; weekly usage review; top-3 frictions fixed weekly
- **Accept (MVP success):** ≥60% pilot teachers generate ≥1 artifact/week by pilot week 4;
  self-reported ≥3 hrs/week saved; ≥1 school willing to pay next term.

## Founder track (parallel, non-negotiable)
- Weeks 1–6: 2–3 teacher interviews/week logged in `docs/research/CUSTOMER_RESEARCH.md`
- Weeks 2–6: pilot outreach — 15 candidate schools → 5 LOIs by end of week 6
- Week 3: Anthropic API key needed · Week 8: pick public name/domain final · Weeks 9+: pilot ops
