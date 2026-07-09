import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  UseGuards,
  HttpCode,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { CompanionService } from './companion.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const ChatDtoSchema = z.object({
  sessionId: z.string().uuid().optional(),
  message: z.string().min(1, 'Message required').max(2000, 'Message too long'),
});

@Controller('companion')
@UseGuards(AuthGuard, RoleGuard)
export class CompanionController {
  constructor(private readonly companionService: CompanionService) {}

  @Post('chat')
  @RequireRole(['STUDENT'])
  @HttpCode(200)
  async chat(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = ChatDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    try {
      return await this.companionService.chat(user, validation.data);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ForbiddenException) throw error;
      throw new BadRequestException({
        code: 'COMPANION_CHAT_FAILED',
        message: error instanceof Error ? error.message : 'Chat failed',
      });
    }
  }

  @Get('sessions/mine')
  @RequireRole(['STUDENT'])
  async mySessions(@CurrentUser() user: JwtPayload) {
    return this.companionService.mySessions(user);
  }

  @Get('sessions')
  @RequireRole(['TEACHER', 'PRINCIPAL'])
  async reviewSessions(@Query('personId') personId: string, @CurrentUser() user: JwtPayload) {
    if (!personId) {
      throw new BadRequestException({
        code: 'PERSON_ID_REQUIRED',
        message: 'personId query parameter is required',
      });
    }
    return this.companionService.reviewSessions(user, personId);
  }
}
