/**
 * Human Development Graph (HDG) — the spine of Sahayak.
 * See docs/engineering/DOMAIN_MODEL.md §3. Modules write to the graph by
 * emitting DevelopmentEvents on the event bus and read via the timeline API
 * (implemented in services/api HdgModule; these are the shared contracts).
 */

export const DEVELOPMENT_EVENT_TYPES = [
  'OBSERVATION_ADDED',
  'MARK_RECORDED',
  'LESSON_DELIVERED',
  'ASSESSMENT_TAKEN',
  'REPORT_APPROVED',
  'AGENT_SESSION',
  'REFLECTION',
  'GOAL_SET',
  'PROJECT_MILESTONE',
] as const;
export type DevelopmentEventType = (typeof DEVELOPMENT_EVENT_TYPES)[number];

/** Seed set from PRD ch. 17 — extended per-institution via DB rows. */
export const DEVELOPMENT_DIMENSIONS = [
  'curiosity',
  'leadership',
  'resilience',
  'collaboration',
  'communication',
  'creativity',
  'critical-thinking',
  'self-regulation',
  'empathy',
  'ai-literacy',
] as const;
export type DevelopmentDimensionCode = (typeof DEVELOPMENT_DIMENSIONS)[number];

export interface DevelopmentEventInput {
  personId: string;
  institutionId: string;
  type: DevelopmentEventType;
  sourceModule: string;
  refTable: string;
  refId: string;
  dimensions: string[];
  /** ≤200 chars, PII-light — shown on timelines. */
  summary: string;
  occurredAt: Date;
}
