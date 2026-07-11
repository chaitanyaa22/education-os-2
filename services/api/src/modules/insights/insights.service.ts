import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { SelfMapService } from '../../common/self-map/self-map.service';
import { JwtPayload } from '@sahayak/shared';

const CANONICAL_DIMENSIONS = [
  { code: 'ACADEMIC_MASTERY', name: 'Academic Mastery' },
  { code: 'COMMUNICATION', name: 'Communication' },
  { code: 'CRITICAL_THINKING', name: 'Critical Thinking' },
  { code: 'CREATIVITY', name: 'Creativity' },
  { code: 'LEADERSHIP_COLLABORATION', name: 'Leadership & Collaboration' },
  { code: 'SELF_DIRECTED_LEARNING', name: 'Self-Directed Learning' },
  { code: 'DIGITAL_AI_LITERACY', name: 'Digital & AI Literacy' },
  { code: 'PURPOSE_CHARACTER', name: 'Purpose & Character' },
];

/** Legacy free-text observation tags → canonical dimension codes. */
const LEGACY_TAG_MAP: Record<string, string> = {
  curiosity: 'SELF_DIRECTED_LEARNING',
  leadership: 'LEADERSHIP_COLLABORATION',
  resilience: 'SELF_DIRECTED_LEARNING',
  teamwork: 'LEADERSHIP_COLLABORATION',
  creativity: 'CREATIVITY',
  discipline: 'SELF_DIRECTED_LEARNING',
  communication: 'COMMUNICATION',
  empathy: 'PURPOSE_CHARACTER',
  'self-awareness': 'SELF_DIRECTED_LEARNING',
};

const MIN_COHORT_SIZE = 5;

function normalizeDimension(tag: string): string | null {
  if (CANONICAL_DIMENSIONS.some((d) => d.code === tag)) return tag;
  return LEGACY_TAG_MAP[tag.toLowerCase()] ?? null;
}

/**
 * n≥5 privacy floor for cohort analytics (PRD): groupings smaller than
 * MIN_COHORT_SIZE are suppressed server-side, never sent to the client.
 */
function suppressSmallCohorts<T extends { studentCount: number }>(
  groups: T[],
): (T | { suppressed: true; minN: number; label?: string })[] {
  return groups.map((g) =>
    g.studentCount < MIN_COHORT_SIZE
      ? { suppressed: true as const, minN: MIN_COHORT_SIZE, label: (g as { label?: string }).label }
      : g,
  );
}

