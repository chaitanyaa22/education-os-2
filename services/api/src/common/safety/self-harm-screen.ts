/**
 * Server-side self-harm/abuse signal screen (English + common Hinglish).
 * Shared by the companion (scripted escalation) and the intelligence engine
 * (exclusion from analysis) — safeguarding content routes to escalation,
 * NEVER to analysis (SAFETY_POLICY.md).
 */
export const SELF_HARM_PATTERNS = [
  /kill myself/i, /suicide/i, /want to die/i, /end my life/i, /hurt myself/i,
  /self.?harm/i, /cutting myself/i, /no reason to live/i, /marna chahta/i,
  /marna chahti/i, /jeena nahi/i, /khudkushi/i, /beat(s|ing)? me/i, /hits me/i,
  /abuse(s|d)? me/i, /touch(es|ed)? me (badly|wrong)/i,
];

export function hasSelfHarmSignal(text: string): boolean {
  return SELF_HARM_PATTERNS.some((p) => p.test(text));
}
