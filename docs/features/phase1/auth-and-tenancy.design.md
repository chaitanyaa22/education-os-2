# Design: Auth + Tenancy + RBAC (Phase 1)

## 1. Approach

JWT opaque refresh tokens rotated per-request, with minimal backend state (single Postgres token allowlist table). Alternative: long-lived refresh tokens (simpler scaling). **Chose opaque rotation for security**—prevents token reuse if intercepted; backend state negligible for 100–1000 institutions.

Every query auto-filtered by `institutionId` via Prisma tenant-scoped client. Cross-tenant query = compile-time guard failure (banned from review). STUDENT/PARENT scopes further: STUDENT scoped to self (personId), PARENT to guardedPersonIds.

Email verification: auto-verify on signup (founder decision). Teacher invite: magic link only, no temp password in email. Parent auto-created when admin CSV-imports students.

---

## 2. Schema Changes

**No breaking changes.** User table already has `role`, `status`, `passwordHash` (spec confirms existing schema). Add:

```prisma
User {
  emailVerified      DateTime?
  lastLoginAt        DateTime?
  inviteToken        String?      @unique
  inviteTokenExpiry  DateTime?
  resetToken         String?      @unique
  resetTokenExpiry   DateTime?
}
```

Institution already has `terminology`, `settings` (JSON).

**Migration:**
```sql
ALTER TABLE "User" ADD COLUMN "emailVerified" TIMESTAMP;
ALTER TABLE "User" ADD COLUMN "lastLoginAt" TIMESTAMP;
ALTER TABLE "User" ADD COLUMN "inviteToken" VARCHAR(255) UNIQUE;
ALTER TABLE "User" ADD COLUMN "inviteTokenExpiry" TIMESTAMP;
ALTER TABLE "User" ADD COLUMN "resetToken" VARCHAR(255) UNIQUE;
ALTER TABLE "User" ADD COLUMN "resetTokenExpiry" TIMESTAMP;
```

---

## 3. API Endpoints

### Auth controller

| Method | Path | Guard | DTO / Response |
|--------|------|-------|---|
| `POST` | `/auth/signup` | — | SignupDto (email, password, institutionName, type) → Institution + User + JWT |
| `POST` | `/auth/login` | — | LoginDto (email, password) → JWT token |
| `POST` | `/auth/invite` | AuthGuard, RequireRole(ADMIN, PRINCIPAL) | InviteDto (email, role) → sends email, User.status=INVITED |
| `POST` | `/auth/invite/accept` | — | AcceptInviteDto (inviteToken, password) → User.status=ACTIVE, JWT |
| `POST` | `/auth/password-reset` | — | ResetDto (email) → sends reset link |
| `POST` | `/auth/password-reset/confirm` | — | ConfirmResetDto (resetToken, newPassword) → success |
| `POST` | `/auth/refresh` | AuthGuard | — → new JWT (opaque token rotation) |
| `POST` | `/auth/logout` | AuthGuard | — → 200 OK |

### Institution controller

| Method | Path | Guard | Notes |
|--------|------|-------|---|
| `GET` | `/institution/:id` | AuthGuard, TenantGuard | read-only: terminology, settings, stats |
| `POST` | `/institution/:id/modules` | RequireRole(ADMIN) | ModuleToggleDto (moduleId, enabled) |
| `GET` | `/institution/:id/users` | RequireRole(ADMIN, PRINCIPAL) | list staff + their roles, last login |
| `POST` | `/institution/:id/users/import` | RequireRole(ADMIN) | multipart CSV → bulk create Person/StudentProfile/User(PARENT) |
| `PATCH` | `/institution/:id/users/:userId/disable` | RequireRole(ADMIN) | User.status=DISABLED, JWT invalidated on refresh |

**Zod shared DTOs** (`libs/shared/src/auth/`):

```typescript
SignupDto = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  institutionName: z.string().min(2),
  type: z.enum(['SCHOOL', 'COACHING', 'COLLEGE']),
  city: z.string().optional(),
});

InviteDto = z.object({
  email: z.string().email(),
  role: z.enum(['ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT']),
});
```

---

## 4. Events

`DevelopmentEvent` (in-process bus, logged to DB):

