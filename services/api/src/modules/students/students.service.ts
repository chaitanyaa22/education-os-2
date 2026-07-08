import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async createStudent(
    user: JwtPayload,
    params: { firstName: string; lastName: string; admissionNo: string },
  ) {
    const person = await this.prisma.person.create({
      data: {
        institutionId: user.institutionId,
        firstName: params.firstName,
        lastName: params.lastName,
        studentProfile: {
          create: {
            institutionId: user.institutionId,
            admissionNo: params.admissionNo,
          },
        },
      },
      include: { studentProfile: true },
    });

    return person;
  }

  async listStudents(user: JwtPayload) {
    return this.prisma.person.findMany({
      where: {
        institutionId: user.institutionId,
        studentProfile: { isNot: null },
        deletedAt: null,
      },
      include: { studentProfile: true },
      orderBy: { firstName: 'asc' },
    });
  }

  async getTimeline(user: JwtPayload, personId: string) {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, institutionId: user.institutionId },
      include: { studentProfile: true },
    });
    if (!person) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student not found in this institution',
      });
    }

    const events = await this.prisma.developmentEvent.findMany({
      where: { personId, institutionId: user.institutionId },
      orderBy: { occurredAt: 'desc' },
      take: 50,
    });

    return { person, events };
  }
}
