# Sahayak Permissions Matrix v2 (Full-OS)

Roles: **ADMIN** · **PRINCIPAL** · **TEACHER** · **STUDENT** · **PARENT**.
Overriding rule: every permission is scoped to the user's `institutionId`; STUDENT is additionally
scoped to self (own `personId`); PARENT to guarded Persons (Guardianship rows); TEACHER to
TeachingAssignments (class teacher = whole ClassGroup).

Legend: ✅ full · 👁 read · ✏️ create/edit own · ❌ none

## Spine

| Resource | ADMIN | PRINCIPAL | TEACHER | STUDENT | PARENT |
|---|---|---|---|---|---|
| Institution settings/terminology | ✅ | 👁 | 👁 | ❌ | ❌ |
| Module activation | ✅ | ✅ | ❌ | ❌ | ❌ |
| Users: invite/disable | ✅ | ✅ (staff) | ❌ | ❌ | ❌ |
| ClassGroups, Subjects, Terms | ✅ | ✅ | 👁 | 👁 own | ❌ |
| Chapters (curriculum) | ✅ | ✅ | ✏️ own subjects | 👁 own subjects | ❌ |
| Students: create/import/edit | ✅ | ✅ | 👁 assigned | 👁 self | 👁 guarded |
| Teaching assignments | ✅ | ✅ | 👁 own | ❌ | ❌ |
| AI usage/cost logs | 👁 | 👁 | 👁 own | ❌ | ❌ |

## Teacher Copilot module

| Resource | ADMIN | PRINCIPAL | TEACHER | STUDENT | PARENT |
|---|---|---|---|---|---|
| Lesson plans | 👁 | 👁 | ✏️ own; 👁 colleagues' APPROVED | ❌ | ❌ |
| Assessments + questions | 👁 | 👁 | ✏️ own | ❌ (until assigned mode ships) | ❌ |
| Mark records | ✅ import | 👁 | ✏️ assigned class×subject | 👁 self (per institution config) | 👁 guarded, APPROVED contexts |
| Observation notes | ❌ **no read** | 👁 | ✏️ assigned students (24h edit lock) | ❌ | ❌ raw; surfaced only via approved reports |
| PTM reports | ❌ | 👁 | ✏️ own (class teacher: all subjects) | ❌ | 👁 APPROVED only |
| Parent reports | ❌ | 👁 + approve | ✏️ assigned; class teacher approves | ❌ | 👁 APPROVED only |
| PDF export | ❌ | ✅ | ✅ own approved | ❌ | ✅ own child's approved |
| AI generation (teacher copilots) | ❌ | ❌ | ✅ | ❌ | ❌ |

## Student Companion module

| Resource | ADMIN | PRINCIPAL | TEACHER | STUDENT | PARENT |
|---|---|---|---|---|---|
| Companion chat (text/voice) | ❌ | ❌ | ❌ | ✅ self | ❌ |
| Own timeline (curated DevelopmentEvents) | ❌ | 👁 | 👁 assigned | 👁 self | ❌ |
| Study plans | ❌ | 👁 | 👁 assigned | ✏️ self | 👁 guarded |
| Reflections | ❌ | ❌ | 👁 only if student shares | ✏️ self | ❌ |
| Agent session transcripts (student) | ❌ | 👁 safety-review role only | 👁 class teacher, disclosed | 👁 self | summary digest only |

## Parent Portal module

| Resource | ADMIN | PRINCIPAL | TEACHER | STUDENT | PARENT |
|---|---|---|---|---|---|
| Child timeline (curated) | ❌ | 👁 | 👁 assigned | 👁 self | 👁 guarded |
| Weekly digest | ❌ | 👁 | ❌ | ❌ | ✅ guarded |
| Parent-guide agent chat | ❌ | ❌ | ❌ | ❌ | ✅ (scoped to guarded child's APPROVED data) |

## Principal Intelligence + Admin Office modules

| Resource | ADMIN | PRINCIPAL | TEACHER | STUDENT | PARENT |
|---|---|---|---|---|---|
| School-wide dashboards (aggregates) | 👁 | ✅ | ❌ | ❌ | ❌ |
| At-risk flags (rule-based) | ❌ | ✅ | 👁 own students | ❌ | ❌ |
| Teacher activity view | ❌ | ✅ (disclosed to teachers) | 👁 own | ❌ | ❌ |
| Announcements | ✅ | ✅ | ✏️ own classes | 👁 | 👁 |
| Timetable-lite, records | ✅ | 👁 | 👁 own | 👁 own | 👁 guarded |

## Deliberate trust decisions (disclosed at onboarding; encode PRD ch. 16/19)

1. **Admins never read observation notes or student chats** — office staff ≠ pedagogy.
2. **Principals can read observations and (via safety-review role) student transcripts** — duty of care,
   and teachers/students are told so.
3. **Parents never see raw observations or raw chat** — only teacher-approved reports and curated
   digests. Protects teacher candor and student trust.
4. **Students see their own timeline** (curated types only) — the graph is *for* them, not about them.
5. **Aggregate dashboards never de-anonymize below n=5** for wellbeing-type metrics.

Enforcement: NestJS guards resolve (role, scope, ownership/assignment/guardianship, module enabled)
declared per endpoint; missing guard fails CI; each ✅/👁 cell above gets at least one allow test and
each ❌ one deny test in the permissions test suite.
