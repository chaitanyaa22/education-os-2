# HDOS (Human Development OS) — Master Execution Plan

**Source:** Distilled from the full ChatGPT strategy conversation (32-chapter PRD, archived in `docs/prd/`).
**Date:** 2026-07-07
**Owner:** Piyush (founder) + Claude Code (engineering)

> **Decisions locked 2026-07-07:** Product name **Sahayak** · Frontend **React/Next.js** (supersedes Angular below) · Pilot **grades 6–8, CBSE** · **Subject-generic** design (subjects are data, not code). Live status: `docs/engineering/SPRINT_PLAN.md`.

---

## What we have vs. what we need

**Have (done in ChatGPT, now archived in `docs/prd/`):**
32 PRD chapters covering vision, market, personas, per-stakeholder OS specs (Student/Teacher/Parent/Principal/Admin), Human Development Graph (HDG), AI agent orchestration, UX, engineering architecture, MVP, GTM, pedagogy, trust & safety, pilot playbook, data models, design system, engineering constitution, business model, moats, 90-day plan, founder OS, research roadmap, customer research framework, build blueprint, fundraising, manifesto.

**Locked decisions from that conversation:**
- **MVP = Teacher Copilot**, not the full OS. Features: Lesson Generator → Assessment Generator → PTM (parent-teacher meeting) Generator → Basic Student Profiles → Parent Reports.
- **Stack:** Angular PWA + NestJS monolith + PostgreSQL + Claude API + basic HDG. Monorepo.
- **Build order:** infrastructure → auth → multi-tenancy → permissions → design system → HDG core → curriculum → AI platform → teacher features. AI features come *after* the boring foundation.
- **Do not build** Student Companion, Parent Copilot, Principal Intelligence, Career Coach, Voice, XR, or robotics until teachers love the product.
- **5 pilot schools** are the gate: "Without pilot schools: do not build."
- Target: one founder + Claude Code, working MVP in **8–12 weeks**.

**Missing:** the PRD is strategy, not engineering input. Claude Code needs concrete artifacts (schemas, API contracts, screen specs, prompts, rules). That's what Part 1 below produces.

---

# PART 1 — Documents to create BEFORE implementation

The ChatGPT plan calls for 1,000-page "bibles." That's a trap for a solo founder — right-sized versions below. Documents are tiered: **Tier 1 blocks coding. Tier 2 runs in parallel with coding. Tier 3 waits until after MVP.**

## Tier 1 — Blocking (create first; ~2 weeks; all buildable with Claude Code's help)

| # | Document | Location | Contents | Est. effort |
|---|----------|----------|----------|-------------|
| 1 | **CLAUDE.md** (engineering constitution) | repo root | Project context, stack, architecture rules, coding standards, folder conventions, testing requirements, definition of done, what Claude must never do (e.g., invent schema changes, skip tests). Distill from PRD ch. 23 + 30. | 1 day |
| 2 | **DOMAIN_MODEL.md** | `docs/engineering/` | Every entity (School, Class, Teacher, Student, Parent, Subject, Chapter, LessonPlan, Assessment, PTMReport, ObservationNote…), fields, relationships, invariants. Distill from PRD ch. 10 + 21 into ONE authoritative model. | 2 days |
| 3 | **DATABASE_SPEC.md** | `docs/engineering/` | Actual PostgreSQL DDL: tables, columns, types, indexes, multi-tenancy strategy (tenant_id on every table), soft-delete policy, audit columns. Generated from #2. | 1 day |
| 4 | **API_SPEC.yaml** (OpenAPI) | `docs/engineering/` | Every MVP endpoint: auth, schools, classes, students, lesson-plans, assessments, ptm-reports, parent-reports. Request/response schemas, error format, pagination. | 2 days |
| 5 | **PERMISSIONS_MATRIX.md** | `docs/engineering/` | Role × resource × action table (Principal, Teacher, Parent, Admin, Student). Who sees which student data. This encodes the trust promises from PRD ch. 16 + 19. | 1 day |
| 6 | **MVP_LOCK.md** | `docs/product/` | One page. Exactly what's in the MVP (5 features above), exactly what's out, and the rule that nothing enters scope until 5 pilot schools use v1 weekly. Distill from PRD ch. 14 + 30 §22–23. | ½ day |
| 7 | **AI_PLATFORM_SPEC.md** | `docs/engineering/` | For each copilot (Lesson, Assessment, PTM): input contract, prompt template, Claude model choice, output JSON schema, validation rules, hallucination guardrails, cost budget per generation, fallback behavior. Distill from PRD ch. 11 + 19. | 2 days |
| 8 | **SCREEN_SPEC.md** (wireframe bible, lite) | `docs/design/` | Teacher-facing MVP screens only (~10–12 screens): login, dashboard, class list, lesson generator flow, assessment generator flow, PTM generator flow, student profile, settings. Layout description + component list per screen; Figma optional, markdown + ASCII/Mermaid acceptable for v1. Distill from PRD ch. 12 + 22. | 2 days |
| 9 | **SPRINT_PLAN.md** | `docs/engineering/` | The 12-week build order from Part 2 below, broken into weekly sprints with acceptance criteria per sprint. | ½ day |

