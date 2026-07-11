import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { LlmService } from '../../common/llm/llm.service';
import { SelfMapService } from '../../common/self-map/self-map.service';
import { hasSelfHarmSignal } from '../../common/safety/self-harm-screen';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const EXTRACTOR_VERSION = 'extractor-v1';
const MIN_EVIDENCE_ITEMS = 3;
const MAX_SIGNALS_PER_RUN = 5;

const DIMENSION_CODES = [
  'ACADEMIC_MASTERY',
  'COMMUNICATION',
  'CRITICAL_THINKING',
  'CREATIVITY',
  'LEADERSHIP_COLLABORATION',
  'SELF_DIRECTED_LEARNING',
  'DIGITAL_AI_LITERACY',
  'PURPOSE_CHARACTER',
] as const;

/**
 * Hard ethical line (PRD): no IQ/intelligence labels, no comparisons,
 * no diagnoses, no rankings — enforced by regex regardless of the model.
 */
const BANNED_TERMS =
  /\b(iq|intelligence quotient|genius|gifted|dumb|stupid|slow learner|weak student|disorder|diagnos\w*|adhd|autis\w*|dyslex\w*|depress\w*|anxiet\w*|rank(ed|ing)?|better than|worse than|smarter|top of|bottom of)\b/i;

const ExtractedSignalsSchema = z.object({
  signals: z
    .array(
      z.object({
        dimensionCode: z.enum(DIMENSION_CODES),
        subDimension: z.string().max(60).optional(),
        statement: z.string().min(15).max(300),
        confidence: z.number().min(0).max(1),
        rationale: z.string().min(15).max(600),
        theoryBasis: z.string().max(80).optional(),
        evidenceRefs: z.array(z.string()).min(1),
      }),
    )
    .max(8),
});

interface EvidenceItem {
  refTable: string;
  refId: string;
  occurredAt: Date;
  text: string; // what the model sees
  excerpt: string; // <=200 chars, stored on the signal
}

