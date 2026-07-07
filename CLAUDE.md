# Sahayak / HDOS — Engineering Constitution (CLAUDE.md)

Sahayak is the **Human Development OS**: one platform, one login, one Human Development Graph (HDG),
AI agents for every stakeholder (student, teacher, parent, principal, admin) in schools AND coaching
institutes. India-first (CBSE grades 6–8 seeded), designed to work on poor internet.

Strategy: `docs/prd/` (32 chapters). Approved build plan: `EXECUTION_PLAN.md` + `docs/engineering/SPRINT_PLAN.md`.
Scope law: `docs/product/MODULE_ROADMAP.md`. This file is the law for all code.

## The three architecture laws

1. **Everything is a module on one spine.** The spine (auth, tenancy, RBAC, HDG, event bus, agent
   platform, design system) is permanent and generic. Every capability is a module implementing the
   contract in `docs/engineering/MODULE_CONTRACT.md`. Modules can be toggled per institution.
   New PRD chapters become new modules — the spine never needs rework to add one.
2. **The HDG is the product.** Every academically meaningful action emits a `DevelopmentEvent` into
   the graph (`libs/hdg/`). Modules read/write the graph only through the HDG API. UIs and agents are
   views over the graph. Protect its schema quality like revenue.
3. **Agents are configuration, not code forks.** One orchestrator (`libs/ai-agents/`); each stakeholder
   agent = persona + tool set + permission scope + safety policy + HDG memory view, per
   `docs/engineering/AGENT_PLATFORM_SPEC.md`. Voice is an I/O wrapper over the same agents.

## Stack (locked 2026-07-07)

- **Web:** Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, PWA (offline-tolerant) — `apps/web/`
- **API:** NestJS modular monolith — `services/api/` (modules in `src/modules/<module-id>/`)
- **DB:** PostgreSQL 16 + Prisma (`services/api/prisma/`)
- **AI:** Claude API (`claude-sonnet-5` default; model escalation needs a logged reason)
- **Libs:** `libs/shared` (zod DTOs/types), `libs/hdg`, `libs/ai-agents`
- **Tooling:** pnpm workspaces · Jest (api) · Playwright (web e2e) · docker-compose (`infra/`)

## Platform rules

1. **Tenancy is sacred.** Every domain row carries `institutionId`; every query is tenant-scoped;
   cross-tenant access is a P0 bug with mandatory regression test.
2. **Genericity is data, not code.** Institution types (SCHOOL/COACHING/COLLEGE), boards, grades,
   subjects, terminology (Class/Batch, Term/Cycle) are DB rows + config. `if (type === 'SCHOOL')`
   in business logic is a code smell; use capability/terminology config.
3. **Permissions before features** per `docs/engineering/PERMISSIONS_MATRIX.md`. Roles: ADMIN,
   PRINCIPAL, TEACHER, STUDENT, PARENT. Every endpoint declares guards; missing guard fails review.
4. **AI output is a draft.** Teacher-facing artifacts need teacher approval; parent-visible content
   needs explicit APPROVED status; student agent obeys `docs/product/SAFETY_POLICY.md` absolutely.
   AI never writes directly to marks, observations, or student records.
5. **Every AI call is logged** (template id+version, model, tokens, cost, latency, validation result,
   safety flags) in `AiGenerationLog`. Outputs are zod-validated; retry once, then friendly error.
6. **Events are the nervous system.** Modules emit domain events (in-process bus); HDG subscribes and
   materializes DevelopmentEvents. No module reads another module's tables directly — events or HDG API.
7. **Poor-internet first.** Reads cached via service worker; observation notes queue offline; heavy
   assets banned; every screen usable at 375px on a low-end Android.
8. **Boring beats clever.** Monolith stays a monolith. No microservices, queues, Redis, vector DBs,
   or ML pipelines until a measured need is documented in an ADR.
9. **PII discipline.** Student data never enters logs, analytics, or prompts beyond feature need;
   prompts use first names only; PDFs/exports are the only sanctioned egress.

## Development pipeline (how work happens here)

- Features run through `/feature <name>`: product-spec agent → **GATE 1: founder approves spec**
  (`docs/features/<name>.md`) → architect agent → implementer → code-reviewer (adversarial) → qa
  (Playwright from acceptance criteria) → staging → **GATE 2: founder tries the demo**.
  Releases run `/release` → **GATE 3: founder approves production deploy**.
- Any feature touching student/parent-facing AI additionally runs the safety-reviewer agent before Gate 2.
- Specs are upstream: schema/API changes land in DOMAIN_MODEL.md / contracts before code.
- One feature branch per feature; commits explain WHY; CHANGELOG.md updated per feature.

## Definition of done

1. Matches DOMAIN_MODEL.md, PERMISSIONS_MATRIX.md, MODULE_CONTRACT.md.
2. Unit tests for services; tenant-isolation test if data is touched; one happy-path e2e for UI flows.
3. Mobile viewport verified; empty/loading/error states designed.
4. `pnpm lint && pnpm typecheck && pnpm test && pnpm build` green.
5. CHANGELOG.md + SPRINT_PLAN.md status updated.

## Never do

- Ship student/parent-visible AI output that bypasses approval status or SAFETY_POLICY.md.
- Weaken tenant scoping or bypass Prisma tenant filters with raw SQL.
- Hardcode institution-type behavior or subject/grade specifics in business logic.
- Add dependencies for solved problems; commit secrets (`.env` gitignored, `.env.example` documented).
- Build ahead of MODULE_ROADMAP.md sequencing without a founder-approved roadmap change.
