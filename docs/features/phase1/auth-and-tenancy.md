# Feature Spec: Auth + Tenancy + RBAC (Phase 1, Weeks 2–4)

**Status:** Ready for Gate 1 (founder approval)  
**Module:** `core-platform` (platform spine)  
**Owner:** Product Lead  
**Timeline:** Weeks 2–4 of Phase 1 (Monday week 2 → Friday week 4)

---

## 1. Problem & Why It Matters

**Problem:** Without a robust auth + tenancy foundation, we cannot:
- Guarantee zero cross-tenant data leaks (P0 blocker for pilot trust).
- Onboard schools/coaching institutes safely (multi-tenant law in CLAUDE.md).
- Build modules sequentially; every downstream feature depends on this spine.
- Scale beyond 1 pilot; each new institution must be isolated and role-scoped.

**User impact:** 
- **Admins** need fast, frictionless staff onboarding (invite 100 teachers in one batch).
- **Principals** need visibility over their staff/students without access to office data.
- **Teachers** need to see only their assigned classes, not other teachers' students.
- **Students/Parents** need a safe, role-locked view of reports—no leaks.

**Why now:** Auth is the gating dependency for all Phase 1 modules (lessons, assessments, HDG). Without it, no feature can ship.

---

## 2. Scope (What We Build This Feature)

### 2.1 Core entities (per DOMAIN_MODEL.md)
- **Institution** (tenant record): name, type (SCHOOL/COACHING), terminology config (classGroup, term, teacher aliases).
- **User** (staff/student/parent login): email, phone, full name, role (ADMIN/PRINCIPAL/TEACHER/STUDENT/PARENT), status (INVITED/ACTIVE/DISABLED).
- **Person** (HDG node): firstName, lastName, DOB, gender; serves as the human-centric identity independent of login changes.
- **StudentProfile**: links Person → ClassGroup; tracks admission#, enrollment dates.
- **Guardianship**: PARENT User ↔ Student Person, supporting multi-student households.
- **ModuleActivation**: which modules (teacher-copilot, student-companion, etc.) are enabled per institution.

### 2.2 Authentication flow
- **First-time admin signup:** email/password, verify email (SES), auto-create Institution + User records.
- **Staff invite:** admin/principal invites teachers/staff via email with magic link + temp password; invitee sets permanent password on first login.
- **Password reset:** email-based flow using SES.
- **Session & JWT:** token includes `institutionId + userId + role` (JWT payload); every API request validates token + scopes to `institutionId`.

### 2.3 RBAC rules (per PERMISSIONS_MATRIX.md)
Encode 5 roles + their permissions into NestJS guards:
- **ADMIN:** full institution control (invite/disable users, toggle modules, view all non-classroom data).
- **PRINCIPAL:** staff supervision, view aggregate dashboards, approve reports, can read observations (duty of care).
- **TEACHER:** manage own lessons/assessments/observations in assigned classes only.
- **STUDENT:** read own timeline + approved reports; write reflections + study plans.
- **PARENT:** read child's approved reports + curated timeline; chat with parent-guide agent (future).

Every endpoint declares its required role + scope (e.g., `@RequireRole(TEACHER) @Scoped('classGroups')`).

### 2.4 Tenant isolation (sacred invariant)
- Every table row has `institutionId (indexed, PK part)`.
- Every query in NestJS filters by token's `institutionId` (Prisma tenant-scoped client).
- No cross-tenant joins, no raw SQL. Tenant leak = P0 + regression test mandatory.

### 2.5 UI (mobile-first wireframe sketches)
See Section 4.

---

## 3. Non-Goals (What We Defer)

- **SSO/OAuth** (SAML, Google Workspace): v1 uses email/password only. OAuth added in Phase 2 if pilots demand.
- **Cross-institution identity** (one teacher at multiple schools): deferred; `personId` is designed-for future, but v1 is 1:1 User ↔ Institution.
- **Mobile app**: PWA shell shipped in Phase 1; native iOS/Android deferred.
- **LDAP/Active Directory import**: schools will CSV-import or manually invite; no LDAP sync in v1.
- **Fine-grained audit logs**: DevelopmentEvents log academic actions; admin action audit added post-beta if pilots ask.
- **Seat-based licensing**: v1 is per-institution flat-rate; seat counting added later.

---

## 4. User Flow (Step-by-Step, All 5 Roles)

### 4.1 Admin: First signup (empty institution)

```
1. Visit app.sahayak.io
2. Click "Create Institution"
3. Form: email, password, institution name, type (dropdown: SCHOOL/COACHING), city
4. Submit → email verification link sent (SES)
5. Click link → email verified → redirect to admin dashboard
6. Dashboard empty state: "No staff. Invite your first teacher?"
7. Click "Invite Staff" → modal with email input + role selector
8. Enter teacher@school.com, role=TEACHER
9. Click Invite → email sent to teacher with "Join [School Name]" link + temp password
10. Admin sees "1 invite pending" badge
```