**Total Tier 1: ~10–12 working days.** Claude Code drafts each from the relevant PRD chapters; you review and decide. These 9 files become Claude Code's permanent context for all development.

## Tier 2 — Parallel with development (founder-led, weeks 1–12)

| # | Document | Why it can run parallel |
|---|----------|------------------------|
| 10 | **CUSTOMER_RESEARCH.md** (Customer Bible, realistic v1) | The chat demands 200+ interviews before coding — unrealistic solo. Realistic: **15–25 teacher interviews + 5 principal conversations + 5 signed pilot LOIs** before pilot launch (week 8), logged in a running JTBD/pain-point repository using PRD ch. 29's framework. Interviews happen while Claude Code builds. **Hard gate: no pilot LOIs by week 6 → stop and fix demand, not code.** |
| 11 | **PEDAGOGY_RULES.md** | Distill PRD ch. 16 + 17 into concrete AI behavior rules (e.g., "lesson plans must map activities to Bloom levels," "assessments must include retrieval practice"). Feeds prompt templates iteratively. |
| 12 | **PILOT_PLAYBOOK.md** | Onboarding checklist, teacher training script, weekly review cadence, pilot KPIs. From PRD ch. 20. Needed by week 6–8, not day 1. |
| 13 | **CURRICULUM_MAP.md** | CBSE-first (single board for MVP): subject → chapter → learning outcomes for the 2–3 grades your pilot schools teach. Source NCERT syllabi. Feeds the lesson/assessment generators. |
| 14 | **SAFETY_POLICY.md** | Data privacy (India DPDP Act), student data handling, AI content review policy, human escalation. From PRD ch. 19. Must exist before real student data enters the system (week 6–8). |

## Tier 3 — Post-MVP (do not write now)

Design-system-as-Figma-library, Human Development Framework full spec, fundraising deck (PRD ch. 31), moat strategy ops, XR/robotics journeys, multi-board curriculum ontology, financial model beyond a simple pilot-pricing sheet. All of these exist in draft form in `docs/prd/` — revisit after pilots prove retention.

---

# PART 2 — Claude Code execution plan (12 weeks)

## Phase 0 — Repo & foundation setup (Week 1)

1. `git init` in `Education OS/`, create monorepo skeleton:
   ```
   hdos/
     apps/teacher/          # Angular PWA
     services/api/          # NestJS monolith
     services/ai-platform/  # module inside api for v1 (extract later)
     libs/shared/           # DTOs, types shared FE/BE
     docs/prd/              # ✅ already created (32 chapters)
     docs/engineering/  docs/product/  docs/design/  docs/research/
     infra/                 # docker-compose: postgres, api, web
     scripts/
   ```
2. Write Tier 1 docs #1–#9 (Claude Code drafts, founder reviews — this IS week 1–2 work).
3. Tooling: docker-compose (Postgres + API + web), ESLint/Prettier, Jest + Playwright, GitHub repo + CI (lint, test, build on PR), `.env` handling, seed scripts.

**Claude Code working method (every sprint):**
- Each feature starts in **plan mode**: Claude proposes the implementation plan against the specs; founder approves; then it builds.
- One feature branch per feature; Claude writes tests with the code; `/code-review` before merge; founder does a manual smoke test of each feature in the browser.
- Specs are law: if implementation needs a schema/API change, the doc is updated first, then the code.
- End of each week: Claude writes a CHANGELOG entry + updates SPRINT_PLAN.md status.

## Phase 1 — Platform skeleton (Weeks 2–3)

- **Sprint 2:** Auth (email/password + OTP), JWT sessions, multi-tenant data layer (school = tenant), RBAC middleware from PERMISSIONS_MATRIX.md.
- **Sprint 3:** Core CRUD: schools, academic years, classes/sections, subjects, teachers, students, parent links. Admin seeding flow (CSV import of class lists — schools live in Excel). Minimal Angular shell: login, navigation, class/student lists.

**Gate:** a school can be onboarded end-to-end with real class data in <30 minutes.

## Phase 2 — AI platform core (Week 4)

