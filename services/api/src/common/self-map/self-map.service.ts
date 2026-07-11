import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../llm/llm.service';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const PatternsSchema = z.object({
  dominantPatterns: z.array(z.string().min(5).max(120)).max(4),
  currentFocus: z.string().min(5).max(160),
});

export interface SelfMapSnapshot {
  bloomProfile: Record<string, { correct: number; total: number }>;
  reasoningProfile: Record<string, { correct: number; total: number }>;
  processMetrics: { avgTimeMs: number | null; avgAnswerChanges: number | null; attempts: number };
  dominantPatterns: string[];
  strengthDimensions: string[];
  growthEdges: string[];
  currentFocus: string | null;
  sourceCounts: Record<string, number>;
  lastRebuiltAt: Date;
}

/**
 * The Learner Self-Map: a distilled, portable projection over the HDG that
 * EVERY AI surface reads and carries forward (tutor, quiz feedback, career,
 * continuation coach). Deterministic aggregation + one LLM summarization pass.
 * "Seen, not labeled": patterns are phrased as observations, never labels.
 */
@Injectable()
export class SelfMapService {
  private readonly logger = new Logger(SelfMapService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
  ) {}

  /** Rebuild the self-map for a person. Called after grading and extraction runs. */
  async rebuild(user: JwtPayload, personId: string): Promise<void> {
    try {
      const [responses, approvedSignals, events, reflectionCount, observationCount] =
        await Promise.all([
          this.prisma.quizResponse.findMany({
            where: {
              attempt: { personId, institutionId: user.institutionId, status: 'GRADED' },
            },
            include: { question: { select: { bloomLevel: true, reasoningType: true } } },
          }),
          this.prisma.developmentSignal.findMany({
            where: { personId, institutionId: user.institutionId, status: 'APPROVED' },
            orderBy: { reviewedAt: 'desc' },
            take: 20,
          }),
          this.prisma.developmentEvent.findMany({
            where: { personId, institutionId: user.institutionId },
            select: { dimensions: true },
            orderBy: { occurredAt: 'desc' },
            take: 200,
          }),
          this.prisma.reflection.count({
            where: { personId, institutionId: user.institutionId, deletedAt: null },
          }),
          this.prisma.observationNote.count({
            where: { personId, institutionId: user.institutionId, deletedAt: null },
          }),
        ]);

      // ---- deterministic aggregation ----
      const bloomProfile: Record<string, { correct: number; total: number }> = {};
      const reasoningProfile: Record<string, { correct: number; total: number }> = {};
      let timeSum = 0;
      let timeN = 0;
      let changesSum = 0;
      let changesN = 0;
      const attemptIds = new Set<string>();

      for (const r of responses) {
        attemptIds.add(r.attemptId);
        const b = r.question.bloomLevel;
        const t = r.question.reasoningType;
        bloomProfile[b] ??= { correct: 0, total: 0 };
        reasoningProfile[t] ??= { correct: 0, total: 0 };
        bloomProfile[b].total += 1;
        reasoningProfile[t].total += 1;
        if (r.isCorrect) {
          bloomProfile[b].correct += 1;
          reasoningProfile[t].correct += 1;
        }
        const meta = r.processMeta as { timeMs?: number; answerChanges?: number } | null;
        if (meta?.timeMs !== undefined && meta.timeMs !== null) {
          timeSum += meta.timeMs;
          timeN += 1;
        }
        if (meta?.answerChanges !== undefined && meta.answerChanges !== null) {
          changesSum += meta.answerChanges;
          changesN += 1;
        }
      }

      // strengths = dimensions with the most evidence (events + approved signals)
      const dimCounts: Record<string, number> = {};
      for (const e of events) for (const d of e.dimensions) dimCounts[d] = (dimCounts[d] || 0) + 1;
      for (const s of approvedSignals) dimCounts[s.dimensionCode] = (dimCounts[s.dimensionCode] || 0) + 2;
      const strengthDimensions = Object.entries(dimCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([d]) => d);

      // growth edges: weakest bloom/reasoning areas with enough data + statements from signals
      const growthEdges: string[] = [];
      const weakBloom = Object.entries(bloomProfile)
        .filter(([, s]) => s.total >= 2 && s.correct / s.total < 0.6)
        .sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)[0];
      if (weakBloom) growthEdges.push(`${weakBloom[0].toLowerCase()}-level questions`);
      const weakReasoning = Object.entries(reasoningProfile)
        .filter(([, s]) => s.total >= 2 && s.correct / s.total < 0.6)
        .sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)[0];
      if (weakReasoning && !growthEdges.includes(`${weakReasoning[0]} reasoning`)) {
        growthEdges.push(`${weakReasoning[0]} reasoning`);
      }

