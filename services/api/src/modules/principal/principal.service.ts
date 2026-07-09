import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class PrincipalService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * School-wide overview for the principal: counts, development-dimension
   * distribution, per-teacher activity, and recent HDG events.
   * Principals may read observations (duty of care); admins may not.
   */
  async getOverview(user: JwtPayload) {
    const institutionId = user.institutionId;
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      studentCount,
      teacherCount,
      parentCount,
      observationCount,
      observationsLast7Days,
      draftReports,
      approvedReports,
      recentEvents,
      observationsByTeacher,
      dimensionEvents,
    ] = await Promise.all([
      this.prisma.studentProfile.count({ where: { institutionId, deletedAt: null } }),
      this.prisma.user.count({ where: { institutionId, role: 'TEACHER', deletedAt: null } }),
      this.prisma.user.count({ where: { institutionId, role: 'PARENT', deletedAt: null } }),
      this.prisma.observationNote.count({ where: { institutionId, deletedAt: null } }),
      this.prisma.observationNote.count({
        where: { institutionId, deletedAt: null, createdAt: { gte: sevenDaysAgo } },
      }),
      this.prisma.parentReport.count({
        where: { institutionId, status: 'DRAFT', deletedAt: null },
      }),
      this.prisma.parentReport.count({
        where: { institutionId, status: 'APPROVED', deletedAt: null },
      }),
      this.prisma.developmentEvent.findMany({
        where: { institutionId },
        orderBy: { occurredAt: 'desc' },
        take: 10,
        include: { person: { select: { firstName: true, lastName: true } } },
      }),
      this.prisma.observationNote.groupBy({
        by: ['teacherId'],
        where: { institutionId, deletedAt: null },
        _count: { id: true },
      }),
      this.prisma.developmentEvent.findMany({
        where: { institutionId },
        orderBy: { occurredAt: 'desc' },
        take: 500,
        select: { dimensions: true },
      }),
    ]);

    // Aggregate development-dimension distribution (pilot scale: in-memory)
    const dimensionCounts: Record<string, number> = {};
    for (const e of dimensionEvents) {
      for (const d of e.dimensions) {
        dimensionCounts[d] = (dimensionCounts[d] || 0) + 1;
      }
    }
    const dimensions = Object.entries(dimensionCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // Resolve teacher names for activity table
    const teacherIds = observationsByTeacher.map((o) => o.teacherId);
    const teachers = teacherIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: teacherIds }, institutionId },
          select: { id: true, fullName: true, email: true },
        })
      : [];
    const teacherById = new Map(teachers.map((t) => [t.id, t]));
    const teacherActivity = observationsByTeacher
      .map((o) => ({
        teacherName: teacherById.get(o.teacherId)?.fullName || 'Unknown',
        teacherEmail: teacherById.get(o.teacherId)?.email || '',
        observationCount: o._count.id,
      }))
      .sort((a, b) => b.observationCount - a.observationCount);

    return {
      counts: {
        students: studentCount,
        teachers: teacherCount,
        parents: parentCount,
        observations: observationCount,
        observationsLast7Days,
        draftReports,
        approvedReports,
      },
      dimensions,
      teacherActivity,
      recentEvents: recentEvents.map((e) => ({
        id: e.id,
        type: e.type,
        summary: e.summary,
        dimensions: e.dimensions,
        occurredAt: e.occurredAt,
        studentName: `${e.person.firstName} ${e.person.lastName}`,
      })),
    };
  }
}
