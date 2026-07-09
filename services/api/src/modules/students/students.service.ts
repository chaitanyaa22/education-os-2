import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class StudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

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

  /**
   * Link a parent to a student: create (or reuse) a PARENT user and add a
   * Guardianship row. Returns the invite link since email delivery is still
   * stubbed (TODO: send via SES when email lands).
   */
  async inviteParent(
    user: JwtPayload,
    personId: string,
    params: { email: string; fullName?: string; relation?: 'MOTHER' | 'FATHER' | 'GUARDIAN' },
  ) {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!person) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student not found in this institution',
      });
    }

    const email = params.email.toLowerCase().trim();
    let parentUser = await this.prisma.user.findUnique({
      where: { institutionId_email: { institutionId: user.institutionId, email } },
    });

    if (parentUser && parentUser.role !== 'PARENT') {
      throw new BadRequestException({
        code: 'EMAIL_NOT_PARENT',
        message: 'This email already belongs to a non-parent user in the institution',
      });
    }

    let inviteToken: string | null = null;
    if (!parentUser) {
      const invite = this.authService.generateInviteToken();
      inviteToken = invite.token;
      parentUser = await this.prisma.user.create({
        data: {
          institutionId: user.institutionId,
          email,
          passwordHash: '',
          fullName: params.fullName || email.split('@')[0],
          role: 'PARENT',
          status: 'INVITED',
          inviteToken: invite.token,
          inviteTokenExpiry: invite.expiresAt,
        },
      });
    } else if (parentUser.status === 'INVITED') {
      inviteToken = parentUser.inviteToken;
    }

    await this.prisma.guardianship.upsert({
      where: { guardianUserId_personId: { guardianUserId: parentUser.id, personId } },
      update: {},
      create: {
        institutionId: user.institutionId,
        guardianUserId: parentUser.id,
        personId,
        relation: params.relation || 'GUARDIAN',
      },
    });

    return {
      parentEmail: parentUser.email,
      studentName: `${person.firstName} ${person.lastName}`,
      // Dev-mode: emails are stubbed, so surface the accept-invite link directly
      inviteUrl: inviteToken ? `/auth/invite/accept?token=${inviteToken}` : null,
      alreadyActive: !inviteToken,
    };
  }

  /**
   * Create a STUDENT login linked 1:1 to the Person. Returns dev-mode
   * invite link (TODO: send via SES when email lands).
   */
  async createStudentAccount(user: JwtPayload, personId: string, params: { email: string }) {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, institutionId: user.institutionId, deletedAt: null },
      include: { studentUser: true },
    });
    if (!person) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student not found in this institution',
      });
    }
    if (person.studentUser) {
      return {
        studentEmail: person.studentUser.email,
        studentName: `${person.firstName} ${person.lastName}`,
        inviteUrl:
          person.studentUser.status === 'INVITED' && person.studentUser.inviteToken
            ? `/auth/invite/accept?token=${person.studentUser.inviteToken}`
            : null,
        alreadyActive: person.studentUser.status !== 'INVITED',
      };
    }

    const email = params.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({
      where: { institutionId_email: { institutionId: user.institutionId, email } },
    });
    if (existing) {
      throw new BadRequestException({
        code: 'EMAIL_ALREADY_IN_INSTITUTION',
        message: 'This email is already in use in the institution',
      });
    }

    const invite = this.authService.generateInviteToken();
    const studentUser = await this.prisma.user.create({
      data: {
        institutionId: user.institutionId,
        email,
        passwordHash: '',
        fullName: `${person.firstName} ${person.lastName}`,
        role: 'STUDENT',
        status: 'INVITED',
        personId,
        inviteToken: invite.token,
        inviteTokenExpiry: invite.expiresAt,
      },
    });

    return {
      studentEmail: studentUser.email,
      studentName: `${person.firstName} ${person.lastName}`,
      inviteUrl: `/auth/invite/accept?token=${invite.token}`,
      alreadyActive: false,
    };
  }

  /** Children linked to the logged-in PARENT via Guardianship. */
  async listGuardedChildren(user: JwtPayload) {
    const guardianships = await this.prisma.guardianship.findMany({
      where: { guardianUserId: user.userId, institutionId: user.institutionId },
      include: {
        person: { include: { studentProfile: true } },
      },
    });
    return guardianships.map((g) => ({
      relation: g.relation,
      person: g.person,
    }));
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
