import { Controller, Post, Body, UseGuards, HttpCode, BadRequestException, NotFoundException } from '@nestjs/common';
import { PtmService } from './ptm.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const PreparePtmDtoSchema = z.object({
  personId: z.string().uuid('Valid student id required'),
});

@Controller('ptm')
@UseGuards(AuthGuard, RoleGuard)
export class PtmController {
  constructor(private readonly ptmService: PtmService) {}

  @Post('prepare')
  @RequireRole(['TEACHER'])
  @HttpCode(200)
  async preparePtmBrief(
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ): Promise<{ title: string; brief: string }> {
    const validation = PreparePtmDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }

    try {
      return await this.ptmService.preparePtmBrief(user, validation.data.personId);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new BadRequestException({
        code: 'PTM_PREP_FAILED',
        message: error instanceof Error ? error.message : 'Failed to prepare PTM brief',
      });
    }
  }
}
