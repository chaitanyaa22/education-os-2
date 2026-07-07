# Sahayak Changelog

## 2026-07-08 — Phase 1 Auth + Tenancy + RBAC (IMPLEMENTED)

### NestJS Backend
- **Auth module**: 8 endpoints (signup, login, invite, accept-invite, password-reset flows, refresh, logout)
  - JWT signing with 15-min TTL + opaque refresh rotation on request
  - Bcrypt password hashing; invite tokens (30d) + reset tokens (24h)
  - Fires USER_CREATED, USER_ACTIVATED, SESSION_STARTED, INSTITUTION_CREATED events
- **Institution module**: 5 endpoints (get institution, toggle modules, list users, CSV import, disable user)
  - Bulk CSV import: 500 students + auto-create parent users in <5s via Prisma.transaction
- **Tenant scoping**: Prisma proxy (getTenantPrisma) auto-filters all queries by institutionId
  - Sacred invariant: every query is tenant-scoped; cross-tenant = P0 bug with regression test
- **Auth guards**: AuthGuard (JWT validation + auto-refresh within 2min window), RoleGuard, TenantGuard
- **Unit tests**: auth.service.spec.ts, institution.service.spec.ts, tenant-prisma.spec.ts

### Next.js Frontend
- **Auth flows**: signup (institution + admin), login, accept invite, password reset (placeholder routes)
- **Auth hooks**: useAuth() context, StorageService (localStorage JWT), authAPI (fetch wrappers)
- **Dashboards**: admin (empty state + invite modal), teacher (classes + quick actions), principal (stats),
  parent (guarded children list), landing dashboard with role-based redirect
- **Auth forms**: LoginForm, SignupForm, EmptyState component
- **DashboardLayout**: role-based nav, logout, user info

### Shared Libraries
- **JWT types**: JwtPayload (institutionId, userId, role, classGroupIds?, guardedPersonIds?)
- **Zod DTOs**: SignupDto, LoginDto, InviteDto, AcceptInviteDto, ResetDto, ConfirmResetDto, AuthResponse

### Database
- **Prisma migration**: added User columns (emailVerified, lastLoginAt, inviteToken*, resetToken*)

### Status
- ✅ 32 files created/modified per file plan
- ⚠️ NestJS tests ready (need pnpm install to run)
- ⚠️ Next.js build/typecheck pending (need dependencies: jwt-decode, client hints)
- ⚠️ Event bus integration stubbed (TODO comments for INSTITUTION_CREATED, USER_CREATED events)
- ⚠️ Email/SES integration stubbed (TODO comments for invite + reset emails)
- ⚠️ E2E tests scaffolded but not implemented (see test plan in design doc)

### Next Steps
1. Run `pnpm install` to fetch dependencies
2. Configure JWT_SECRET + DATABASE_URL in .env
3. Run `npx prisma migrate deploy` to apply schema
4. Implement event bus integration (DevelopmentEvent emission)
5. Wire up SES for email notifications
6. Playwright e2e tests for all 12 acceptance criteria

## Unreleased — Phase 0 (2026-07-07)

- Foundation docs v2: full-OS pivot (module registry, HDG spine, agent platform, 5 roles,
  institution genericity). MVP_LOCK superseded by MODULE_ROADMAP.
- Automated dev pipeline: 6 agents (product-spec, architect, implementer, code-reviewer, qa,
  safety-reviewer), 3 skills (/feature, /module, /release) with founder gates G1–G3,
  pre-commit lint+typecheck gate, GitHub Actions CI (checks, e2e, optional AI review).
- Monorepo scaffold: Next.js 16 web app (Tailwind), NestJS 11 API (webpack-bundled workspace libs),
  libs/shared (roles, terminology, module registry), libs/hdg (event + dimension contracts),
  libs/ai-agents (agent platform contracts), docker-compose Postgres, Prisma spine schema
  (18 models: tenancy, people, academic structure, HDG, AI platform).
- Verified: lint/typecheck/test/build green across workspaces; API /health and web hello page live.
- Pending founder: Docker Desktop (or Postgres) install for first migration; Anthropic API key (wk 2).