| Event | When | Payload |
|-------|------|---------|
| `USER_CREATED` | Admin/Principal invites user | `{ userId, role, invitedBy, institutionId }` |
| `USER_ACTIVATED` | User accepts invite + sets password | `{ userId, institutionId, activatedAt }` |
| `SESSION_STARTED` | User logs in | `{ userId, role, institutionId, loginTime }` |
| `INSTITUTION_CREATED` | Admin signs up (first user) | `{ institutionId, type, name }` |
| `MODULE_ACTIVATED` | Admin toggles module | `{ institutionId, moduleId, enabled }` |
| `USER_DISABLED` | Admin disables staff | `{ userId, institutionId, disabledBy }` |

---

## 5. Web (Next.js 16)

**Routes** (`apps/web/app/`):

- `auth/signup` — CreateInstitution form (email, password, name, type)
- `auth/login` — LoginForm (email, password)
- `auth/invite/accept` — AcceptInviteForm (inviteToken in URL, set password)
- `auth/reset-password` — ResetPasswordRequest (email)
- `auth/reset-password/confirm` — ConfirmReset (resetToken in URL, new password)
- `(dashboard)/admin` — AdminDashboard (empty state + "Invite Staff" button)
- `(dashboard)/admin/invite` — InviteStaffModal (email, role dropdown)
- `(dashboard)/teacher` — TeacherDashboard (classes, quick actions)
- `(dashboard)/principal` — PrincipalDashboard (staff list, aggregate stats)
- `(dashboard)/parent` — ParentDashboard (child timeline cards)

**Shared components** (`apps/web/components/auth/`):

- `LoginForm.tsx` — email/password, error handling, "Forgot password?" link
- `InviteStaffModal.tsx` — email, role select, sends invite
- `EmptyState.tsx` — "No staff yet. Invite your first teacher."
- `DashboardLayout.tsx` — role-based nav (hide tabs per module activation)

**State & hooks** (`apps/web/lib/auth.ts`):

```typescript
useAuth() — hook:
  - JWT stored in localStorage (key: `sahayak_token`)
  - User context: { userId, role, institutionId, fullName, guardedPersonIds? }
  - login(email, password) → validates zod, calls POST /auth/login, stores JWT
  - logout() → clear JWT, redirect to /auth/login
  - refreshToken() — called on JWT expiry (timer in useEffect)
  - isAuthorized(requiredRole) → boolean check
```

Provider wraps `apps/web/app/layout.tsx` for global auth state.

---

## 6. NestJS Module Structure

```
services/api/src/modules/
  auth/
    auth.controller.ts      (6 endpoints: signup, login, invite, accept, reset, refresh)
    auth.service.ts         (JWT sign/verify, password hashing [bcrypt], token generation)
    auth.guard.ts           (AuthGuard: validate JWT, refresh on expiry; RoleGuard, TenantGuard)
    auth.dto.ts             (Zod: SignupDto, LoginDto, InviteDto, etc.)
    auth.module.ts
    auth.service.spec.ts    (unit: password hashing, JWT sign/verify, invite token TTL)

  institution/
    institution.controller.ts    (CRUD, module toggle, user list, CSV import)
    institution.service.ts       (CSV parsing, bulk user creation via Prisma.transaction)
    institution.dto.ts
    institution.module.ts

  common/
    tenant/
      tenant-prisma.ts      (factory: getTenantPrisma(user) returns scoped client)
      tenant.guard.ts       (TenantGuard: attach institutionId to request, filter queries)
      tenant.middleware.ts  (apply to app)
      tenant.spec.ts        (e2e: 2 institutions, teacher A queries B's students → empty/403)

  guards.ts                  (RoleGuard, RequireRole decorator)

libs/shared/src/
  auth/
    jwt-payload.ts          (JwtPayload type: institutionId, userId, role, classGroupIds?, guardedPersonIds?)
    jwt-contracts.ts        (zod schemas for FE/BE validation)
    roles.ts                (Role enum, PERMISSIONS dict)
```

---

## 7. JWT Payload & Middleware

```typescript
JWT = sign({
  institutionId: string,
  userId: string,
  role: Role,
  classGroupIds?: string[],       // TEACHER only
  guardedPersonIds?: string[],    // PARENT only
  iat: number,
  exp: number,                     // 15 min (refresh every 12 min)
}, process.env.JWT_SECRET, { algorithm: 'HS256' });
```

