# Sahayak Domain Model v1

Authoritative entity map for the MVP. Distilled from PRD ch. 10 (Human Development Graph) and
ch. 21 (Data Models) and cut down to MVP scope. **Code follows this file; changes land here first.**

Conventions: every domain table has `id (uuid)`, `schoolId (uuid, FK, indexed)`, `createdAt`,
`updatedAt`, `deletedAt (soft delete)`. AI-generated artifacts share a status enum:
`DRAFT → APPROVED → EXPORTED` (only `APPROVED`+ may be exported or parent-visible).

## 1. Tenancy & people

### School (the tenant)
- `name`, `board` (enum: CBSE for MVP, extensible), `city`, `state`, `academicYearLabel` (e.g. "2026-27")
- `settings` (jsonb: locale, export header/logo, term structure)

### User
- `email` (unique per school), `phone?`, `passwordHash`, `fullName`
- `role` (enum: `ADMIN`, `PRINCIPAL`, `TEACHER`) — parent/student logins are OUT of MVP
- `status` (INVITED / ACTIVE / DISABLED)
- One user belongs to exactly one school in MVP (no cross-school accounts).

### Student
- `firstName`, `lastName`, `admissionNo` (unique per school), `dateOfBirth?`, `gender?`
- `classId` (FK → Class) — current enrollment; history is out of MVP
- `guardianName`, `guardianPhone?`, `guardianEmail?` (plain fields, NOT a login — MVP)

## 2. Academic structure (all data, never code)

### Class
- `grade` (int 1–12; pilot seeds 6–8), `section` (e.g. "A"), `classTeacherId?` (FK → User)

### Subject
- `name` (e.g. "Science"), `code?` — rows per school (seeded from a template), never enum

### TeachingAssignment
- `teacherId` (FK → User role TEACHER), `classId`, `subjectId`
- Grants the teacher access to that class×subject's students and artifacts. Unique on (teacher, class, subject).

### Chapter (curriculum unit)
- `subjectId`, `grade`, `orderIndex`, `title`, `description?`
- `learningOutcomes` (jsonb array of strings) — good enough for MVP; no separate outcome table
- `sourceRef?` (e.g. "NCERT Class 7 Science Ch. 4")
- Seeded from NCERT/CBSE syllabus for grades 6–8; schools can add/edit their own rows.

## 3. Teacher artifacts (the product)

### LessonPlan
- `teacherId`, `classId`, `subjectId`, `chapterId`
- `title`, `status` (DRAFT/APPROVED/EXPORTED)
- `content` (jsonb, schema-validated): objectives[], bloomMapping[], openingActivity,
  mainActivities[], differentiation {support, extension}, materials[], homework?, durationMins
- `generationId?` (FK → AiGenerationLog) — null if authored manually

### Assessment
- `teacherId`, `classId`, `subjectId`, `chapterIds` (uuid[]), `title`
- `config` (jsonb: totalMarks, durationMins, difficultyMix {easy,medium,hard}, questionTypeMix)
- `status`, `generationId?`

### AssessmentQuestion
- `assessmentId`, `orderIndex`, `type` (MCQ/SHORT/LONG/FILL_BLANK/TRUE_FALSE)
- `text`, `options?` (jsonb), `answerKey`, `marks`, `difficulty`, `bloomLevel?`, `chapterId?`
- Editable individually; regenerating one question replaces one row, not the paper.

### ObservationNote (the HDG seed — most important small feature)
- `studentId`, `teacherId`, `subjectId?`, `text` (≤500 chars)
- `tags` (text[]: e.g. leadership, curiosity, needs-support, participation, creativity, collaboration)
- Capture UX budget: ≤30 seconds on a phone.

### MarkRecord
- `studentId`, `assessmentId?` (null for externally conducted tests), `subjectId`, `term`,
  `label` (e.g. "Unit Test 2"), `marksObtained`, `marksTotal`, `date`
- Manual entry + CSV import. No auto-grading in MVP.

### PtmReport (per student, per meeting)
- `studentId`, `teacherId`, `term`
- `content` (jsonb: strengths[], concerns[], talkingPoints[], suggestedHomeSupport[], questionsForParent[])
- `status`, `generationId?` — generated FROM MarkRecords + ObservationNotes; teacher edits before PTM.

### ParentReport (termly narrative report)
- `studentId`, `term`, `content` (jsonb: narrative sections per subject + overall growth summary)
- `status`, `approvedByUserId?`, `approvedAt?` — export blocked until APPROVED.

## 4. AI platform

### AiGenerationLog
- `userId`, `feature` (LESSON/ASSESSMENT/PTM/PARENT_REPORT), `promptTemplateId`, `promptVersion`
- `model`, `inputTokens`, `outputTokens`, `costUsd`, `latencyMs`
- `validationStatus` (VALID/RETRIED/FAILED), `errorCode?`
- Never stores raw student PII beyond ids; prompts reference students by first name only.

### PromptTemplate (start as versioned files in `services/api/src/ai/prompts/`, not DB)
- One per feature; version bumps recorded in git. Move to DB only if schools need customization.

## 5. Invariants (test these)

1. No query returns rows where `schoolId != currentUser.schoolId`. Ever.
2. A TEACHER sees only students in classes they have a TeachingAssignment for
   (class teachers see all subjects of their class). ADMIN/PRINCIPAL see school-wide.
3. `ParentReport`/`PtmReport` cannot reach EXPORTED without passing APPROVED with an approver id.
4. Deleting is always soft; ObservationNotes and MarkRecords are append-mostly (edit window 24h, then locked).
5. AI writes only to `content` fields of DRAFT artifacts, never to Student, MarkRecord, or ObservationNote.

## Entity relationship sketch

```
School 1─* User / Student / Class / Subject / Chapter
Class 1─* Student            TeachingAssignment: User×Class×Subject
Chapter *─1 Subject          LessonPlan *─1 Chapter
Assessment 1─* AssessmentQuestion
Student 1─* ObservationNote / MarkRecord / PtmReport / ParentReport
{LessonPlan, Assessment, PtmReport, ParentReport} *─1 AiGenerationLog
```
