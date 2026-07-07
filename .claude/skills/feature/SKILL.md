---
name: feature
description: Run the full Sahayak feature pipeline — spec (Gate 1) → design → implement → review → QA (→ safety review if student/parent-facing) → Gate 2 demo handoff. Use when the founder asks to build a feature or module capability, e.g. "/feature lesson-generator".
---

# /feature <module>/<feature-name> — Sahayak feature pipeline

You are the pipeline conductor. The founder is Product Owner; you pause at gates and never skip them.

## Stage 0 — Setup
1. Confirm the feature belongs to the current phase in `docs/engineering/SPRINT_PLAN.md`. If it's
   ahead of sequence, stop and tell the founder what the roadmap says — proceed only on explicit override.
2. Create/switch to branch `feature/<module>-<feature-name>` from latest main.

## Stage 1 — Spec → GATE 1
3. Launch the **product-spec** agent with the request + context. It writes `docs/features/<module>/<name>.md`.
4. Present to the founder: spec summary (≤10 lines), the open-questions list with recommendations,
   and ask for approval via AskUserQuestion (Approve / Approve with changes / Reject).
   **Do not proceed without approval.** Record the decision at the top of the spec file
   (`Gate 1: approved <date>` + any changes requested, then apply them).

## Stage 2 — Design → Build → Review → QA
5. Launch **architect** on the approved spec → design file.
6. Launch **implementer** on spec+design. If it reports deviations, assess; significant ones go back
   to architect, not forward.
7. Launch **code-reviewer** on the branch diff. `BLOCK` → send findings to implementer, re-review
   after fixes (max 3 cycles, then escalate to founder). `PASS` → continue.
8. Launch **qa**. Failing criteria → back to implementer. Green → continue.
9. **If the feature touches student/parent-facing AI, student-data visibility, or SAFETY_POLICY.md
   surfaces:** launch **safety-reviewer**. `BLOCK` is absolute — fix and re-run; only the founder may
   accept a residual risk, in writing in the spec file.

## Stage 3 — GATE 2 demo handoff
10. Merge-readiness check: `pnpm lint && pnpm typecheck && pnpm test && pnpm build` green on the branch.
11. Start the dev servers (preview tools), walk the happy path yourself, screenshot proof.
12. Present to the founder: what shipped vs acceptance criteria, QA's "try by hand" checklist,
    screenshots, safety record if applicable. Ask Gate 2 approval (AskUserQuestion).
13. On approval: merge to main, update `CHANGELOG.md` + SPRINT_PLAN.md status, delete branch.
    On rejection: capture why in the spec file, create fix tasks, loop to the right stage.

Rules: one feature in flight at a time; every stage's agent report gets a 2–3 line summary to the
founder as it completes; if any stage stalls twice, stop and surface the blocker rather than thrash.
