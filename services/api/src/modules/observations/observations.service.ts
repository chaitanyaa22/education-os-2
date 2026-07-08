import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class ObservationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create an observation note AND append a DevelopmentEvent to the HDG.
   * Both writes happen in one transaction — the HDG spine is never out of
   * sync with the source record.
   */
  async createObservation(
    user: JwtPayload,
    params: { personId: string; text: string; tags: string[] },
  ) {
    const person = await this.prisma.person.findFirst({
      where: { id: params.personId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!person) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student not found in this institution',
      });
    }

    const summary = params.text.length > 200 ? `${params.text.slice(0, 197)}...` : params.text;

    return this.prisma.$transaction(async (tx) => {
      const note = await tx.observationNote.create({
        data: {
          institutionId: user.institutionId,
          personId: params.personId,
          teacherId: user.userId,
          text: params.text,
          tags: params.tags,
        },
      });

      const event = await tx.developmentEvent.create({
        data: {
          institutionId: user.institutionId,
          personId: params.personId,
          type: 'OBSERVATION',
          sourceModule: 'teacher-copilot',
          refTable: 'ObservationNote',
          refId: note.id,
          dimensions: params.tags,
          summary,
          occurredAt: new Date(),
        },
      });

      return { note, event };
    });
  }

  async listObservations(user: JwtPayload, personId: string) {
    return this.prisma.observationNote.findMany({
      where: { institutionId: user.institutionId, personId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }
}
