import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { QuizzesService } from './quizzes.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const GenerateQuizDtoSchema = z.object({
  classGroupId: z.string().uuid(),
  subjectName: z.string().min(2).max(50),
  grade: z.number().int().min(1).max(12),
  topic: z.string().min(3).max(120),
  questionCount: z.number().int().min(4).max(20).default(8),
  timeLimitMin: z.number().int().min(5).max(120).optional(),
});

const UpdateQuestionDtoSchema = z.object({
  correctOptionKey: z.string().min(1).max(2).optional(),
  marks: z.number().min(0.5).max(10).optional(),
  modelAnswer: z.string().min(3).max(1000).optional(),
});

const SubmitAttemptDtoSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        selectedOptionKey: z.string().max(2).optional(),
        answerText: z.string().max(3000).optional(),
        timeMs: z.number().int().min(0).max(3_600_000).optional(),
        answerChanges: z.number().int().min(0).max(200).optional(),
      }),
    )
    .min(1)
    .max(30),
});

const OverrideDtoSchema = z.object({
  marksAwarded: z.number().min(0).max(10),
});

@Controller('quizzes')
@UseGuards(AuthGuard, RoleGuard)
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  // ----- teacher -----

  @Post('generate')
  @RequireRole(['TEACHER'])
  @HttpCode(201)
  async generate(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = GenerateQuizDtoSchema.safeParse(dto);
    if (!validation.success) throw new BadRequestException(validation.error.flatten().fieldErrors);
    try {
      return await this.quizzesService.generateQuiz(user, validation.data);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new BadRequestException({
        code: 'QUIZ_GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Failed to generate quiz',
      });
    }
  }

  @Get()
  @RequireRole(['TEACHER'])
  async list(@CurrentUser() user: JwtPayload) {
    return this.quizzesService.listForTeacher(user);
  }

  // ----- student (specific routes before :id) -----

  @Get('assigned')
  @RequireRole(['STUDENT'])
  async assigned(@CurrentUser() user: JwtPayload) {
    return this.quizzesService.assignedForStudent(user);
  }

  @Post('attempts/:attemptId/submit')
  @RequireRole(['STUDENT'])
  @HttpCode(200)
  async submit(
    @Param('attemptId') attemptId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const validation = SubmitAttemptDtoSchema.safeParse(dto);
    if (!validation.success) throw new BadRequestException(validation.error.flatten().fieldErrors);
    try {
      return await this.quizzesService.submitAttempt(user, attemptId, validation.data.answers);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new BadRequestException({
        code: 'SUBMIT_FAILED',
        message: error instanceof Error ? error.message : 'Failed to submit attempt',
      });
    }
  }

  @Get('attempts/:attemptId')
  @RequireRole(['STUDENT', 'TEACHER'])
  async attemptResult(@Param('attemptId') attemptId: string, @CurrentUser() user: JwtPayload) {
    return this.quizzesService.attemptResult(user, attemptId);
  }

  @Patch('responses/:responseId/override')
  @RequireRole(['TEACHER'])
  async override(
    @Param('responseId') responseId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const validation = OverrideDtoSchema.safeParse(dto);
    if (!validation.success) throw new BadRequestException(validation.error.flatten().fieldErrors);
    return this.quizzesService.overrideResponse(user, responseId, validation.data.marksAwarded);
  }

  @Patch('questions/:questionId')
  @RequireRole(['TEACHER'])
  async updateQuestion(
    @Param('questionId') questionId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const validation = UpdateQuestionDtoSchema.safeParse(dto);
    if (!validation.success) throw new BadRequestException(validation.error.flatten().fieldErrors);
    return this.quizzesService.updateQuestion(user, questionId, validation.data);
  }

  @Delete('questions/:questionId')
  @RequireRole(['TEACHER'])
  async removeQuestion(@Param('questionId') questionId: string, @CurrentUser() user: JwtPayload) {
    return this.quizzesService.removeQuestion(user, questionId);
  }

  // ----- shared param routes last -----

  @Get(':id')
  @RequireRole(['TEACHER'])
  async get(@Param('id') quizId: string, @CurrentUser() user: JwtPayload) {
    return this.quizzesService.getForTeacher(user, quizId);
  }

  @Post(':id/publish')
  @RequireRole(['TEACHER'])
  @HttpCode(200)
  async publish(@Param('id') quizId: string, @CurrentUser() user: JwtPayload) {
    return this.quizzesService.publish(user, quizId);
  }

  @Get(':id/results')
  @RequireRole(['TEACHER'])
  async results(@Param('id') quizId: string, @CurrentUser() user: JwtPayload) {
    return this.quizzesService.resultsForTeacher(user, quizId);
  }

  @Post(':id/attempts')
  @RequireRole(['STUDENT'])
  @HttpCode(201)
  async startAttempt(@Param('id') quizId: string, @CurrentUser() user: JwtPayload) {
    return this.quizzesService.startAttempt(user, quizId);
  }
}
