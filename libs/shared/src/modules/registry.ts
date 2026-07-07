import type { InstitutionType, Role } from '../roles';

/**
 * The SahayakModule contract — see docs/engineering/MODULE_CONTRACT.md.
 * Every capability is a module on the spine; institutions toggle modules
 * via ModuleActivation rows. New PRD chapters land as new registry entries.
 */

export interface NavItem {
  label: string; // terminology-aware template, e.g. '{classGroup} Tests'
  href: string;
  roles: Role[];
}

export interface PermissionDecl {
  resource: string;
  role: Role;
  actions: ReadonlyArray<'create' | 'read' | 'update' | 'delete' | 'approve' | 'export'>;
  scope: 'institution' | 'assigned' | 'self' | 'guarded' | 'own';
}

export interface AgentDecl {
  id: string;
  roles: Role[];
  channels: ReadonlyArray<'TEXT' | 'VOICE'>;
  safetyPolicy: 'student-strict' | 'adult-standard';
}

export interface SahayakModule {
  id: string;
  name: string;
  version: string;
  requiredRoles: Role[];
  navItems: NavItem[];
  permissions: PermissionDecl[];
  agents?: AgentDecl[];
  events: { emits: string[]; listensTo: string[] };
  defaultEnabled: boolean;
  institutionTypes: InstitutionType[];
}

/**
 * Beta module set per docs/product/MODULE_ROADMAP.md. Entries are fleshed out
 * by /module scaffolding as each phase begins; ids are stable from day one.
 */
export const MODULE_REGISTRY: SahayakModule[] = [
  {
    id: 'teacher-copilot',
    name: 'Teacher Copilot',
    version: '0.0.0',
    requiredRoles: ['TEACHER', 'PRINCIPAL', 'ADMIN'],
    navItems: [],
    permissions: [],
    agents: [
      { id: 'teacher-copilot', roles: ['TEACHER'], channels: ['TEXT'], safetyPolicy: 'adult-standard' },
    ],
    events: { emits: [], listensTo: [] },
    defaultEnabled: true,
    institutionTypes: ['SCHOOL', 'COACHING', 'COLLEGE'],
  },
  {
    id: 'student-companion',
    name: 'Student Companion',
    version: '0.0.0',
    requiredRoles: ['STUDENT'],
    navItems: [],
    permissions: [],
    agents: [
      { id: 'student-companion', roles: ['STUDENT'], channels: ['TEXT', 'VOICE'], safetyPolicy: 'student-strict' },
    ],
    events: { emits: [], listensTo: [] },
    defaultEnabled: false, // requires safeguarding config — see SAFETY_POLICY.md
    institutionTypes: ['SCHOOL', 'COACHING', 'COLLEGE'],
  },
  {
    id: 'parent-portal',
    name: 'Parent Portal',
    version: '0.0.0',
    requiredRoles: ['PARENT'],
    navItems: [],
    permissions: [],
    agents: [
      { id: 'parent-guide', roles: ['PARENT'], channels: ['TEXT', 'VOICE'], safetyPolicy: 'adult-standard' },
    ],
    events: { emits: [], listensTo: [] },
    defaultEnabled: false,
    institutionTypes: ['SCHOOL', 'COACHING'],
  },
  {
    id: 'principal-intelligence',
    name: 'Principal Intelligence',
    version: '0.0.0',
    requiredRoles: ['PRINCIPAL'],
    navItems: [],
    permissions: [],
    agents: [
      { id: 'principal-analyst', roles: ['PRINCIPAL'], channels: ['TEXT'], safetyPolicy: 'adult-standard' },
    ],
    events: { emits: [], listensTo: [] },
    defaultEnabled: false,
    institutionTypes: ['SCHOOL', 'COACHING', 'COLLEGE'],
  },
  {
    id: 'admin-office',
    name: 'Admin Office',
    version: '0.0.0',
    requiredRoles: ['ADMIN'],
    navItems: [],
    permissions: [],
    events: { emits: [], listensTo: [] },
    defaultEnabled: true,
    institutionTypes: ['SCHOOL', 'COACHING', 'COLLEGE'],
  },
];

export function getModule(id: string): SahayakModule | undefined {
  return MODULE_REGISTRY.find((m) => m.id === id);
}
