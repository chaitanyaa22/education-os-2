---
name: module
description: Scaffold a new Sahayak module (registry entry, NestJS module, Next.js route group, permissions rows, event types) per MODULE_CONTRACT.md. Use when starting a new module from the roadmap, e.g. "/module student-companion". Features inside the module then run through /feature.
---

# /module <module-id> — scaffold a module on the spine

1. **Roadmap check:** confirm the module is next in `docs/product/MODULE_ROADMAP.md` sequence;
   if not, stop and tell the founder (explicit override required).
2. **Contract entry:** add the `SahayakModule` registry entry in `libs/shared/src/modules/registry.ts`
   (id, name, requiredRoles, navItems, permissions, agents, events, defaultEnabled, institutionTypes)
   per `docs/engineering/MODULE_CONTRACT.md`, deriving values from the module's PRD chapters and
   `PERMISSIONS_MATRIX.md`.
3. **API scaffold:** `services/api/src/modules/<id>/` — module class, empty controllers/services
   wired with activation guard + role guards, event emitter registrations. No business logic.
4. **Web scaffold:** `apps/web/app/(modules)/<id>/` — route group, nav registration (terminology-aware
   labels), empty landing screen with proper empty-state design.
5. **Permissions:** add the module's matrix rows to `docs/engineering/PERMISSIONS_MATRIX.md` if
   missing (or reconcile), and generate the deny-test skeletons.
6. **Verify:** builds green; module toggles on/off cleanly for a demo institution (activation test);
   nothing else breaks with it disabled.
7. **Plan features:** list the module's features from SPRINT_PLAN.md and PRD chapters, propose the
   `/feature` order to the founder, and stop — features go through their own pipeline.