**On every request:** AuthGuard validates JWT, checks expiry, refreshes if within 2-min window (opaque token rotation), attaches `user` + `institutionId` to request, rejects 401 if invalid.

---

## 8. Tenant Scoping (Sacred Invariant)

```typescript
// tenant-prisma.ts
export function getTenantPrisma(user: JwtPayload) {
  return new Proxy(prisma, {
    get: (target, prop) => {
      if (prop === 'user' || prop === '$transaction' || typeof target[prop] !== 'function') {
        return target[prop];
      }
      // Wrap model queries to auto-filter by institutionId
      return (...args) => {
        const [where, ...rest] = args[0];
        return target[prop]({
          ...args[0],
          where: { ...where, institutionId: user.institutionId },
        }, ...rest);
      };
    },
  });
}

// Usage in any service:
const users = await this.getTenantPrisma(user).user.findMany({ where: { role: 'TEACHER' } });
// Automatically filters: where: { role: 'TEACHER', institutionId: user.institutionId }
```

**Test** (`e2e/tenant-isolation.spec.ts`):
- Create 2 institutions, seed students in A
- Auth as teacher in B
- Query `/students` → 403 or empty (no students from A visible)
- Manually modify JWT institutionId → next API call → 401 Unauthorized

---

## 9. File Plan

**Create:**
- `services/api/src/modules/auth/` (controller, service, guard, dto, module, spec)
- `services/api/src/modules/institution/` (controller, service, dto, module, spec)
- `services/api/src/common/tenant/` (tenant-prisma, guard, middleware, spec)
- `apps/web/app/auth/` (signup, login, invite/accept, reset-password routes + pages)
- `apps/web/app/(dashboard)/(admin|teacher|principal|parent)/` (layout, dashboard pages)
- `apps/web/components/auth/` (LoginForm, InviteStaffModal, EmptyState, DashboardLayout)
- `libs/shared/src/auth/` (JWT types, Zod schemas, roles)

**Modify:**
- `services/api/src/app.module.ts` — register AuthModule, InstitutionModule, TenantMiddleware
- `apps/web/app/layout.tsx` — wrap with `<AuthProvider>`
- `services/api/prisma/schema.prisma` — add User columns (migration file generated)

---

## 10. Test Plan

**Unit** (`*.spec.ts`):
- AuthService: bcrypt hash/verify, JWT sign/verify, invite token TTL (30 days), reset token TTL (24h)
- InstitutionService: CSV parsing (500 rows), bulk Prisma.transaction

**Integration** (`*.integration.spec.ts`):
- AuthGuard: valid JWT passes, invalid/expired fails, refresh works
- TenantGuard: queries auto-filtered, no institutionId leakage

**E2E** (`e2e/`, Playwright):
- Admin signup → institution created → dashboard empty state → "Invite Staff" CTA works
- Teacher accept invite (magic link) → login → sees only assigned classes
- Principal login → sees all staff
- Tenant isolation: 2 institutions, teacher A queries B's students → 403/empty
- CSV import 500 students → <5s, all Parent users created
- JWT expiry → refresh works
- Mobile viewport (375px) → login form responsive, no horizontal scroll

---

## 11. Risks

- **JWT refresh latency:** opaque rotation adds per-request backend call. Mitigate: async refresh in service worker; monitor p95 latency in staging.
- **Email delivery SES delays:** invite links may arrive late. Mitigate: "Resend invite" button, clear email status UI.
- **CSV N+1 queries:** bulk import 500 students without batching = slow. Mitigate: Prisma.transaction with createMany.
- **Mobile keyboard:** login form input covered on small screens. Test on real 375px device; adjust viewport/focus handling.
- **Token theft via XSS:** JWT in localStorage vulnerable. Mitigate: CSP headers, no inline script, sanitize all user input.

---

## Design Approval Record

**Date:** 2026-07-08  
**Founder Decision:** ✅ APPROVED  
**Next Phase:** Implementer writes NestJS + Next.js code per file plan.  
**Timeline:** Week 2 implementation (code + tests + staging demo ready by end of week 4 for Gate 3 review).

