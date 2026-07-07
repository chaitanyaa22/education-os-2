# Sahayak Module Contract

Every capability is a module on the platform spine. A module is: one NestJS module
(`services/api/src/modules/<id>/`), one Next.js route group (`apps/web/app/(modules)/<id>/`),
and one registry entry. Future PRD chapters land as new modules with zero spine changes.

## Registry entry (in `libs/shared/src/modules/registry.ts`)

```ts
interface SahayakModule {
  id: string;                       // 'teacher-copilot'
  name: string;                     // display name (terminology-aware)
  version: string;
  requiredRoles: Role[];            // who can see any of it
  navItems: NavItem[];              // per-role navigation contributions
  permissions: PermissionDecl[];    // resource×role×action rows (mirrors PERMISSIONS_MATRIX)
  agents?: AgentConfig[];           // stakeholder agents this module contributes
  events: { emits: EventType[]; listensTo: EventType[] };
  defaultEnabled: boolean;          // on new institutions
  institutionTypes: InstitutionType[]; // SCHOOL | COACHING | COLLEGE
}
```

## Rules

1. **Isolation:** a module owns its tables. Cross-module data flows only via the event bus or the
   HDG API (`libs/hdg`). Direct imports of another module's services/repositories fail review.
2. **Toggle-safe:** disabling a module (ModuleActivation) removes its nav, blocks its endpoints
   (guard checks activation), and must not break any other module. Playwright suite runs a
   "modules off" pass for each module.
3. **Terminology-aware:** all user-facing strings go through the terminology layer
   (`institution.terminology`) — a coaching institute sees "Batch", a school sees "Class".
4. **HDG citizenship:** every meaningful action emits a DevelopmentEvent with dimension tags where
   applicable. A module that writes no events is a dashboard, not a module — justify in its spec.
5. **Agents via platform:** modules define agents as AgentConfig (see AGENT_PLATFORM_SPEC.md),
   never by calling the Claude API directly.
6. **Spec first:** each module has `docs/features/<module>/` specs that pass Gate 1 before code.

## Beta module set (build order in SPRINT_PLAN.md)

`teacher-copilot` → `student-companion` → `parent-portal` → `principal-intelligence` → `admin-office`

## Known future modules (designed-for, not built)

`career-coach`, `life-coach`, `wellbeing`, `projects-portfolio`, `xr-labs`, `alumni-graph`,
`government-reporting`, `multi-board-curriculum` — each maps to PRD chapters in `docs/prd/`.
