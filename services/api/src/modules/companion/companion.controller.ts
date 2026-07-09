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

const PlanDtoSchema = z.object({
  goal: z.string().min(3, 'Goal required').max(200),
  subjects: z.array(z.string().min(1)).min(1, 'Pick at least one subject').max(8),
  days: z.number().int().min(1).max(60),
  hoursPerDay: z.number().min(0.5).max(8),
});

const ReflectionDtoSchema = z.object({
  prompt: z.string().min(3).max(300),
  text: z.string().min(5, 'Write a little more').max(1000),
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

  @Post('plan')
  @RequireRole(['STUDENT'])
  @HttpCode(201)
  async generatePlan(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = PlanDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    try {
      return await this.companionService.generatePlan(user, validation.data);
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new BadRequestException({
        code: 'PLAN_GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Failed to generate plan',
      });
    }
  }

  @Get('plans')
  @RequireRole(['STUDENT'])
  async myPlans(@CurrentUser() user: JwtPayload) {
    return this.companionService.myPlans(user);
  }

  @Get('reflection/prompt')
  @RequireRole(['STUDENT'])
  getReflectionPrompt() {
    return this.companionService.getReflectionPrompt();
  }

  @Post('reflection')
  @RequireRole(['STUDENT'])
  @HttpCode(201)
  async submitReflection(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = ReflectionDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    return this.companionService.submitReflection(user, validation.data);
  }

  @Get('timeline')
  @RequireRole(['STUDENT'])
  async myTimeline(@CurrentUser() user: JwtPayload) {
    return this.companionService.myTimeline(user);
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
