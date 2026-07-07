# Sahayak Domain Model v2 (Full-OS spine)

Authoritative entity map. Distilled from PRD ch. 10 (HDG) + ch. 21 (data models), reshaped 2026-07-07
for the full-OS pivot: institution genericity, module registry, all five stakeholder roles, and the
Human Development Graph as the permanent spine. **Code follows this file; changes land here first.**

Conventions: every domain table has `id (uuid)`, `institutionId (uuid, FK, indexed)`, `createdAt`,
`updatedAt`, `deletedAt` (soft delete). AI-generated artifacts share status
`DRAFT → APPROVED → EXPORTED` (only APPROVED+ may be exported or parent/student-visible).

## 1. Tenancy, modules & people

### Institution (the tenant)
- `name`, `type` (SCHOOL | COACHING | COLLEGE), `board?` (CBSE seeded; nullable for coaching)
- `city`, `state`, `academicYearLabel`
- `terminology` (jsonb: classGroup="Class|Batch", term="Term|Cycle", teacher="Teacher|Faculty" …)
- `settings` (jsonb: locale, export branding, term structure, grading config)

### ModuleActivation
- `moduleId` (e.g. `teacher-copilot`, `student-companion`, `parent-portal`, `principal-intelligence`,
  `admin-office`, future: `career-coach`, `wellbeing`, …), `enabled`, `config` (jsonb)
- The module registry (code) declares what exists; this table declares what each institution gets.

### User
- `email` (unique per institution), `phone?`, `passwordHash`, `fullName`
- `role` (ADMIN | PRINCIPAL | TEACHER | STUDENT | PARENT), `status` (INVITED/ACTIVE/DISABLED)
- STUDENT users link 1:1 to a Person via `personId`; PARENT users link via Guardianship.
- One user ↔ one institution in beta (cross-institution identity is a future module, designed-for via
  stable `personId`).

### Person (HDG node — the human, independent of login)
- `firstName`, `lastName`, `dateOfBirth?`, `gender?`
- Students, and later alumni/staff, are Persons. A Person may exist with no User (young student whose
  parent holds the account). **All development data hangs off Person, not User** — logins change,
  humans persist. This is what makes the graph a "lifelong record" later without rework.

### StudentProfile
- `personId` (unique), `admissionNo` (unique per institution), `classGroupId` (current enrollment)
- `joinedAt`, `exitedAt?`

### Guardianship
- `guardianUserId` (PARENT user) × `personId` (student), `relation` (MOTHER/FATHER/GUARDIAN)
- A parent user may guard multiple students (siblings); a student may have multiple guardians.

## 2. Academic structure (all data, never code)

### ClassGroup (school "Class 7A" / coaching "JEE-2027 Batch B")
- `grade?` (int, nullable for coaching), `name`, `stream?`, `classTeacherId?` (FK User)

### Subject — `name`, `code?` (rows per institution, seeded from templates)

### TeachingAssignment — `teacherId` × `classGroupId` × `subjectId` (unique); grants data access.

### Chapter (curriculum unit)
- `subjectId`, `grade?`, `orderIndex`, `title`, `description?`, `learningOutcomes` (jsonb string[])
- `sourceRef?` (e.g. "NCERT Class 7 Science Ch. 4" / "JEE Physics: Kinematics")

### Term — `label`, `orderIndex`, `startsAt?`, `endsAt?` (config-driven: school terms, coaching cycles)

## 3. Human Development Graph (libs/hdg — the spine)

### DevelopmentEvent (append-only; THE core table)
- `personId`, `type` (OBSERVATION_ADDED | MARK_RECORDED | LESSON_DELIVERED | ASSESSMENT_TAKEN |
  REPORT_APPROVED | AGENT_SESSION | REFLECTION | GOAL_SET | PROJECT_MILESTONE | …extensible enum-as-table)
- `sourceModule`, `refTable`, `refId` (polymorphic pointer to the artifact)
- `dimensions` (text[] of DevelopmentDimension codes), `summary` (≤200 chars, PII-light), `occurredAt`
- Every module emits these via the event bus; analytics/agents read timelines from here.
  Partitioned by institution later if needed; never updated, never hard-deleted.

### DevelopmentDimension (seeded from PRD ch. 17)
- `code` (curiosity, leadership, resilience, collaboration, communication, creativity,
  critical-thinking, self-regulation, empathy, ai-literacy …), `name`, `description`, `ageBands` (jsonb)
- Global seed + per-institution extensions.

