# Sahayak — Engineering Constitution (CLAUDE.md)

Sahayak ("helper" in Hindi) is an AI Teacher Copilot for Indian schools (CBSE, grades 6–8 first).
It saves teachers hours every week on lesson plans, question papers, PTM prep, and parent reports,
while quietly building a longitudinal student profile (the Human Development Graph seed).

Full strategy lives in `docs/prd/` (32 chapters). This file is the law for all code.

## Locked product scope (see docs/product/MVP_LOCK.md)

MVP = Teacher Copilot ONLY: Lesson Generator, Assessment Generator, Student Profiles +
Observation Notes, PTM Generator, Parent Reports. Admin onboarding from Excel/CSV.
Nothing else enters scope without MVP_LOCK.md being amended first.

## Stack (locked 2026-07-07)

- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui — `apps/web/`
- **Backend:** NestJS + TypeScript monolith — `services/api/`
- **Database:** PostgreSQL 16 + Prisma ORM (schema in `services/api/prisma/`)
- **AI:** Claude API (`claude-sonnet-5` default for generation; escalate model only with logged reason)
- **Shared types:** `libs/shared/` (DTOs/zod schemas shared FE↔BE)
- **Package manager:** pnpm workspaces. **Tests:** Jest (API), Playwright (web e2e).
- **Local dev:** `infra/docker-compose.yml` (postgres + api + web)

## Architecture rules

1. **Multi-tenancy is sacred.** Every domain table carries `schoolId`. Every query is scoped by
   the authenticated user's school. Cross-tenant access is a P0 bug; write tests that prove isolation.
2. **Permissions before features.** Every endpoint declares role access per
   `docs/engineering/PERMISSIONS_MATRIX.md`. No endpoint ships without a guard.
3. **Subject-generic by design.** Subjects, grades, boards, and chapters are DATA (DB rows),
   never code branches. No `if (subject === 'science')` anywhere.
4. **AI output is a draft, never a fact.** Everything AI-generated lands in `DRAFT` status and
   requires explicit teacher approval before it can be exported or become parent-visible.
   AI never writes directly to student records.
5. **Every AI call is logged** (prompt template id + version, model, tokens, cost, latency,
   validation result) in `AiGenerationLog`. AI outputs must conform to a zod schema; on validation
   failure retry once, then surface a friendly error — never show malformed output to a teacher.
6. **The spec is upstream of the code.** If a change needs a new table/field/endpoint, update
   DOMAIN_MODEL.md / API contract first, then implement.
7. **Monolith stays a monolith.** No microservices, no queues, no Redis, no vector DB until a
   real measured need appears. Boring > clever.
8. **Mobile-first UI.** Teachers are phone-first. Every screen must work at 375px width.
9. **PII discipline.** Student data never goes into logs, error messages, analytics events, or
   prompts beyond what the feature requires. Exports (PDF) are the only sanctioned way data leaves.

## Coding standards

- TypeScript strict mode everywhere; no `any` without an inline justification comment.
- API: controller → service → repository layering; DTO validation with zod at the boundary.
- Web: server components by default; client components only for interactivity. No data fetching
  in client components — use server actions / route handlers.
- Naming: domain language from DOMAIN_MODEL.md (e.g., `ObservationNote`, not `Comment`).
- Errors: typed error responses `{ code, message, details? }`; never leak stack traces.
- Migrations via Prisma only; never edit the DB by hand.

## Definition of done (every feature)

1. Implementation matches DOMAIN_MODEL.md + PERMISSIONS_MATRIX.md.
2. Unit tests for service logic; at least one tenant-isolation test if the feature touches data.
3. One happy-path e2e test (Playwright) for user-facing flows.
4. Works on mobile viewport. Empty states and loading states designed, not defaulted.
5. `pnpm lint && pnpm test && pnpm build` green.
6. CHANGELOG.md entry + SPRINT_PLAN.md status updated.

## Claude Code working method

- New features start in plan mode: propose approach against the specs, get founder approval, build.
- One feature branch per feature; commit messages explain WHY.
- Never invent scope: if the spec is silent, ask the founder or write the smallest sensible thing
  and flag it in the PR description.
- Secrets live in `.env` (gitignored); `.env.example` documents every variable. Never commit keys.

## What Claude must never do

- Ship AI-generated content to a parent-visible surface without teacher approval status checks.
- Weaken tenant scoping, or write raw SQL that bypasses Prisma tenant filters.
- Add dependencies for problems the standard library or existing deps solve.
- Start Student Companion / Parent Copilot / Principal dashboards / voice / XR work (post-MVP).