- AI service module: Claude API client, prompt template engine, per-copilot JSON output schemas + validation/retry, generation logging (cost, latency, model), content-safety filter pass.
- Curriculum data: load CURRICULUM_MAP.md content for pilot grades into DB.

**Gate:** a raw API call can generate a valid, schema-conforming lesson plan for a real CBSE chapter.

## Phase 3 — Teacher Copilot features (Weeks 5–8) — the heart of MVP

- **Sprint 5: Lesson Generator.** Teacher picks class + subject + chapter → structured lesson plan (objectives, Bloom mapping, activities, differentiation, materials) → edit → save → export (PDF/print). Editing experience matters more than generation.
- **Sprint 6: Assessment Generator.** Chapter/outcome selection → question paper (MCQ/short/long, difficulty mix, marking scheme) → edit → export. Question bank saved per school.
- **Sprint 7: Student Profiles + Observation Notes.** Basic profile (the HDG seed): academic record entry, teacher observation notes (30-second capture UX), timeline view. This is the data moat starting.
- **Sprint 8: PTM Generator + Parent Reports.** Per-student PTM talking points and termly parent report drafts generated from marks + observations; teacher edits and approves; export/share as PDF. **Human approval mandatory before anything reaches a parent.**

**Gate per sprint:** you (founder) use the feature yourself for a real class from a pilot school's actual syllabus.

## Phase 4 — Pilot hardening (Weeks 9–10)

- Onboarding polish, empty states, Hindi/English toggle if pilots need it, mobile-responsive pass (teachers are phone-first), performance, backup strategy, error monitoring (Sentry), usage analytics events.
- Security pass: run `/security-review`; verify tenant isolation with tests; DPDP-basics compliance per SAFETY_POLICY.md.
- Pilot ops: deploy (single VPS or Railway/Render is fine for 5 schools), seed pilot schools, run teacher training per PILOT_PLAYBOOK.md.

## Phase 5 — Pilot & iterate (Weeks 11–12 → ongoing)

- Launch in 5 pilot schools. Weekly cadence: usage review (are teachers generating lessons weekly?), interview log updates, top-3 friction fixes shipped weekly.
- **Success metrics (from PRD ch. 4/14):** ≥60% of pilot teachers generate ≥1 artifact/week by week 4 of pilot; time-saved self-report ≥3 hrs/week; ≥1 school verbally commits to paying for next term.
- **Only after these hold** does the roadmap open to Student Companion → Parent Copilot → Principal dashboards (in that order, per PRD ch. 30).

---

## Sequencing summary

```
Week 1      Repo + Tier-1 docs (CLAUDE.md, domain model, DB, API, permissions, MVP lock, AI spec, screens, sprint plan)
Weeks 2–3   Auth, multi-tenancy, RBAC, core CRUD, school onboarding     | Founder: teacher interviews begin
Week 4      AI platform core + curriculum data                          | Founder: pilot school outreach
Weeks 5–8   Lesson Gen → Assessment Gen → Student Profiles → PTM/Reports| Founder: 5 pilot LOIs by wk 6 (HARD GATE)
Weeks 9–10  Hardening, security, deploy, teacher training               | Founder: pilot onboarding
Weeks 11–12 Pilot launch + weekly iteration loop                        | Founder: retention & willingness-to-pay evidence
```

## Cofounder honesty notes (read once, then decide)

1. **The single biggest risk is demand, not code.** The 12-week build is very achievable with Claude Code. Five schools that actually change teacher behavior is the hard part. Treat interviews + LOIs as first-class work, equal to coding.
2. **Angular is an unusual choice** for a solo AI-native founder in 2026 (smaller component ecosystem, less Claude training data than React/Next.js). If you have no personal Angular attachment, switch to Next.js/React before week 1 — it's free now and expensive later. Everything else in the stack (NestJS, Postgres, Claude API, monolith) is right.
3. **Resist the OS.** The PRD describes a civilization-scale platform; the MVP is a lesson-planning tool that saves teachers 3 hours a week. The entire strategy depends on being disciplined about that gap. MVP_LOCK.md exists so future-you can't renegotiate with present-you.
4. **The HDG starts as two tables** (student profile + observation notes), not a graph database. That's correct — don't add Neo4j or vector DBs until a real feature demands them.

## Immediate next actions

1. Approve/adjust this plan (esp. the Angular→React question and the interview targets).
2. Say the word and Claude Code drafts Tier-1 docs #1–#9 from the archived PRD chapters, starting with CLAUDE.md and DOMAIN_MODEL.md.
3. In parallel, you book the first 5 teacher interviews and list 15 candidate pilot schools.
