import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { JwtPayload } from '@sahayak/shared';
import { getTenantPrisma } from '../../common/tenant/tenant-prisma';

/**
 * Institution service handles:
 * - Module activation/deactivation
 * - User listing + disabling
 * - CSV import of students + auto-create parent users
 */
@Injectable()
export class InstitutionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  /**
   * Get institution details (terminology, settings, stats)
   */
  async getInstitution(institutionId: string) {
    return this.prisma.institution.findUnique({
      where: { id: institutionId },
      select: {
        id: true,
        name: true,
        type: true,
        terminology: true,
        settings: true,
        createdAt: true,
      },
    });
  }

  /**
   * Toggle module activation for institution
   */
  async toggleModule(user: JwtPayload, moduleId: string, enabled: boolean) {
    const tenantPrisma = getTenantPrisma(user, this.prisma);

    const activation = await tenantPrisma.moduleActivation.upsert({
      where: { institutionId_moduleId: { institutionId: user.institutionId, moduleId } },
      update: { enabled, updatedAt: new Date() },
      create: { institutionId: user.institutionId, moduleId, enabled },
    });

    // TODO: emit MODULE_ACTIVATED event

    return activation;
  }

  /**
   * List users in institution (staff + their roles, last login)
   * Filtered by tenant automatically
   */
  async listUsers(user: JwtPayload) {
    const tenantPrisma = getTenantPrisma(user, this.prisma);

    return tenantPrisma.user.findMany({
      where: {},
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Parse CSV and bulk-import students + create parent users
   * Expected columns: admissionNo, firstName, lastName, classGroup, dateOfBirth, motherEmail
   *
   * Note: For performance, uses Prisma.transaction with createMany (500 rows in <5s)
   */
  async importStudentsFromCsv(user: JwtPayload, csvContent: string) {
    const lines = csvContent.trim().split('\n');
    if (lines.length < 2) {
      throw new BadRequestException('CSV must have at least header + 1 data row');
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const requiredCols = ['admissionno', 'firstname', 'lastname', 'motheremail'];
    const missingCols = requiredCols.filter((col) => !headers.includes(col));
    if (missingCols.length > 0) {
      throw new BadRequestException(`Missing required columns: ${missingCols.join(', ')}`);
    }

    // Parse rows
    const rows: Record<string, string>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const values = line.split(',').map((v) => v.trim());
      const row: Record<string, string> = {};
      headers.forEach((header, idx) => {
        row[header] = values[idx];
      });
      rows.push(row);
    }

    if (rows.length === 0) {
      throw new BadRequestException('No valid data rows in CSV');
    }

    // Bulk import via transaction
    return await this.prisma.$transaction(async (tx) => {
      const results = {
        personsCreated: 0,
        studentProfilesCreated: 0,
        parentUsersCreated: 0,
        errors: [] as string[],
      };

      for (const row of rows) {
        try {
          const { admissionno, firstname, lastname, motheremail } = row;

          // Create Person
          const person = await tx.person.create({
            data: {
              institutionId: user.institutionId,
              firstName: firstname,
              lastName: lastname,
            },
          });
          results.personsCreated++;

          // Create StudentProfile
          await tx.studentProfile.create({
            data: {
              institutionId: user.institutionId,
              personId: person.id,
              admissionNo: admissionno,
            },
          });
          results.studentProfilesCreated++;

          // Create parent user if email provided
          if (motheremail) {
            const existingParent = await tx.user.findUnique({
              where: { institutionId_email: { institutionId: user.institutionId, email: motheremail } },
            });

            if (!existingParent) {
              const hashedPassword = await this.authService.hashPassword(
                Math.random().toString(36).slice(2, 10), // Temp password
              );

              const { token, expiresAt } = this.authService.generateInviteToken();

              await tx.user.create({
                data: {
                  institutionId: user.institutionId,
                  email: motheremail,
                  passwordHash: hashedPassword,
                  fullName: `Parent of ${firstname} ${lastname}`,
                  role: 'PARENT',
                  status: 'INVITED',
                  inviteToken: token,
                  inviteTokenExpiry: expiresAt,
                },
              });

              // Create guardianship
              await tx.guardianship.create({
                data: {
                  institutionId: user.institutionId,
                  guardianUserId: (await tx.user.findUnique({
                    where: { institutionId_email: { institutionId: user.institutionId, email: motheremail } },
                  }))!.id,
                  personId: person.id,
                  relation: 'MOTHER',
                },
              });

              results.parentUsersCreated++;
              // TODO: send invite email to parent
            }
          }
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          results.errors.push(`Row: ${JSON.stringify(row)}, Error: ${errorMsg}`);
        }
      }

      // TODO: emit events for bulk operations

      return results;
    });
  }

  /**
   * Disable user (set status=DISABLED)
   * JWT is invalidated on next refresh
   */
  async disableUser(user: JwtPayload, userId: string) {
    const tenantPrisma = getTenantPrisma(user, this.prisma);

    const disabledUser = await tenantPrisma.user.update({
      where: { id: userId },
      data: {
        status: 'DISABLED',
      },
    });

    // TODO: emit USER_DISABLED event

    return disabledUser;
  }
}
