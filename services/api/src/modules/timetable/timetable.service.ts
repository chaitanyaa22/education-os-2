import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class TimetableService {
  constructor(private readonly prisma: PrismaService) {}

  async listClasses(user: JwtPayload) {
    return this.prisma.classGroup.findMany({
      where: { institutionId: user.institutionId, deletedAt: null },
      orderBy: [{ grade: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, grade: true },
    });
  }

  async getClassTimetable(user: JwtPayload, classGroupId: string) {
    const classGroup = await this.prisma.classGroup.findFirst({
      where: { id: classGroupId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!classGroup) {
      throw new NotFoundException({ code: 'CLASS_NOT_FOUND', message: 'Class not found' });
    }
    const slots = await this.prisma.timetableSlot.findMany({
      where: { classGroupId, institutionId: user.institutionId },
      orderBy: [{ dayOfWeek: 'asc' }, { periodNo: 'asc' }],
    });
    const teacherIds = [...new Set(slots.map((s) => s.teacherId).filter(Boolean))] as string[];
    const teachers = teacherIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: teacherIds }, institutionId: user.institutionId },
          select: { id: true, fullName: true },
        })
      : [];
    const teacherById = new Map(teachers.map((t) => [t.id, t.fullName]));
    return {
      classGroup: { id: classGroup.id, name: classGroup.name, grade: classGroup.grade },
      slots: slots.map((s) => ({
        id: s.id,
        dayOfWeek: s.dayOfWeek,
        periodNo: s.periodNo,
        subject: s.subject,
        teacherId: s.teacherId,
        teacherName: s.teacherId ? teacherById.get(s.teacherId) || null : null,
      })),
    };
  }

  /** STUDENT: own class timetable. TEACHER: their slots across all classes. */
  async myTimetable(user: JwtPayload) {
    if (user.role === 'STUDENT') {
      const studentUser = await this.prisma.user.findFirst({
        where: { id: user.userId, institutionId: user.institutionId },
        include: { person: { include: { studentProfile: true } } },
      });
      const classGroupId = studentUser?.person?.studentProfile?.classGroupId;
      if (!classGroupId) return { classGroup: null, slots: [] };
      return this.getClassTimetable(user, classGroupId);
    }

    // TEACHER: slots where they teach, annotated with class name
    const slots = await this.prisma.timetableSlot.findMany({
      where: { teacherId: user.userId, institutionId: user.institutionId },
      orderBy: [{ dayOfWeek: 'asc' }, { periodNo: 'asc' }],
    });
    const classIds = [...new Set(slots.map((s) => s.classGroupId))];
    const classes = classIds.length
      ? await this.prisma.classGroup.findMany({
          where: { id: { in: classIds } },
          select: { id: true, name: true },
        })
      : [];
    const classById = new Map(classes.map((c) => [c.id, c.name]));
    return {
      classGroup: null,
      slots: slots.map((s) => ({
        id: s.id,
        dayOfWeek: s.dayOfWeek,
        periodNo: s.periodNo,
        subject: s.subject,
        className: classById.get(s.classGroupId) || '?',
      })),
    };
  }

  /** Upsert a slot (admin/principal). Empty subject clears the slot. */
  async setSlot(
    user: JwtPayload,
    params: {
      classGroupId: string;
      dayOfWeek: number;
      periodNo: number;
      subject: string;
      teacherId?: string | null;
    },
  ) {
    const classGroup = await this.prisma.classGroup.findFirst({
      where: { id: params.classGroupId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!classGroup) {
      throw new NotFoundException({ code: 'CLASS_NOT_FOUND', message: 'Class not found' });
    }

    const where = {
      classGroupId_dayOfWeek_periodNo: {
        classGroupId: params.classGroupId,
        dayOfWeek: params.dayOfWeek,
        periodNo: params.periodNo,
      },
    };

    if (!params.subject.trim()) {
      await this.prisma.timetableSlot.deleteMany({
        where: {
          classGroupId: params.classGroupId,
          dayOfWeek: params.dayOfWeek,
          periodNo: params.periodNo,
          institutionId: user.institutionId,
        },
      });
      return { cleared: true };
    }

    return this.prisma.timetableSlot.upsert({
      where,
      update: { subject: params.subject.trim(), teacherId: params.teacherId || null },
      create: {
        institutionId: user.institutionId,
        classGroupId: params.classGroupId,
        dayOfWeek: params.dayOfWeek,
        periodNo: params.periodNo,
        subject: params.subject.trim(),
        teacherId: params.teacherId || null,
      },
    });
  }

  async listTeachers(user: JwtPayload) {
    return this.prisma.user.findMany({
      where: { institutionId: user.institutionId, role: 'TEACHER', deletedAt: null },
      select: { id: true, fullName: true },
      orderBy: { fullName: 'asc' },
    });
  }
}
