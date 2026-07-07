# Sahayak Agent Platform Spec v1

One orchestrator, many configured agents. Modules contribute agents as configuration; nobody calls
the Claude API directly. Lives in `libs/ai-agents/`.

## AgentConfig

```ts
interface AgentConfig {
  id: string;                  // 'student-companion'
  module: string;              // owning module id
  roles: Role[];               // who may open a session
  persona: string;             // system-prompt persona file (versioned in prompts/)
  tools: AgentTool[];          // typed, permission-checked functions (see below)
  hdgView: HdgViewPolicy;      // which slice of the graph the agent may read
  safetyPolicy: SafetyPolicyId; // 'student-strict' | 'adult-standard'
  channels: ('TEXT'|'VOICE')[];
  model: string;               // default claude-sonnet-5
  budget: { maxTokensPerSession: number; maxCostPerUserPerDay: number };
}
```

## Orchestrator pipeline (every turn)

1. **AuthN/AuthZ:** session user, role, module enabled, agent allowed.
2. **Context assembly:** persona + terminology + HDG view (permission-filtered graph slice: e.g.
   student agent sees own chapters/plans/timeline; parent-guide sees guarded child's APPROVED data only).
3. **Input safety pass** (policy-dependent: student-strict runs classifier prompt for self-harm,
   abuse, jailbreak, PII fishing).
4. **Claude call** with typed tools. Tools are ordinary NestJS services behind the SAME permission
   guards as REST endpoints — the agent can never do what its user couldn't.
5. **Output safety pass** (student-strict: age-appropriateness, no-grades-policy, no medical/legal
   advice, escalation triggers).
6. **Persist** AgentMessage(+safetyFlags), AiGenerationLog, DevelopmentEvent (AGENT_SESSION) —
   and stream response.

## Escalation (student-strict)

Self-harm/abuse signals → empathetic scripted response + immediate notification to institution's
designated safeguarding contact (configured at onboarding, required before student-companion can be
enabled) + session flagged for the principal safety-review role. Never silent, never auto-counseling.

## Voice (channel, not subsystem)

Browser SpeechRecognition where available → Whisper API fallback; TTS via API; same pipeline,
same policies, same logs. Hinglish inputs expected — persona files include code-switching guidance.
Voice latency budget: first audio ≤3s on 4G.

## Generation copilots (lesson/assessment/PTM/report)

Same platform, `mode: 'generation'`: one-shot with zod output schema, retry-once, DRAFT status,
teacher approval downstream. Prompt templates versioned in `libs/ai-agents/prompts/<feature>/vN.md`.

## Beta agent set

| Agent | Roles | Channels | Safety |
|---|---|---|---|
| teacher-copilot (chat + 4 generation copilots) | TEACHER | TEXT | adult-standard |
| student-companion (doubts, study plan, reflection) | STUDENT | TEXT, VOICE | student-strict |
| parent-guide | PARENT | TEXT, VOICE | adult-standard + child-data scope |
| principal-analyst (ask-the-graph aggregates) | PRINCIPAL | TEXT | adult-standard, n≥5 aggregation |