**Empty state:** "Welcome to Sahayak. Start by inviting teachers."  
**Error state:** "Email already invited" / "Invalid email" / "Rate limit (max 100/min)".

### 4.2 Teacher: Accept invite & login

```
1. Teacher receives email: "You're invited to [School Name] by [Admin]"
2. Click "Join Sahayak" → app opens, auto-fills email
3. Form: email (pre-filled, read-only), temp password (provided), new password (set by teacher)
4. Submit → password validated, User status = ACTIVE
5. JWT issued: { institutionId, userId, role: TEACHER, classGroups: [...] }
6. Redirect to teacher dashboard
7. Dashboard shows: [only their assigned classes] + "Lessons", "Assessments", "Observations"
```

**Error state:** "Invite expired (>30 days)" / "Password too weak".

### 4.3 Principal: Login & role-specific view

```
1. Same login flow as teacher (admin invites with role=PRINCIPAL)
2. JWT issued: { institutionId, userId, role: PRINCIPAL }
3. Redirect to principal dashboard
4. Dashboard shows: 
   - Aggregate: "45 students, 12 teachers, 8 classGroups"
   - Staff list: [teachers + admins], with "disable staff" action
   - View all observations (redacted names if needed; PRINCIPAL can read per matrix)
   - "Approve Reports" queue for parent/PTM reports
```

**Permission guard:** PRINCIPAL cannot create lessons/assessments (TEACHER only).

### 4.4 Student: Onboarding (auto-enrolled by admin CSV import)

```
1. Admin uploads CSV: [admissionNo, firstName, lastName, classGroup, dateOfBirth, motherEmail]
2. Rows with motherEmail → create Person + StudentProfile + User(PARENT)
3. Each parent gets email: "Your child [Student Name] is enrolled in [School Name]"
4. Parent clicks link → sets password → first login
5. Parent dashboard: [child's curated timeline] + approved reports
6. Student account: auto-created, status=ACTIVE, email=auto@institution.sahayak
   (no login flow yet; v1 student login ships in Phase 2 student-companion)
```

**Scaling note:** admin uploads 500 students → system creates 500 Person + StudentProfile + Parent User in <5s (batch insert).

### 4.5 Parent: Login & child-scoped view

```
1. Parent received invite email, sets password, logs in
2. JWT: { institutionId, userId, role: PARENT, guardedPersonIds: [studentA_id, studentB_id] }
3. Dashboard: [list of guarded children]
4. Click child → timeline (curated; only APPROVED DevelopmentEvents)
5. View: marks, approved reports, weekly digest (Phase 2)
6. Reflection/Study Plan: read-only (not PARENT-writable yet)
```

**Permission:** Parent CANNOT create/edit student records; only admin/teachers can.

---

## 5. Data (Entities Touched & Modified)

### Entities created/modified
- **Institution**: new fields `terminology` (jsonb for classGroup/term/teacher aliases), `settings` (locale, export branding).
- **User**: new field `status` (INVITED → ACTIVE → DISABLED); `emailVerified` timestamp; `lastLoginAt`.
- **Person**: new (core HDG node); firstName, lastName, DOB, gender.
- **StudentProfile**: new; links Person ↔ ClassGroup.
- **Guardianship**: new; PARENT User ↔ Person (child).
- **ModuleActivation**: new; Institution 1:many; controls which modules visible in UI per institution.

### Related (no schema change, just permissions enforced)
- **ClassGroup, Subject, Term, Chapter**: already exist (generic config); no schema change, just RBAC guards added.

---

## 6. Permissions Enforced

From PERMISSIONS_MATRIX.md, these rows are enforced in this feature:

| Resource | ADMIN | PRINCIPAL | TEACHER | STUDENT | PARENT |
|---|---|---|---|---|---|
| Institution settings/terminology | ✅ | 👁 | 👁 | ❌ | ❌ |
| Module activation | ✅ | ✅ | ❌ | ❌ | ❌ |
| Users: invite/disable | ✅ | ✅ (staff) | ❌ | ❌ | ❌ |
| ClassGroups, Subjects, Terms | ✅ | ✅ | 👁 | 👁 own | ❌ |
| Students: create/import/edit | ✅ | ✅ | 👁 assigned | 👁 self | 👁 guarded |

**NestJS guard implementation:**
```typescript
// Every endpoint declares required guards
@UseGuards(AuthGuard, RoleGuard, TenantGuard)
@RequireRole(ADMIN, PRINCIPAL)
@Scoped('institution')
getSettings(@CurrentUser() user) { ... }
```

