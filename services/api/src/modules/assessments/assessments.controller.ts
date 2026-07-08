import { Controller, Post, Body, UseGuards, HttpCode, BadRequestException } from '@nestjs/common';
import { AssessmentsService } from './assessments.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const GenerateAssessmentDtoSchema = z.object({
  subject: z.string().min(2, 'Subject is required'),
  grade: z.number().min(1).max(12, 'Grade must be between 1-12'),
  topic: z.string().min(3, 'Topic is required'),
  questionCount: z.number().min(3).max(30).default(10),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD', 'MIXED']).default('MIXED'),
  format: z.enum(['MCQ', 'SHORT_ANSWER', 'MIXED']).default('MIXED'),
  maxMarks: z.number().optional(),
  duration: z.number().optional(),
});

@Controller('assessments')
@UseGuards(AuthGuard, RoleGuard)
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Post('generate')
  @RequireRole(['TEACHER'])
  @HttpCode(200)
  async generateAssessment(
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ): Promise<{ assessment: string; title: string }> {
    const validation = GenerateAssessmentDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }

    try {
      return await this.assessmentsService.generateAssessment(user, validation.data);
    } catch (error) {
      throw new BadRequestException({
        code: 'ASSESSMENT_GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Failed to generate assessment',
      });
    }
  }
}
