import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class ReportsService {
  private xaiApiKey: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.xaiApiKey = this.configService.get<string>('XAI_API_KEY') || '';
  }

  /**
   * Generate a DRAFT parent report from the student's HDG.
   * AI output is never parent-visible until a teacher approves it.
   */
  async generateDraft(user: JwtPayload, personId: string) {
    if (!this.xaiApiKey) {
      throw new Error('XAI_API_KEY not configured');
    }

    const person = await this.prisma.person.findFirst({
      where: { id: personId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!person) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student not found in this institution',
      });
    }

    const notes = await this.prisma.observationNote.findMany({
      where: { personId, institutionId: user.institutionId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const studentName = `${person.firstName} ${person.lastName}`;
    const observationLines = notes.length
      ? notes
          .map(
            (n) =>
              `- [${n.createdAt.toISOString().slice(0, 10)}] ${n.text}${n.tags.length ? ` (dimensions: ${n.tags.join(', ')})` : ''}`,
          )
          .join('\n')
      : '(No observation notes recorded yet)';

    const prompt = `You are drafting a progress report that parents of a school student will read. It is written in the teacher's voice ("we", "in class"). The teacher will review and edit it before it is shared, but write it as close to final as you can.

Student: ${studentName}

Teacher's recorded observations (newest first):
${observationLines}

Write the report with these sections:
1. **Overview** — 2-3 warm, honest sentences about how ${person.firstName} is doing
2. **Strengths we are seeing** — 2-4 short bullet points grounded in the observations
3. **Areas we are working on** — 1-3 bullet points, constructive and specific
4. **How you can support at home** — 2-3 simple suggestions

Rules:
- Use only the observations provided. NEVER invent incidents, grades, marks, or comparisons with other students.
- If observations are few, keep the report short and honest about it — do not pad.
- Simple, parent-friendly English (many parents read English as a second language).
- Warm but truthful; no exaggerated praise.`;

    const response = await fetch('https://api.x.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.xaiApiKey}`,
      },
      body: JSON.stringify({
        model: 'grok-3-mini',
        max_tokens: 1200,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`xAI API error: ${response.status} ${error}`);
    }

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    const content = data.choices[0]?.message?.content || 'Failed to generate report';

    return this.prisma.parentReport.create({
      data: {
        institutionId: user.institutionId,
        personId,
        teacherId: user.userId,
        title: `Progress Report: ${studentName}`,
        content,
        status: 'DRAFT',
      },
    });
  }

  async listForStudent(user: JwtPayload, personId: string) {
    return this.prisma.parentReport.findMany({
      where: { personId, institutionId: user.institutionId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  /** Teacher edits a draft's content. Approved reports are immutable. */
  async updateDraft(user: JwtPayload, reportId: string, content: string) {
    const report = await this.prisma.parentReport.findFirst({
      where: { id: reportId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!report) {
      throw new NotFoundException({ code: 'REPORT_NOT_FOUND', message: 'Report not found' });
    }
    if (report.status === 'APPROVED') {
      throw new BadRequestException({
        code: 'REPORT_ALREADY_APPROVED',
        message: 'Approved reports cannot be edited',
      });
    }

    return this.prisma.parentReport.update({
      where: { id: reportId },
      data: { content },
    });
  }

  /**
   * Approve a draft: becomes parent-visible and a DevelopmentEvent is
   * appended to the student's timeline in the same transaction.
   */
  async approve(user: JwtPayload, reportId: string) {
    const report = await this.prisma.parentReport.findFirst({
      where: { id: reportId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!report) {
      throw new NotFoundException({ code: 'REPORT_NOT_FOUND', message: 'Report not found' });
    }
    if (report.status === 'APPROVED') {
      throw new BadRequestException({
        code: 'REPORT_ALREADY_APPROVED',
        message: 'Report is already approved',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const approved = await tx.parentReport.update({
        where: { id: reportId },
        data: { status: 'APPROVED', approvedAt: new Date() },
      });

      await tx.developmentEvent.create({
        data: {
          institutionId: user.institutionId,
          personId: report.personId,
          type: 'REPORT_APPROVED',
          sourceModule: 'teacher-copilot',
          refTable: 'ParentReport',
          refId: report.id,
          dimensions: [],
          summary: `Progress report approved and shared with parents`,
          occurredAt: new Date(),
        },
      });

      return approved;
    });
  }

  /** Parents see only APPROVED reports of children they are guardians of. */
  async listForParent(user: JwtPayload) {
    const guardianships = await this.prisma.guardianship.findMany({
      where: { guardianUserId: user.userId },
      select: { personId: true },
    });
    const personIds = guardianships.map((g) => g.personId);
    if (personIds.length === 0) return [];

    return this.prisma.parentReport.findMany({
      where: {
        personId: { in: personIds },
        institutionId: user.institutionId,
        status: 'APPROVED',
        deletedAt: null,
      },
      include: { person: { select: { firstName: true, lastName: true } } },
      orderBy: { approvedAt: 'desc' },
      take: 20,
    });
  }
}