@Injectable()
export class IntelligenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly selfMap: SelfMapService,
  ) {}

  // ---------- evidence gathering ----------

  private async gatherEvidence(user: JwtPayload, personId: string, since: Date): Promise<EvidenceItem[]> {
    const [reflections, attempts, observations, studentUser] = await Promise.all([
      this.prisma.reflection.findMany({
        where: { personId, institutionId: user.institutionId, deletedAt: null, createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      this.prisma.quizAttempt.findMany({
        where: { personId, institutionId: user.institutionId, status: 'GRADED', gradedAt: { gte: since } },
        include: {
          quiz: { select: { title: true, topic: true, totalMarks: true } },
          responses: { include: { question: { select: { bloomLevel: true, reasoningType: true, type: true, prompt: true } } } },
        },
        orderBy: { gradedAt: 'desc' },
        take: 10,
      }),
      this.prisma.observationNote.findMany({
        where: { personId, institutionId: user.institutionId, deletedAt: null, createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      this.prisma.user.findFirst({
        where: { personId, institutionId: user.institutionId, role: 'STUDENT' },
        select: { id: true },
      }),
    ]);

    // Companion messages: student-authored, SAFETY-FLAGGED MESSAGES EXCLUDED —
    // safeguarding content routes to escalation, never to analysis (hard PRD line).
    const messages = studentUser
      ? await this.prisma.agentMessage.findMany({
          where: {
            session: { userId: studentUser.id, institutionId: user.institutionId },
            role: 'user',
            safetyFlags: { equals: null as never },
            createdAt: { gte: since },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        })
      : [];

    const items: EvidenceItem[] = [];

    for (const r of reflections) {
      // Safeguarding content never reaches analysis — it routes to escalation only
      if (hasSelfHarmSignal(r.text)) continue;
      items.push({
        refTable: 'Reflection',
        refId: r.id,
        occurredAt: r.createdAt,
        text: `Student reflection ("${r.prompt}"): ${r.text}`,
        excerpt: r.text.slice(0, 200),
      });
    }

    for (const a of attempts) {
      const bloom: Record<string, { c: number; t: number }> = {};
      const processBits: string[] = [];
      const saTexts: string[] = [];
      for (const resp of a.responses) {
        const b = resp.question.bloomLevel;
        bloom[b] ??= { c: 0, t: 0 };
        bloom[b].t += 1;
        if (resp.isCorrect) bloom[b].c += 1;
        const meta = resp.processMeta as { timeMs?: number; answerChanges?: number } | null;
        if (meta?.answerChanges && meta.answerChanges >= 4) {
          processBits.push(`revised an answer ${meta.answerChanges} times`);
        }
        if (resp.question.type === 'SHORT_ANSWER' && resp.answerText) {
          saTexts.push(`Q: ${resp.question.prompt.slice(0, 80)} — student wrote: "${resp.answerText.slice(0, 200)}"`);
        }
      }
      const bloomStr = Object.entries(bloom)
        .map(([k, v]) => `${k.toLowerCase()} ${v.c}/${v.t}`)
        .join(', ');
      const text = `Quiz "${a.quiz.title}" (${a.quiz.topic}): scored ${Number(a.marksObtained)}/${Number(a.quiz.totalMarks)}. By level: ${bloomStr}.${processBits.length ? ` Process: ${processBits.join('; ')}.` : ''}${saTexts.length ? `\nWritten answers:\n${saTexts.join('\n')}` : ''}`;
      items.push({
        refTable: 'QuizAttempt',
        refId: a.id,
        occurredAt: a.gradedAt ?? a.startedAt,
        text,
        excerpt: `Scored ${Number(a.marksObtained)}/${Number(a.quiz.totalMarks)} on ${a.quiz.title} (${bloomStr})`.slice(0, 200),
      });
    }

    for (const o of observations) {
      items.push({
        refTable: 'ObservationNote',
        refId: o.id,
        occurredAt: o.createdAt,
        text: `Teacher observation${o.tags.length ? ` [${o.tags.join(', ')}]` : ''}: ${o.text}`,
        excerpt: o.text.slice(0, 200),
      });
    }

    for (const m of messages) {
      items.push({
        refTable: 'AgentMessage',
        refId: m.id,
        occurredAt: m.createdAt,
        text: `Student asked the study companion: "${m.content.slice(0, 300)}"`,
        excerpt: m.content.slice(0, 200),
      });
    }

    return items.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()).slice(0, 40);
  }

  // ---------- extraction ----------

  async analyzeStudent(user: JwtPayload, personId: string, trigger: 'MANUAL' | 'SCHEDULED' = 'MANUAL') {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!person) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND', message: 'Student not found' });

    // Watermark: last finished run for this person, else 60 days back
    const lastRun = await this.prisma.extractionRun.findFirst({
      where: { personId, institutionId: user.institutionId, status: 'DONE' },
      orderBy: { finishedAt: 'desc' },
    });
    const since = lastRun?.finishedAt ?? new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

    const evidence = await this.gatherEvidence(user, personId, since);
    if (evidence.length < MIN_EVIDENCE_ITEMS) {
      await this.prisma.extractionRun.create({
        data: {
          institutionId: user.institutionId,
          personId,
          trigger,
          status: 'SKIPPED',
          inputsCount: evidence.length,
          finishedAt: new Date(),
        },
      });
      return {
        status: 'SKIPPED',
        inputsCount: evidence.length,
        signalsProposed: 0,
        message: `Not enough new activity since the last analysis (${evidence.length} item${evidence.length === 1 ? '' : 's'}, need ${MIN_EVIDENCE_ITEMS}).`,
      };
    }

    const run = await this.prisma.extractionRun.create({
      data: {
        institutionId: user.institutionId,
        personId,
        trigger,
        status: 'RUNNING',
        inputsCount: evidence.length,
      },
    });

    try {
      const evidenceBlock = evidence
        .map((e) => `[id: ${e.refId}] (${e.refTable}, ${e.occurredAt.toISOString().slice(0, 10)})\n${e.text}`)
        .join('\n\n');

      const prompt = `You analyze a middle-school student's learning interactions and propose DEVELOPMENT HYPOTHESES — never facts, never labels.

Student first name: ${person.firstName}

HARD RULES (violating any = the signal is discarded):
- Each signal is a HYPOTHESIS phrased with "shows emerging/growing/consistent..." language
- NO intelligence/IQ language, NO comparisons with other students, NO personality labels, NO mental-health or medical language, NO rankings
- Every signal MUST cite at least one evidence id from the list below (use the exact id strings)
- Ground each signal in a named learning/developmental theory where honest: Bloom's taxonomy levels, Vygotsky ZPD/scaffolding, metacognition, retrieval practice, growth mindset, self-determination theory
- confidence reflects how strongly the evidence supports the hypothesis (0.3 weak - 0.9 strong); be conservative
- Prefer signals about HOW the student learns (process, persistence, self-correction, curiosity, communication of reasoning) over what they scored

The 8 dimension codes (choose the best fit per signal):
ACADEMIC_MASTERY (subject knowledge & application) · COMMUNICATION (expressing ideas) · CRITICAL_THINKING (reasoning, problem solving) · CREATIVITY (idea generation, experimentation) · LEADERSHIP_COLLABORATION (teamwork, initiative) · SELF_DIRECTED_LEARNING (reflection, curiosity, agency) · DIGITAL_AI_LITERACY (tool use, verification) · PURPOSE_CHARACTER (empathy, responsibility)

Evidence (newest first):
${evidenceBlock}

Propose at most ${MAX_SIGNALS_PER_RUN} signals. Return JSON:
{"signals":[{"dimensionCode":"...","subDimension":"...","statement":"...","confidence":0.7,"rationale":"why the evidence supports this","theoryBasis":"e.g. Vygotsky ZPD","evidenceRefs":["<id>"]}]}`;

      const extracted = await this.llm.completeJson({
        user,
        feature: 'signal.extract',
        promptVersion: EXTRACTOR_VERSION,
        maxTokens: 2500,
        messages: [{ role: 'user', content: prompt }],
        schema: ExtractedSignalsSchema,
      });

      // ---- post-validation gauntlet ----
      const knownIds = new Map(evidence.map((e) => [e.refId, e]));
      const existingOpen = await this.prisma.developmentSignal.findMany({
        where: { personId, institutionId: user.institutionId, status: 'PROPOSED' },
        select: { dimensionCode: true },
      });
      const openDims = new Set(existingOpen.map((s) => s.dimensionCode));

      const accepted: typeof extracted.signals = [];
      let droppedRefs = 0;
      let droppedBanned = 0;
      let droppedDup = 0;
      for (const s of extracted.signals) {
        const validRefs = s.evidenceRefs.filter((r) => knownIds.has(r));
        if (validRefs.length === 0) {
          droppedRefs++;
          continue; // must cite real evidence
        }
        if (BANNED_TERMS.test(s.statement) || BANNED_TERMS.test(s.rationale)) {
          droppedBanned++;
          continue; // ethical line, enforced in code
        }
        if (openDims.has(s.dimensionCode)) {
          droppedDup++;
          continue; // don't flood the queue: one pending hypothesis per dimension
        }
        openDims.add(s.dimensionCode);
        accepted.push({ ...s, evidenceRefs: validRefs });
        if (accepted.length >= MAX_SIGNALS_PER_RUN) break;
      }

      const windowStart = since;
      const windowEnd = new Date();
      for (const s of accepted) {
        await this.prisma.developmentSignal.create({
          data: {
            institutionId: user.institutionId,
            personId,
            dimensionCode: s.dimensionCode,
            subDimension: s.subDimension,
            statement: s.statement,
            confidence: Math.min(Math.max(s.confidence, 0), 0.95),
            rationale: s.rationale,
            theoryBasis: s.theoryBasis,
            evidence: s.evidenceRefs.map((r) => {
              const e = knownIds.get(r)!;
              return { refTable: e.refTable, refId: e.refId, excerpt: e.excerpt, occurredAt: e.occurredAt };
            }),
            extractorVersion: EXTRACTOR_VERSION,
            windowStart,
            windowEnd,
          },
        });
      }

      await this.prisma.extractionRun.update({
        where: { id: run.id },
        data: { status: 'DONE', signalsProposed: accepted.length, finishedAt: new Date() },
      });

      // Self-map picks up new deterministic data even before approvals
      await this.selfMap.rebuild(user, personId);

      return {
        status: 'DONE',
        inputsCount: evidence.length,
        signalsProposed: accepted.length,
        dropped: { invalidRefs: droppedRefs, bannedTerms: droppedBanned, duplicateDimension: droppedDup },
        message: `${accepted.length} new ${accepted.length === 1 ? 'hypothesis' : 'hypotheses'} proposed for review.`,
      };
    } catch (error) {
      await this.prisma.extractionRun.update({
        where: { id: run.id },
        data: {
          status: 'FAILED',
          finishedAt: new Date(),
          error: error instanceof Error ? error.message.slice(0, 300) : 'unknown',
        },
      });
      throw new BadRequestException({
        code: 'ANALYSIS_FAILED',
        message: error instanceof Error ? error.message : 'Analysis failed',
      });
    }
  }

  // ---------- review queue ----------

  async listSignals(user: JwtPayload, status: 'PROPOSED' | 'APPROVED' | 'DISMISSED') {
    const signals = await this.prisma.developmentSignal.findMany({
      where: { institutionId: user.institutionId, status },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const personIds = [...new Set(signals.map((s) => s.personId))];
    const persons = personIds.length
      ? await this.prisma.person.findMany({
          where: { id: { in: personIds } },
          select: { id: true, firstName: true, lastName: true },
        })
      : [];
    const nameById = new Map(persons.map((p) => [p.id, `${p.firstName} ${p.lastName}`]));
    return signals.map((s) => ({
      id: s.id,
      studentName: nameById.get(s.personId) || '?',
      personId: s.personId,
      dimensionCode: s.dimensionCode,
      subDimension: s.subDimension,
      statement: s.editedStatement || s.statement,
      confidence: Number(s.confidence),
      rationale: s.rationale,
      theoryBasis: s.theoryBasis,
      evidence: s.evidence,
      createdAt: s.createdAt,
    }));
  }

  /** Approve: signal → HDG (SIGNAL event) in one transaction; self-map rebuilt. */
  async approveSignal(user: JwtPayload, signalId: string, editedStatement?: string) {
    const signal = await this.prisma.developmentSignal.findFirst({
      where: { id: signalId, institutionId: user.institutionId },
    });
    if (!signal) throw new NotFoundException({ code: 'SIGNAL_NOT_FOUND', message: 'Signal not found' });
    if (signal.status !== 'PROPOSED') {
      throw new BadRequestException({ code: 'ALREADY_REVIEWED', message: 'Signal already reviewed' });
    }
    if (editedStatement && BANNED_TERMS.test(editedStatement)) {
      throw new BadRequestException({
        code: 'BANNED_LANGUAGE',
        message: 'The statement contains language that is never allowed on a student record',
      });
    }

    const finalStatement = (editedStatement || signal.statement).slice(0, 200);
    const updated = await this.prisma.$transaction(async (tx) => {
      const event = await tx.developmentEvent.create({
        data: {
          institutionId: user.institutionId,
          personId: signal.personId,
          type: 'SIGNAL',
          sourceModule: 'intelligence',
          refTable: 'DevelopmentSignal',
          refId: signal.id,
          dimensions: [signal.dimensionCode],
          summary: finalStatement,
          occurredAt: new Date(),
        },
      });
      return tx.developmentSignal.update({
        where: { id: signal.id },
        data: {
          status: 'APPROVED',
          reviewedById: user.userId,
          reviewedAt: new Date(),
          editedStatement: editedStatement || null,
          approvedEventId: event.id,
        },
      });
    });

    await this.selfMap.rebuild(user, signal.personId);
    return updated;
  }

  async dismissSignal(user: JwtPayload, signalId: string, reason?: string) {
    const signal = await this.prisma.developmentSignal.findFirst({
      where: { id: signalId, institutionId: user.institutionId },
    });
    if (!signal) throw new NotFoundException({ code: 'SIGNAL_NOT_FOUND', message: 'Signal not found' });
    if (signal.status !== 'PROPOSED') {
      throw new BadRequestException({ code: 'ALREADY_REVIEWED', message: 'Signal already reviewed' });
    }
    return this.prisma.developmentSignal.update({
      where: { id: signalId },
      data: { status: 'DISMISSED', reviewedById: user.userId, reviewedAt: new Date(), reviewNote: reason },
    });
  }

  // ---------- Tier A: objective cognitive profile ----------

  async cognitiveProfile(user: JwtPayload, personId: string) {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!person) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND', message: 'Student not found' });

    const map = await this.selfMap.get(user.institutionId, personId);
    const approvedSignals = await this.prisma.developmentSignal.findMany({
      where: { personId, institutionId: user.institutionId, status: 'APPROVED' },
      orderBy: { reviewedAt: 'desc' },
      take: 10,
    });

    return {
      studentName: `${person.firstName} ${person.lastName}`,
      selfMap: map
        ? {
            bloomProfile: map.bloomProfile,
            reasoningProfile: map.reasoningProfile,
            processMetrics: map.processMetrics,
            dominantPatterns: map.dominantPatterns,
            strengthDimensions: map.strengthDimensions,
            growthEdges: map.growthEdges,
            currentFocus: map.currentFocus,
            sourceCounts: map.sourceCounts,
            lastRebuiltAt: map.lastRebuiltAt,
          }
        : null,
      approvedSignals: approvedSignals.map((s) => ({
        dimensionCode: s.dimensionCode,
        statement: s.editedStatement || s.statement,
        theoryBasis: s.theoryBasis,
        reviewedAt: s.reviewedAt,
        evidence: s.evidence,
      })),
    };
  }
}
