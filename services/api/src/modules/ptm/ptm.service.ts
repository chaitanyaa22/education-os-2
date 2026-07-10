import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';
import { LlmService } from '../../common/llm/llm.service';

@Injectable()
export class PtmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
  ) {}

  /**
   * Prepare a parent-teacher meeting brief for a student.
   * Reads the student's HDG timeline + observation notes and asks the model
   * to produce talking points. AI output is a DRAFT for the teacher.
   */
  async preparePtmBrief(user: JwtPayload, personId: string): Promise<{ title: string; brief: string }> {

    const person = await this.prisma.person.findFirst({
      where: { id: personId, institutionId: user.institutionId, deletedAt: null },
      include: { studentProfile: true },
    });
    if (!person) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student not found in this institution',
      });
    }

    const [events, notes] = await Promise.all([
      this.prisma.developmentEvent.findMany({
        where: { personId, institutionId: user.institutionId },
        orderBy: { occurredAt: 'desc' },
        take: 30,
      }),
      this.prisma.observationNote.findMany({
        where: { personId, institutionId: user.institutionId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    const studentName = `${person.firstName} ${person.lastName}`;

    const observationLines = notes.length
      ? notes
          .map(
            (n) =>
              `- [${n.createdAt.toISOString().slice(0, 10)}] ${n.text}${n.tags.length ? ` (dimensions: ${n.tags.join(', ')})` : ''}`,
          )
          .join('\n')
      : '(No observation notes recorded yet)';

    const dimensionCounts: Record<string, number> = {};
    for (const e of events) {
      for (const d of e.dimensions) {
        dimensionCounts[d] = (dimensionCounts[d] || 0) + 1;
      }
    }
    const dimensionSummary = Object.entries(dimensionCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([d, c]) => `${d} (${c})`)
      .join(', ');

    const prompt = `You are helping a school teacher prepare for a parent-teacher meeting (PTM) about a student. You are given the teacher's recorded observations of the student. Produce a practical PTM brief the teacher can glance at during the meeting.

Student: ${studentName}
Development dimensions observed so far: ${dimensionSummary || 'none recorded yet'}

Teacher's observation notes (newest first):
${observationLines}

Write the PTM brief with exactly these sections:
1. **Snapshot** — 2-3 sentence summary of the student based only on the observations
2. **Strengths to share** — 2-4 bullet points, each tied to a specific observation
3. **Growth areas** — 1-3 bullet points, framed constructively for parents
4. **Suggested discussion points** — 3-4 questions or topics for the conversation with parents
5. **How parents can help at home** — 2-3 concrete, simple suggestions

Rules:
- Base everything strictly on the observations given. Do NOT invent incidents, grades, or behaviours that are not in the notes.
- If observations are few or missing, say so honestly in the Snapshot and keep other sections brief, suggesting what the teacher could observe next.
- Warm, professional tone. This is a draft for the teacher to review — not to hand to parents directly.`;

    try {
      const { text } = await this.llm.complete({
        user,
        feature: 'ptm.prepare',
        promptVersion: 'v1',
        maxTokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      });
      const brief = text || 'Failed to generate PTM brief';
      return { title: `PTM Brief: ${studentName}`, brief };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new Error(
        `Failed to prepare PTM brief: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
