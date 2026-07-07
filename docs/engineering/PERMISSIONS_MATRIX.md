# Sahayak Permissions Matrix v1 (MVP)

Roles in MVP: **ADMIN** (school office), **PRINCIPAL**, **TEACHER**. Parents and students have
NO login in MVP — parents only receive teacher-exported PDFs outside the system.

Scope rule that overrides everything: every permission below is limited to the user's own `schoolId`.

| Resource / action | ADMIN | PRINCIPAL | TEACHER |
|---|---|---|---|
| School settings (name, logo, terms) | ✅ manage | 👁 view | 👁 view |
| Users: invite/disable teachers | ✅ | ✅ | ❌ |
| Classes & subjects: create/edit | ✅ | ✅ | ❌ |
| Chapters (curriculum): create/edit | ✅ | ✅ | ✅ (own subjects) |
| Students: create/import/edit | ✅ | ✅ | 👁 assigned classes only |
| Teaching assignments | ✅ | ✅ | 👁 own |
| Lesson plans | 👁 all | 👁 all | ✅ CRUD own; 👁 same-subject colleagues' APPROVED |
| Assessments & questions | 👁 all | 👁 all | ✅ CRUD own |
| Observation notes | ❌ no read | 👁 read | ✅ create/read for assigned students; edit own ≤24h |
| Mark records | ✅ import | 👁 read | ✅ CRUD for assigned class×subject |
| PTM reports | ❌ | 👁 read | ✅ CRUD own (class teacher: all subjects of their class) |
| Parent reports: draft/edit | ❌ | 👁 read | ✅ for assigned students |
| Parent reports: APPROVE | ❌ | ✅ | ✅ class teacher only |
| Export PDFs (approved artifacts) | ❌ | ✅ | ✅ own |
| AI generation (all copilots) | ❌ | ❌ | ✅ |
| AI usage/cost logs | ✅ view | ✅ view | 👁 own |

Notes:
- **ObservationNote privacy is deliberate:** admins never read observations; principals can (duty of care),
  and this must be disclosed in teacher onboarding. This encodes PRD ch. 16/19 trust promises.
- Class teacher = `Class.classTeacherId`; grants read of all subjects' artifacts for that class and
  approval rights on its ParentReports.
- Enforcement: NestJS guards resolve (role, resource, ownership/assignment) — declared per endpoint,
  tested per endpoint. A missing guard fails CI (lint rule).