@Injectable()
export class InsightsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly selfMap: SelfMapService,
  ) {}

  // ---------- growth profile (student / teacher / parent) ----------

  /**
   * "Seen, not labeled": evidence density per dimension (never a score),
   * every insight traceable to why/what/who/when.
   * curated=true (parents): approved artifacts only, no raw event drill-down.
   */
  async growthProfile(institutionId: string, personId: string, opts: { curated: boolean }) {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, institutionId, deletedAt: null },
    });
    if (!person) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND', message: 'Student not found' });

    const [events, approvedSignals, map] = await Promise.all([
      this.prisma.developmentEvent.findMany({
        where: { personId, institutionId },
        orderBy: { occurredAt: 'desc' },
        take: 300,
      }),
      this.prisma.developmentSignal.findMany({
        where: { personId, institutionId, status: 'APPROVED' },
        orderBy: { reviewedAt: 'desc' },
        take: 30,
      }),
      this.selfMap.get(institutionId, personId),
    ]);

    const dimensions = CANONICAL_DIMENSIONS.map((dim) => {
      const dimEvents = events.filter((e) =>
        e.dimensions.some((t) => normalizeDimension(t) === dim.code),
      );
      const dimSignals = approvedSignals.filter((s) => s.dimensionCode === dim.code);
      return {
        code: dim.code,
        name: dim.name,
        evidenceCount: dimEvents.length + dimSignals.length,
        approvedSignals: dimSignals.map((s) => ({
          statement: s.editedStatement || s.statement,
          theoryBasis: s.theoryBasis,
          reviewedAt: s.reviewedAt, // when
          evidence: s.evidence, // what
        })),
        // why/what/who/when drill-down — teachers/students only
        recentEvents: opts.curated
          ? []
          : dimEvents.slice(0, 5).map((e) => ({
              type: e.type,
              summary: e.summary,
              sourceModule: e.sourceModule, // who/what system recorded it
              occurredAt: e.occurredAt, // when
            })),
      };
    });

    return {
      studentName: `${person.firstName} ${person.lastName}`,
      personId,
      dimensions,
      // Tier-A objective panels (computed from real answers)
      bloomProfile: map?.bloomProfile ?? {},
      reasoningProfile: map?.reasoningProfile ?? {},
      processMetrics: opts.curated ? null : (map?.processMetrics ?? null),
      dominantPatterns: map?.dominantPatterns ?? [],
      growthEdges: map?.growthEdges ?? [],
      currentFocus: map?.currentFocus ?? null,
      sourceCounts: map?.sourceCounts ?? null,
      curated: opts.curated,
    };
  }

  async growthForStudent(user: JwtPayload) {
    const studentUser = await this.prisma.user.findFirst({
      where: { id: user.userId, institutionId: user.institutionId, role: 'STUDENT' },
      select: { personId: true },
    });
    if (!studentUser?.personId) {
      throw new ForbiddenException({ code: 'NOT_A_STUDENT', message: 'Student account required' });
    }
    return this.growthProfile(user.institutionId, studentUser.personId, { curated: false });
  }

  async growthForParent(user: JwtPayload, personId: string) {
    const guardianship = await this.prisma.guardianship.findFirst({
      where: { guardianUserId: user.userId, personId, institutionId: user.institutionId },
    });
    if (!guardianship) {
      throw new ForbiddenException({ code: 'NOT_YOUR_CHILD', message: 'Not linked to this student' });
    }
    return this.growthProfile(user.institutionId, personId, { curated: true });
  }

  // ---------- teacher class insights ----------

  async classInsights(user: JwtPayload, classGroupId: string) {
    const classGroup = await this.prisma.classGroup.findFirst({
      where: { id: classGroupId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!classGroup) throw new NotFoundException({ code: 'CLASS_NOT_FOUND', message: 'Class not found' });

    const profiles = await this.prisma.studentProfile.findMany({
      where: { classGroupId, institutionId: user.institutionId, deletedAt: null },
      include: { person: { select: { id: true, firstName: true, lastName: true } } },
    });
    const personIds = profiles.map((p) => p.personId);

    const [responses, events, pendingSignals, lowConfidence] = await Promise.all([
      this.prisma.quizResponse.findMany({
        where: { attempt: { personId: { in: personIds }, institutionId: user.institutionId, status: 'GRADED' } },
        include: { question: { select: { bloomLevel: true } }, attempt: { select: { quizId: true } } },
      }),
      this.prisma.developmentEvent.findMany({
        where: { personId: { in: personIds }, institutionId: user.institutionId },
        select: { personId: true, dimensions: true },
        take: 3000,
      }),
      this.prisma.developmentSignal.count({
        where: { personId: { in: personIds }, institutionId: user.institutionId, status: 'PROPOSED' },
      }),
      this.prisma.quizResponse.count({
        where: {
          attempt: { personId: { in: personIds }, institutionId: user.institutionId },
          gradedBy: 'LLM',
          aiConfidence: { lt: 0.6 },
          teacherOverrideAt: null,
        },
      }),
    ]);

    // Bloom matrix (class-level accuracy per cognitive level)
    const bloomMatrix: Record<string, { correct: number; total: number }> = {};
    for (const r of responses) {
      const b = r.question.bloomLevel;
      bloomMatrix[b] ??= { correct: 0, total: 0 };
      bloomMatrix[b].total += 1;
      if (r.isCorrect) bloomMatrix[b].correct += 1;
    }

    // Dimension coverage heatmap: students × dimensions (evidence counts) + blind spots
    const coverage = profiles.map((p) => {
      const counts: Record<string, number> = {};
      for (const d of CANONICAL_DIMENSIONS) counts[d.code] = 0;
      for (const e of events.filter((e) => e.personId === p.personId)) {
        for (const t of e.dimensions) {
          const code = normalizeDimension(t);
          if (code) counts[code] += 1;
        }
      }
      return {
        personId: p.personId,
        studentName: `${p.person.firstName} ${p.person.lastName}`,
        counts,
        unobservedDimensions: CANONICAL_DIMENSIONS.filter((d) => counts[d.code] === 0).length,
      };
    });
    coverage.sort((a, b) => b.unobservedDimensions - a.unobservedDimensions);

    const quizIds = new Set(responses.map((r) => r.attempt.quizId));

    return {
      className: classGroup.name,
      studentCount: profiles.length,
      bloomMatrix,
      dimensions: CANONICAL_DIMENSIONS,
      coverage,
      pendingSignals,
      lowConfidenceGrades: lowConfidence,
      quizzesTaken: quizIds.size,
    };
  }

  // ---------- principal cohort analytics (n>=5 floor) ----------

  async cohorts(user: JwtPayload) {
    const classes = await this.prisma.classGroup.findMany({
      where: { institutionId: user.institutionId, deletedAt: null },
      include: { students: { where: { deletedAt: null }, select: { personId: true } } },
      orderBy: [{ grade: 'asc' }, { name: 'asc' }],
    });

    const [signalStats, allResponses] = await Promise.all([
      this.prisma.developmentSignal.groupBy({
        by: ['status'],
        where: { institutionId: user.institutionId },
        _count: { id: true },
      }),
      this.prisma.quizResponse.findMany({
        where: { attempt: { institutionId: user.institutionId, status: 'GRADED' } },
        include: {
          question: { select: { bloomLevel: true } },
          attempt: { select: { personId: true } },
        },
      }),
    ]);

    const attemptedPersonIds = new Set(allResponses.map((r) => r.attempt.personId));

    const cohortRows = await Promise.all(
      classes.map(async (c) => {
        const personIds = c.students.map((s) => s.personId);
        const events = personIds.length
          ? await this.prisma.developmentEvent.findMany({
              where: { personId: { in: personIds }, institutionId: user.institutionId },
              select: { dimensions: true },
              take: 2000,
            })
          : [];
        const dimCounts: Record<string, number> = {};
        for (const e of events) {
          for (const t of e.dimensions) {
            const code = normalizeDimension(t);
            if (code) dimCounts[code] = (dimCounts[code] || 0) + 1;
          }
        }
        const classResponses = allResponses.filter((r) => personIds.includes(r.attempt.personId));
        const bloom: Record<string, { correct: number; total: number }> = {};
        for (const r of classResponses) {
          const b = r.question.bloomLevel;
          bloom[b] ??= { correct: 0, total: 0 };
          bloom[b].total += 1;
          if (r.isCorrect) bloom[b].correct += 1;
        }
        const participated = personIds.filter((id) => attemptedPersonIds.has(id)).length;
        return {
          label: `Class ${c.name}`,
          studentCount: personIds.length,
          dimensionCounts: dimCounts,
          bloomAccuracy: bloom,
          quizParticipationPct: personIds.length ? Math.round((participated / personIds.length) * 100) : 0,
        };
      }),
    );

    const signalThroughput: Record<string, number> = {};
    for (const s of signalStats) signalThroughput[s.status] = s._count.id;

    return {
      minCohortSize: MIN_COHORT_SIZE,
      cohorts: suppressSmallCohorts(cohortRows),
      signalThroughput,
      dimensions: CANONICAL_DIMENSIONS,
    };
  }

  // ---------- parent digest (rule-composed, NO LLM) ----------

  async parentDigest(user: JwtPayload) {
    const guardianships = await this.prisma.guardianship.findMany({
      where: { guardianUserId: user.userId, institutionId: user.institutionId },
      include: { person: { select: { id: true, firstName: true, lastName: true } } },
    });
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const children = await Promise.all(
      guardianships.map(async (g) => {
        const personId = g.person.id;
        const [signals, quizEvents, reports] = await Promise.all([
          this.prisma.developmentSignal.findMany({
            where: { personId, institutionId: user.institutionId, status: 'APPROVED', reviewedAt: { gte: since } },
            orderBy: { reviewedAt: 'desc' },
            take: 5,
          }),
          this.prisma.developmentEvent.findMany({
            where: { personId, institutionId: user.institutionId, type: 'QUIZ_COMPLETED', occurredAt: { gte: since } },
            orderBy: { occurredAt: 'desc' },
            take: 10,
          }),
          this.prisma.parentReport.count({
            where: { personId, institutionId: user.institutionId, status: 'APPROVED', approvedAt: { gte: since } },
          }),
        ]);

        return {
          personId,
          childName: `${g.person.firstName} ${g.person.lastName}`,
          periodDays: 30,
          highlights: signals.map((s) => {
            const ev = (s.evidence as { refTable: string; excerpt: string }[]) || [];
            return {
              statement: s.editedStatement || s.statement,
              reviewedAt: s.reviewedAt,
              basedOn: ev[0]
                ? `${ev[0].refTable === 'QuizAttempt' ? 'practice work' : ev[0].refTable === 'Reflection' ? "your child's own reflection" : 'a classroom observation'}: "${ev[0].excerpt.slice(0, 100)}"`
                : 'teacher-reviewed evidence',
            };
          }),
          practice: quizEvents.map((e) => ({ summary: e.summary, occurredAt: e.occurredAt })),
          newReports: reports,
        };
      }),
    );

    return { children };
  }
}
