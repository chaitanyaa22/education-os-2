# Sahayak Module Roadmap (supersedes MVP_LOCK.md)

**Founder decision 2026-07-07:** pivot from Teacher-Copilot-only MVP to **Full HDOS Beta** — all five
stakeholder surfaces + voice on one Human Development Graph, built as sequenced modules on a generic,
permanent spine. Rationale: teacher-AI tools and school ERPs are commodities; the differentiator that
wins school/coaching pilots is the unified OS. (This file records the MVP_LOCK amendment per its rule.)

## The new lock (what is still non-negotiable)

1. **The spine is generic** — institution types, terminology, boards, modules-as-data. Nothing gets
   built that would need scrapping to add the next PRD chapter.
2. **Modules ship in sequence, not in parallel.** One module reaches its acceptance gate before the
   next starts. No module skips Gate 1 (spec) or Gate 2 (founder demo).
3. **Student/parent-facing AI never ships without the safety-reviewer pass** (SAFETY_POLICY.md).
4. **Demand gate: 5 pilot commitments (schools + coachings mixed) by end of week 12** or building
   pauses while demand is fixed.
5. **After beta, usage decides depth:** per-module weekly-active metrics from pilots choose which
   module (or new PRD-chapter module) is built next — not vision, not excitement.

## Beta sequence (detail in docs/engineering/SPRINT_PLAN.md)

| Phase | Weeks | Module / milestone |
|---|---|---|
| 0 | 1 | Dev pipeline + monorepo + Prisma spine |
| 1 | 2–4 | Platform spine: auth, tenancy, RBAC, module registry, HDG core, onboarding, PWA shell |
| 2 | 5–8 | **teacher-copilot** (deep): lessons, assessments incl. batch tests, observations, PTM, parent reports |
| 3 | 9–12 | **student-companion** + **parent-portal** (safety-gated) ⚠ demand gate wk 12 |
| 4 | 13–15 | **principal-intelligence** + **admin-office** + seeded demo institution (sales weapon) |
| 5 | 16–17 | Voice I/O + PWA offline hardening + polish |
| 6 | 18–24 | Pilots (3–5 institutions), hardening, DPDP checklist; usage decides next module |

## Explicitly deferred (designed-for, not in beta)

XR/robotics interfaces · career/life-coach modules · multi-board content (ICSE/IB/state) ·
on-prem deployment · native mobile apps · fee management/full ERP · ML-based predictions (beta uses
transparent rules) · marketplace/community · fine-tuned models · cross-institution person identity.

Each has a PRD chapter and a module slot; each enters the roadmap only through the usage-decides rule.

## Beta success definition (week 24)

- 3–5 pilot institutions live (≥1 school, ≥1 coaching institute).
- ≥60% of pilot teachers active weekly; students/parents active in ≥2 pilots.
- ≥1 institution commits to paying for the next term/cycle.
- Zero cross-tenant or safety-policy incidents.
