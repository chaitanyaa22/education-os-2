import { Controller, Get, UseGuards } from '@nestjs/common';
import { AiUsageService } from './ai-usage.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';

@Controller('ai-usage')
@UseGuards(AuthGuard, RoleGuard)
export class AiUsageController {
  constructor(private readonly aiUsageService: AiUsageService) {}

  @Get('summary')
  @RequireRole(['ADMIN', 'PRINCIPAL'])
  async getSummary(@CurrentUser() user: JwtPayload) {
    return this.aiUsageService.getSummary(user);
  }
}
