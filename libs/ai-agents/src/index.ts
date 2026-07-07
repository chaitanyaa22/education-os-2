import type { Role } from '@sahayak/shared';

/**
 * Agent platform contracts — see docs/engineering/AGENT_PLATFORM_SPEC.md.
 * One orchestrator (services/api AiModule), many configured agents.
 * Modules contribute AgentConfigs; nobody calls the Claude API directly.
 */

export type SafetyPolicyId = 'student-strict' | 'adult-standard';
export type AgentChannel = 'TEXT' | 'VOICE';

export interface HdgViewPolicy {
  /** Which DevelopmentEvent types this agent may read from the person's timeline. */
  eventTypes: string[];
  /** 'self' = session user's person; 'guarded' = guardianship-linked persons; 'assigned' = teaching assignments. */
  personScope: 'self' | 'guarded' | 'assigned' | 'institution-aggregate';
  /** Only APPROVED artifacts are visible unless explicitly widened (teacher's own drafts). */
  includeDrafts: boolean;
}

export interface AgentBudget {
  maxTokensPerSession: number;
  maxCostPerUserPerDayUsd: number;
}

export interface AgentConfig {
  id: string;
  module: string;
  roles: Role[];
  /** Persona file under libs/ai-agents/prompts/<id>/persona.vN.md */
  persona: string;
  tools: string[];
  hdgView: HdgViewPolicy;
  safetyPolicy: SafetyPolicyId;
  channels: AgentChannel[];
  model: string;
  budget: AgentBudget;
}

export const DEFAULT_MODEL = 'claude-sonnet-5';