**Tenant filter (automatic on every query):**
```typescript
// Prisma client auto-filters by user.institutionId
const users = await this.prisma.user.findMany({
  where: { institutionId: user.institutionId }
});
```

---

## 7. Events Emitted

Core DevelopmentEvents fired (to log user journey; used by analytics/agents later):

| Event | Fired when | Payload |
|---|---|---|
| USER_CREATED | Admin creates or invites a user | `{ userId, role, invitedBy, institutionId }` |
| USER_ACTIVATED | User accepts invite + sets password | `{ userId, institutionId, activatedAt }` |
| SESSION_STARTED | User logs in | `{ userId, role, institutionId, loginTime, ipAddress (anonymized) }` |
| INSTITUTION_CREATED | Admin creates institution | `{ institutionId, type, terminology }` |
| MODULE_ACTIVATED | Admin enables/disables a module | `{ institutionId, moduleId, enabled }` |

**Event bus:** in-process (no Kafka/Redis in v1 per CLAUDE.md). Events logged to `DevelopmentEvent` table for audit/replay.

---

## 8. AI Behavior

**None.** Auth is not an LLM feature. All logic is deterministic (role checks, tenant filters, JWT validation).

---

## 9. Acceptance Criteria

Each criterion maps to a test (Playwright e2e or Jest unit).

### Tenant isolation (P0 invariant)
1. **AC1:** Two institutions exist. Teacher from institution A queries `/students` → gets empty list (no students from B).  
   *Test:* `e2e/tenant-isolation.spec.ts` — create 2 institutions, seed students in A, auth as teacher in B, assert 404/empty.

2. **AC2:** Attempt to manually modify JWT to change `institutionId` → 401 Unauthorized on next API call.  
   *Test:* Jest mock JWT manipulation; mock returns invalid; service rejects.

### Authentication flow
3. **AC3:** Admin signup with email → verification email sent within 2s.  
   *Test:* Playwright e2e; intercept SES call, verify email sent.

4. **AC4:** Staff invite with role=TEACHER → JWT issued with role=TEACHER; attempt to create lesson → succeeds. JWT role=STUDENT → 403 Forbidden.  
   *Test:* E2e; two users, verify RBAC guards.

5. **AC5:** Password reset email link → valid for 24h only; after 24h, link returns 410 Gone.  
   *Test:* Jest; mock time, verify token expiry.

### RBAC enforcement
6. **AC6:** TEACHER viewing students → sees only assigned classes. PRINCIPAL viewing students → sees all classes in institution.  
   *Test:* E2e; seed 2 teachers + 2 classes, verify teacher1 sees only class1.

7. **AC7:** ADMIN disables a TEACHER user → JWT invalidated on next refresh; teacher redirected to login.  
   *Test:* E2e; disable user, attempt next API call, 401 + redirect.

### Scale & performance
8. **AC8:** Batch-create 100 staff (admin bulk invite endpoint) → completes in <5s, all emails queued.  
   *Test:* Jest; 100 user creation, measure time.

9. **AC9:** StudentProfile CSV import (500 rows) → creates 500 Person + StudentProfile + Parent User in <5s; no N+1 queries.  
   *Test:* Jest; measure DB query count + latency.

### Mobile & empty states
10. **AC10:** Login form responsive on 375px (mobile); all fields accessible, no horizontal scroll.  
    *Test:* Playwright; set viewport to 375×812, interact with form.

11. **AC11:** Empty state on admin dashboard (no staff) → displays "Invite your first teacher" CTA, button clickable.  
    *Test:* Playwright; fresh institution, verify UI text + CTA.

### Module activation
12. **AC12:** Admin disables `teacher-copilot` module → UI hides lesson/assessment tabs for all teachers in that institution.  
    *Test:* E2e; toggle module, verify UI nav removes tabs.

---

## 10. Open Questions for Founder

**These 4 decisions are founder-only; block spec approval until resolved:**

1. **Email verification on signup:** Should institution admins auto-verify email, or must they click a link?  
   *Impact:* Affects onboarding speed (1-click vs 2-click); security posture (phishing risk).  
   *Recommendation:* Auto-verify + 24h re-verification if admin email changes (balance speed + security).

2. **Teacher password on invite:** Should we send a temp password via email, or give teachers a "set password" link only?  
   *Impact:* UX friction (password in email vs link); security (if email compromised, password leaked vs URL only).  
   *Recommendation:* Magic link (set password) + no temp password in email.

3. **Parent account creation:** Should parents be auto-created when admin imports student CSV, or should parents self-sign-up on first visit?  
   *Impact:* Onboarding: auto-create is faster (admin controls everything) vs self-signup is more privacy-friendly (parent chose to join).  
   *Recommendation:* Auto-create (aligns with school control; parents can disable account later), but send clear email so parent expects it.

