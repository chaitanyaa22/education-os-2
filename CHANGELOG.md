# Sahayak Changelog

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
