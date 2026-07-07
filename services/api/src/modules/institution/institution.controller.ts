import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  BadRequestException,
  HttpCode,
} from '@nestjs/common';
import { InstitutionService } from './institution.service';
import { AuthGuard, TenantGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ModuleToggleDtoSchema, StudentImportDtoSchema } from './institution.dto';
import { JwtPayload } from '@sahayak/shared';

/**
 * Institution endpoints for admin/principal to manage settings, modules, users
 */
@Controller('institution')
@UseGuards(AuthGuard, TenantGuard, RoleGuard)
export class InstitutionController {
  constructor(private readonly institutionService: InstitutionService) {}

  /**
   * GET /institution/:id
   * Read-only institution details (terminology, settings, stats)
   */
  @Get(':id')
  async getInstitution(
    @Param('id') institutionId: string,
  ) {
    return this.institutionService.getInstitution(institutionId);
  }

  /**
   * POST /institution/:id/modules
   * Toggle module activation (ADMIN only)
   */
  @Post(':id/modules')
  @RequireRole(['ADMIN'])
  @HttpCode(200)
  async toggleModule(
    @Param('id') _institutionId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const result = ModuleToggleDtoSchema.safeParse(dto);
    if (!result.success) {
      throw new BadRequestException(result.error.flatten());
    }
    const { moduleId, enabled } = result.data;

    return this.institutionService.toggleModule(user, moduleId, enabled);
  }

  /**
   * GET /institution/:id/users
   * List staff (ADMIN/PRINCIPAL only)
   */
  @Get(':id/users')
  @RequireRole(['ADMIN', 'PRINCIPAL'])
  async listUsers(
    @Param('id') institutionId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.institutionService.listUsers(user);
  }

  /**
   * POST /institution/:id/users/import
   * CSV bulk-import students + auto-create parent users (ADMIN only)
   *
   * Expected CSV columns:
   * - admissionNo, firstName, lastName, classGroup?, dateOfBirth?, motherEmail
   */
  @Post(':id/users/import')
  @RequireRole(['ADMIN'])
  @HttpCode(200)
  async importStudents(
    @Param('id') institutionId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const result = StudentImportDtoSchema.safeParse(dto);
    if (!result.success) {
      throw new BadRequestException(result.error.flatten());
    }
    const { csvContent } = result.data;

    return this.institutionService.importStudentsFromCsv(user, csvContent);
  }

  /**
   * PATCH /institution/:id/users/:userId/disable
   * Disable user (set status=DISABLED), JWT invalidated on next refresh (ADMIN only)
   */
  @Patch(':id/users/:userId/disable')
  @RequireRole(['ADMIN'])
  @HttpCode(200)
  async disableUser(
    @Param('id') institutionId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.institutionService.disableUser(user, userId);
  }
}
