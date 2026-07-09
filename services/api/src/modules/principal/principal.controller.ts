import { Controller, Get, UseGuards } from '@nestjs/common';
import { PrincipalService } from './principal.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';

@Controller('principal')
@UseGuards(AuthGuard, RoleGuard)
export class PrincipalController {
  constructor(private readonly principalService: PrincipalService) {}

  @Get('overview')
  @RequireRole(['PRINCIPAL'])
  async getOverview(@CurrentUser() user: JwtPayload) {
    return this.principalService.getOverview(user);
  }
}