      const sourceCounts = {
        quizAttempts: attemptIds.size,
        reflections: reflectionCount,
        observations: observationCount,
        approvedSignals: approvedSignals.length,
      };

      // ---- one LLM summarization pass (patterns + focus), only when there is data ----
      let dominantPatterns: string[] = [];
      let currentFocus: string | null = null;
      const hasData = attemptIds.size > 0 || approvedSignals.length > 0;
      if (hasData) {
        try {
          const summaryInput = `Quiz performance by cognitive level: ${JSON.stringify(bloomProfile)}
Reasoning-type accuracy: ${JSON.stringify(reasoningProfile)}
Avg time per question: ${timeN ? Math.round(timeSum / timeN / 1000) + 's' : 'n/a'}; avg answer changes: ${changesN ? (changesSum / changesN).toFixed(1) : 'n/a'}
Teacher-approved development signals (newest first):
${approvedSignals.map((s) => `- [${s.dimensionCode}] ${s.editedStatement || s.statement}`).join('\n') || '(none yet)'}`;

          const result = await this.llm.completeJson({
            user,
            feature: 'selfmap.rebuild',
            promptVersion: 'v1',
            maxTokens: 500,
            messages: [
              {
                role: 'user',
                content: `You summarize a middle-school student's LEARNING PATTERNS from evidence. Rules: observations of behaviour only — no labels, no IQ/intelligence language, no comparisons, no diagnoses; phrase as "tends to...", "shows...", "revises...". Max 4 short patterns + one current growth focus phrased as an invitation.

Evidence:
${summaryInput}

Return JSON: {"dominantPatterns": ["..."], "currentFocus": "..."}`,
              },
            ],
            schema: PatternsSchema,
          });
          dominantPatterns = result.dominantPatterns;
          currentFocus = result.currentFocus;
        } catch (e) {
          this.logger.warn(`self-map LLM pass failed for ${personId}: ${e instanceof Error ? e.message : e}`);
        }
      }

      await this.prisma.learnerSelfMap.upsert({
        where: { personId },
        update: {
          bloomProfile,
          reasoningProfile,
          processMetrics: {
            avgTimeMs: timeN ? Math.round(timeSum / timeN) : null,
            avgAnswerChanges: changesN ? Number((changesSum / changesN).toFixed(1)) : null,
            attempts: attemptIds.size,
          },
          dominantPatterns,
          strengthDimensions,
          growthEdges,
          currentFocus,
          sourceCounts,
          lastRebuiltAt: new Date(),
        },
        create: {
          institutionId: user.institutionId,
          personId,
          bloomProfile,
          reasoningProfile,
          processMetrics: {
            avgTimeMs: timeN ? Math.round(timeSum / timeN) : null,
            avgAnswerChanges: changesN ? Number((changesSum / changesN).toFixed(1)) : null,
            attempts: attemptIds.size,
          },
          dominantPatterns,
          strengthDimensions,
          growthEdges,
          currentFocus,
          sourceCounts,
        },
      });
    } catch (e) {
      // A self-map failure must never break the calling flow (grading, approval)
      this.logger.error(`self-map rebuild failed for ${personId}: ${e instanceof Error ? e.message : e}`);
    }
  }

  async get(institutionId: string, personId: string) {
    return this.prisma.learnerSelfMap.findFirst({ where: { personId, institutionId } });
  }

  /**
   * Compact context block other agents inject into their prompts —
   * the "carry it forward" mechanism. Returns '' when no map exists.
   */
  async getContextBlock(institutionId: string, personId: string): Promise<string> {
    const map = await this.get(institutionId, personId);
    if (!map) return '';
    const parts: string[] = [];
    if (map.dominantPatterns.length) parts.push(`Learning patterns: ${map.dominantPatterns.join('; ')}`);
    if (map.growthEdges.length) parts.push(`Current growth edges: ${map.growthEdges.join(', ')}`);
    if (map.currentFocus) parts.push(`Current focus: ${map.currentFocus}`);
    if (!parts.length) return '';
    return `\nWhat you know about this student so far (from their own work — use it to personalize, never to label or limit them):\n${parts.map((p) => `- ${p}`).join('\n')}`;
  }
}
