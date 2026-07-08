import { Controller, Post, Body, UseGuards, HttpCode } from '@nestjs/common';
import { LessonsService } from './lessons.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';
import { BadRequestException } from '@nestjs/common';

const GenerateLessonDtoSchema = z.object({
  subject: z.string().min(2, 'Subject is required'),
  grade: z.number().min(1).max(12, 'Grade must be between 1-12'),
  topic: z.string().min(3, 'Topic is required'),
  duration: z.number().optional().default(45),
  objectives: z.string().optional(),
});

type GenerateLessonDto = z.infer<typeof GenerateLessonDtoSchema>;

@Controller('lessons')
@UseGuards(AuthGuard, RoleGuard)
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  @Post('generate')
  @RequireRole(['TEACHER'])
  @HttpCode(200)
  async generateLesson(
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ): Promise<{ lesson: string; title: string }> {
    const validation = GenerateLessonDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }

    try {
      return await this.lessonsService.generateLesson(user, validation.data);
    } catch (error) {
      throw new BadRequestException({
        code: 'LESSON_GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Failed to generate lesson',
      });
    }
  }
}
