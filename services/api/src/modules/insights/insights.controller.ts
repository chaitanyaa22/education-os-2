import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { InsightsService } from './insights.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';

@Controller('insights')
@UseGuards(AuthGuard, RoleGuard)
export class InsightsController {
  constructor(private readonly insightsService: InsightsService) {}

  // specific routes before :personId

  @Get('growth/mine')
  @RequireRole(['STUDENT'])
  async growthMine(@CurrentUser() user: JwtPayload) {
    return this.insightsService.growthForStudent(user);
  }

  @Get('growth/child/:personId')
  @RequireRole(['PARENT'])
  async growthChild(@Param('personId') personId: string, @CurrentUser() user: JwtPayload) {
    return this.insightsService.growthForParent(user, personId);
  }

  @Get('growth/:personId')
  @RequireRole(['TEACHER', 'PRINCIPAL'])
  async growth(@Param('personId') personId: string, @CurrentUser() user: JwtPayload) {
    return this.insightsService.growthProfile(user.institutionId, personId, { curated: false });
  }

  @Get('class/:classGroupId')
  @RequireRole(['TEACHER', 'PRINCIPAL'])
  async classInsights(@Param('classGroupId') classGroupId: string, @CurrentUser() user: JwtPayload) {
    return this.insightsService.classInsights(user, classGroupId);
  }

  @Get('cohorts')
  @RequireRole(['PRINCIPAL'])
  async cohorts(@CurrentUser() user: JwtPayload) {
    return this.insightsService.cohorts(user);
  }

  @Get('parent-digest')
  @RequireRole(['PARENT'])
  async parentDigest(@CurrentUser() user: JwtPayload) {
    return this.insightsService.parentDigest(user);
  }
}