### ObservationNote
- `personId`, `teacherId`, `subjectId?`, `text` (≤500), `tags` (DevelopmentDimension codes)
- Edit window 24h then locked. Emits DevelopmentEvent.

### MarkRecord
- `personId`, `assessmentId?`, `subjectId`, `termId`, `label`, `marksObtained`, `marksTotal`, `date`
- Manual + CSV import. Emits DevelopmentEvent.

## 4. Stakeholder artifacts (module tables; all emit DevelopmentEvents)

### LessonPlan — `teacherId`, `classGroupId`, `subjectId`, `chapterId`, `title`, `status`,
  `content` (jsonb: objectives[], bloomMapping[], activities[], differentiation, materials[], durationMins),
  `generationId?`

### Assessment — `teacherId`, `classGroupId`, `subjectId`, `chapterIds[]`, `title`,
  `config` (jsonb: totalMarks, durationMins, difficultyMix, typeMix, mode: CLASS_TEST|BATCH_TEST|MOCK),
  `status`, `generationId?`
### AssessmentQuestion — `assessmentId`, `orderIndex`, `type` (MCQ/SHORT/LONG/FILL_BLANK/TRUE_FALSE/NUMERICAL),
  `text`, `options?`, `answerKey`, `marks`, `difficulty`, `bloomLevel?`, `chapterId?`

### PtmReport — `personId`, `teacherId`, `termId`, `content` (jsonb: strengths[], concerns[],
  talkingPoints[], homeSupport[], questionsForParent[]), `status`, `generationId?`

### ParentReport — `personId`, `termId`, `content` (jsonb narrative per subject + growth summary),
  `status`, `approvedByUserId?`, `approvedAt?` — export/parent visibility blocked until APPROVED.

### StudyPlan (student module) — `personId`, `goal`, `items` (jsonb schedule), `status`, `generationId?`

### Reflection (student module) — `personId`, `promptId?`, `text`, `mood?` — student-owned; visibility
  rules in PERMISSIONS_MATRIX (default: student + designated mentor only).

### Announcement (admin module) — `authorId`, `audience` (roles/classGroups), `title`, `body`, `publishedAt`

## 5. AI platform

### AgentSession
- `userId`, `agentId` (student-companion | teacher-copilot | parent-guide | principal-analyst),
  `channel` (TEXT | VOICE), `startedAt`, `endedAt?`
### AgentMessage
- `sessionId`, `role` (user/assistant/system-note), `content`, `safetyFlags?` (jsonb)
- Student sessions are visible to the institution per SAFETY_POLICY.md (disclosed at onboarding).

### AiGenerationLog
- `userId`, `feature`, `promptTemplateId`, `promptVersion`, `model`, `inputTokens`, `outputTokens`,
  `costUsd`, `latencyMs`, `validationStatus` (VALID/RETRIED/FAILED), `safetyStatus?`, `errorCode?`
- No raw student PII beyond ids; prompts use first names only.

### PromptTemplate — versioned files in `libs/ai-agents/prompts/` (git-versioned); DB only if
  per-school customization becomes real.

## 6. Invariants (each has a test)

1. No query crosses `institutionId`. Ever.
2. TEACHER reads only Persons enrolled in ClassGroups they hold a TeachingAssignment for
   (class teacher: whole ClassGroup). STUDENT reads only self. PARENT reads only guarded Persons,
   and only APPROVED artifacts + curated timeline. ADMIN/PRINCIPAL per matrix.
3. ParentReport/PtmReport cannot reach EXPORTED without APPROVED + approver id.
4. DevelopmentEvents are append-only; ObservationNotes/MarkRecords lock after 24h.
5. AI writes only `content` of DRAFT artifacts and AgentMessages — never marks, observations,
   profiles, or events directly.
6. Student AgentSessions always pass the safety pipeline (SAFETY_POLICY.md) before response delivery.
7. Modules never read other modules' tables — HDG API or events only.

## Relationship sketch

```
Institution 1─* User / Person / ClassGroup / Subject / Chapter / Term / ModuleActivation
Person 1─1 StudentProfile *─1 ClassGroup      Guardianship: User(PARENT) × Person
TeachingAssignment: User(TEACHER) × ClassGroup × Subject
Person 1─* DevelopmentEvent / ObservationNote / MarkRecord / PtmReport / ParentReport / StudyPlan / Reflection
Assessment 1─* AssessmentQuestion      {artifacts} *─1 AiGenerationLog
User 1─* AgentSession 1─* AgentMessage
```
