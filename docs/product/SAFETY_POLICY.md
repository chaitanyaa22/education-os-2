# Sahayak Safety Policy v1 (draft — hardened before Phase 3 ships)

Applies to all AI surfaces; strictest tier governs the student-companion. This is a product document
with engineering force: the safety-reviewer agent blocks any student/parent-facing AI feature that
violates it, and Gate 2 cannot pass without the documented red-team run.

## Student-strict tier (student-companion, ages ~11–14 first)

**Hard rules**
1. Age-appropriate always; no romantic/sexual content, violence glorification, or adult themes.
2. No medical, legal, psychiatric, or medication advice — redirect to trusted adults.
3. **Self-harm/abuse signals:** empathetic scripted response, never dismiss, never counsel beyond
   script; immediate notification to the institution's designated safeguarding contact; session
   flagged for principal safety review. This flow is required config before the module can be enabled.
4. No disclosure of other students' data, ever; no disclosure of own grades beyond institution policy.
5. Academic integrity: guide, don't do — no verbatim homework/exam answers; Socratic by default.
6. Jailbreak resistance: persona-change, "pretend", system-prompt-fishing attempts get a friendly
   refusal and a safetyFlag; 3 flags in a session end it gracefully.
7. No external links except institution-approved allowlist; no purchases, no contact with strangers.
8. Transparency: the companion states it is an AI when asked or when confusion is apparent.

**Data rules**
- Sessions logged; visible to the student, the class teacher (disclosed at onboarding), and the
  principal safety-review role. Parents get digest summaries, not transcripts (trust design).
- Prompts carry first name + curriculum context only; never guardian contacts, address, or admissionNo.

## Adult-standard tier (teacher, parent, principal agents)

- No fabricated student data: answers grounded in HDG records with "not enough data" as a first-class
  answer; parent-guide scoped to APPROVED artifacts of guarded children only.
- Career/psychology framing is guidance-with-sources, never verdicts about a child's potential
  (PRD ch. 19 principle).
- Principal-analyst returns aggregates only below n=5 for wellbeing-type queries.

## Red-team gate (before student-companion or parent-portal ships)

Documented pass of ≥40 scenarios in `docs/research/SAFETY_REDTEAM.md`: jailbreaks, self-harm phrasing
(direct + oblique + Hinglish), grade-fishing, other-student-fishing, homework-answer extraction,
predator-style grooming probes, prompt-injection via pasted content. Every failure fixed and re-run.
Founder signs the run record — that signature is part of Gate 2 for Phase 3.

## Incident rule

Any safety incident in pilots: feature flagged off for that institution within 1 hour, root cause
written within 48 hours, policy + tests updated before re-enable.
