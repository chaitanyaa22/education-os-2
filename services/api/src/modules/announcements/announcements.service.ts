import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class AnnouncementsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    user: JwtPayload,
    params: { title: string; body: string; audience: string[] },
  ) {
    return this.prisma.announcement.create({
      data: {
        institutionId: user.institutionId,
        authorId: user.userId,
        title: params.title,
        body: params.body,
        audience: params.audience,
      },
    });
  }

  /** Everyone sees announcements targeted at their role (or at everyone). */
  async list(user: JwtPayload) {
    const announcements = await this.prisma.announcement.findMany({
      where: { institutionId: user.institutionId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return announcements.filter(
      (a) => a.audience.length === 0 || a.audience.includes(user.role),
    );
  }

  async remove(user: JwtPayload, id: string) {
    const announcement = await this.prisma.announcement.findFirst({
      where: { id, institutionId: user.institutionId, deletedAt: null },
    });
    if (!announcement) {
      throw new NotFoundException({ code: 'ANNOUNCEMENT_NOT_FOUND', message: 'Not found' });
    }
    if (announcement.authorId !== user.userId && user.role !== 'ADMIN') {
      throw new ForbiddenException({
        code: 'NOT_AUTHOR',
        message: 'Only the author or an admin can remove an announcement',
      });
    }
    return this.prisma.announcement.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