4. **Role assignment on invite:** Can an ADMIN invite another ADMIN, or only PRINCIPAL/TEACHER/STUDENT roles?  
   *Impact:* Governance: ADMIN-only admins vs admin-can-create-admin (risk of accidental privilege escalation).  
   *Recommendation:* ADMIN can invite ADMIN, but only one ADMIN per institution in v1 (configurable later). Keeps onboarding simple.

---

## Rollout Plan (Weeks 2–4)

- **Week 2:** Core auth (signup, login, JWT, tenant filter). 2 e2e tests passing (user flow + tenant isolation).
- **Week 3:** Staff invite + RBAC guards. Module activation. 6 more e2e tests passing.
- **Week 4:** Batch import, scale tests (AC8/9), mobile viewport, final bug fixes. All 12 ACs passing + code review.

---

## Success Metrics (Week 4 Gate 2)

- ✅ 12 acceptance criteria passing (Playwright + Jest).
- ✅ Zero tenant-isolation issues in manual testing.
- ✅ Admin can invite 100 staff in <2min (UX smooth, no timeouts).
- ✅ JWT payload validated + refreshed correctly on every request.
- ✅ Mobile login form works on 375px viewport.
- ✅ Founder tries the demo on staging, onboards a test school, invites staff, approves Go-Live.

---

## Appendix: Mobile UI Sketches

### Login screen (375px)
```
┌─────────────────────────────┐
│        [Sahayak logo]       │
│                             │
│    Welcome to Sahayak       │
│                             │
│ ┌────────────────────────┐  │
│ │  Email                 │  │
│ │  [input field]         │  │
│ └────────────────────────┘  │
│                             │
│ ┌────────────────────────┐  │
│ │  Password              │  │
│ │  [input field]         │  │
│ └────────────────────────┘  │
│                             │
│ ┌────────────────────────┐  │
│ │    Log In              │  │ [full-width button]
│ └────────────────────────┘  │
│                             │
│ Forgot password? [link]     │
│ Don't have an account?      │
│ Create institution [link]   │
└─────────────────────────────┘
```

### Admin dashboard (empty state)
```
┌─────────────────────────────┐
│ [← back] Sahayak [≡ menu]   │ [top bar]
├─────────────────────────────┤
│                             │
│  🏫 Institution Name        │
│  Type: School               │
│                             │
│  ┌───────────────────────┐  │
│  │ 👥 Invite Staff       │  │ [CTA button]
│  │                       │  │
│  │ No teachers yet.      │  │
│  │ Click above to start. │  │
│  └───────────────────────┘  │
│                             │
│  [1 invite pending]         │
│                             │
│  Recent activity:           │
│  • You invited teacher1@... │
│    2 minutes ago            │
│                             │
└─────────────────────────────┘
```

### Invite staff modal
```
┌──────────────────────────────────┐
│ Invite Staff          [✕ close]  │
├──────────────────────────────────┤
│                                  │
│ Email address                    │
│ ┌──────────────────────────────┐ │
│ │ teacher@school.com           │ │
│ └──────────────────────────────┘ │
│                                  │
│ Role                             │
│ ┌──────────────────────────────┐ │
│ │ Teacher              [v]      │ │
│ └──────────────────────────────┘ │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ Send Invite                  │ │
│ └──────────────────────────────┘ │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ Cancel                       │ │
│ └──────────────────────────────┘ │
│                                  │
└──────────────────────────────────┘
```

### Teacher dashboard (logged in)
```
┌─────────────────────────────┐
│ [≡] Sahayak    [👤 Teacher] │ [top bar]
├─────────────────────────────┤
│ Welcome, Alice              │
│                             │
│ Your Classes                │
│ ┌─────────────────────────┐ │
│ │ Class 7A                │ │ [card]
│ │ 32 students             │ │
│ │ Math, Science, English  │ │
│ └─────────────────────────┘ │
│                             │
│ ┌─────────────────────────┐ │
│ │ Quick Actions           │ │
│ │                         │ │
│ │ + New Lesson Plan       │ │
│ │ + New Assessment        │ │
│ │ + Add Observation       │ │
│ └─────────────────────────┘ │
│                             │
│ [Lessons] [Assessments] ... │ [tabs]
│                             │
└─────────────────────────────┘
```

---

---

## Gate 1 Approval Record

**Date:** 2026-07-08  
**Founder Decision:** ✅ APPROVED  
**Open Questions Resolved:**
1. Email verification: **Auto-verify on signup** (speed + security balance)
2. Teacher password: **Magic link only** (no password in email)
3. Parent auto-creation: **Auto-create on CSV import** (admin controls flow)
4. Admin role: **Allow admin-to-admin invites** (one per institution, configurable)

**Next:** Architect designs NestJS module structure, Prisma setup, JWT middleware, RBAC guards.
**Timeline:** Architect design by EOD. Implementer starts week 2.
