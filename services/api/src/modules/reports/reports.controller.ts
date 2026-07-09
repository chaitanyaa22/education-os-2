import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  HttpCode,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ReportsService } from './reports.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const GenerateReportDtoSchema = z.object({
  personId: z.string().uuid('Valid student id required'),
});

const UpdateReportDtoSchema = z.object({
  content: z.string().min(20, 'Report content is too short'),
});

@Controller('reports')
@UseGuards(AuthGuard, RoleGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post('generate')
  @RequireRole(['TEACHER'])
  @HttpCode(201)
  async generateDraft(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = GenerateReportDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    try {
      return await this.reportsService.generateDraft(user, validation.data.personId);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new BadRequestException({
        code: 'REPORT_GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Failed to generate report',
      });
    }
  }

  @Get()
  @RequireRole(['TEACHER', 'PRINCIPAL'])
  async listForStudent(@Query('personId') personId: string, @CurrentUser() user: JwtPayload) {
    if (!personId) {
      throw new BadRequestException({
        code: 'PERSON_ID_REQUIRED',
        message: 'personId query parameter is required',
      });
    }
    return this.reportsService.listForStudent(user, personId);
  }

  @Get('mine')
  @RequireRole(['PARENT'])
  async listForParent(@CurrentUser() user: JwtPayload) {
    return this.reportsService.listForParent(user);
  }

  @Patch(':id')
  @RequireRole(['TEACHER'])
  async updateDraft(
    @Param('id') reportId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const validation = UpdateReportDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    return this.reportsService.updateDraft(user, reportId, validation.data.content);
  }

  @Post(':id/approve')
  @RequireRole(['TEACHER'])
  @HttpCode(200)
  async approve(@Param('id') reportId: string, @CurrentUser() user: JwtPayload) {
    return this.reportsService.approve(user, reportId);
  }
}
