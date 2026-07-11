import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  HttpCode,
  BadRequestException,
} from '@nestjs/common';
import { IntelligenceService } from './intelligence.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const ApproveDtoSchema = z.object({
  editedStatement: z.string().min(15).max(200).optional(),
});

const DismissDtoSchema = z.object({
  reason: z.string().max(300).optional(),
});

@Controller('intelligence')
@UseGuards(AuthGuard, RoleGuard)
export class IntelligenceController {
  constructor(private readonly intelligenceService: IntelligenceService) {}

  @Post('analyze/:personId')
  @RequireRole(['TEACHER', 'PRINCIPAL'])
  @HttpCode(200)
  async analyze(@Param('personId') personId: string, @CurrentUser() user: JwtPayload) {
    return this.intelligenceService.analyzeStudent(user, personId);
  }

  @Get('signals')
  @RequireRole(['TEACHER', 'PRINCIPAL'])
  async listSignals(@Query('status') status: string | undefined, @CurrentUser() user: JwtPayload) {
    const s = (status || 'PROPOSED').toUpperCase();
    if (!['PROPOSED', 'APPROVED', 'DISMISSED'].includes(s)) {
      throw new BadRequestException({ code: 'BAD_STATUS', message: 'Invalid status' });
    }
    return this.intelligenceService.listSignals(user, s as 'PROPOSED' | 'APPROVED' | 'DISMISSED');
  }

  @Post('signals/:id/approve')
  @RequireRole(['TEACHER'])
  @HttpCode(200)
  async approve(
    @Param('id') signalId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const validation = ApproveDtoSchema.safeParse(dto ?? {});
    if (!validation.success) throw new BadRequestException(validation.error.flatten().fieldErrors);
    return this.intelligenceService.approveSignal(user, signalId, validation.data.editedStatement);
  }

  @Post('signals/:id/dismiss')
  @RequireRole(['TEACHER'])
  @HttpCode(200)
  async dismiss(
    @Param('id') signalId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const validation = DismissDtoSchema.safeParse(dto ?? {});
    if (!validation.success) throw new BadRequestException(validation.error.flatten().fieldErrors);
    return this.intelligenceService.dismissSignal(user, signalId, validation.data.reason);
  }

  @Get('profile/:personId')
  @RequireRole(['TEACHER', 'PRINCIPAL'])
  async profile(@Param('personId') personId: string, @CurrentUser() user: JwtPayload) {
    return this.intelligenceService.cognitiveProfile(user, personId);
  }
}
