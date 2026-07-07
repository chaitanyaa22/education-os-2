# Sahayak MVP Lock

**Status: LOCKED (2026-07-07).** This page exists so future-us cannot renegotiate scope with present-us.

## In scope (the whole MVP)

1. **Lesson Generator** — class + subject + chapter → editable lesson plan → PDF export.
2. **Assessment Generator** — chapters + difficulty mix → question paper with marking scheme → PDF export.
3. **Student Profiles + Observation Notes** — basic profile, marks entry, 30-second observation capture, timeline view.
4. **PTM Generator** — per-student talking points from marks + observations.
5. **Parent Reports** — termly report drafts; teacher approves before anything is parent-visible.
6. **Admin onboarding** — school, classes, subjects, teachers, students via CSV/Excel import. Target: school live in <30 min.

Platform envelope: web app (mobile-first PWA), English UI, CBSE grades 6–8 content seeded first,
subject-generic data model, 5 pilot schools.

## Out of scope (do not build, do not "just prototype")

Student-facing companion · Parent-facing app/login beyond receiving PDFs · Principal/analytics dashboards ·
Career & life coaching · Voice interfaces · XR/robotics · Fee/attendance/ERP modules · Multi-board
(ICSE/IB/state) content · Marketplace/community · Fine-tuning · Mobile native apps · Offline mode ·
Auto-send anything to parents.

Each of these has a PRD chapter in `docs/prd/` — they are sequenced AFTER teachers demonstrably love the MVP.

## The gates

- **Demand gate:** 5 pilot school commitments by end of week 6, or building pauses while demand is fixed.
- **Scope gate:** nothing moves from "out" to "in" until ≥60% of pilot teachers generate ≥1 artifact/week
  for 4 consecutive weeks AND at least one school confirms willingness to pay.
- **Amendment rule:** changing this file requires an explicit founder decision recorded in the git commit
  message, with what was traded OUT to make room.

## MVP success definition (week 12+)

- 5 schools live; ≥60% of their grade 6–8 teachers active weekly.
- Teachers self-report ≥3 hours/week saved.
- ≥1 school verbally commits to paying next term.
