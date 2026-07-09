import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  BadRequestException,
} from '@nestjs/common';
import { StudentsService } from './students.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const CreateStudentDtoSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  admissionNo: z.string().min(1, 'Admission number is required'),
});

const InviteParentDtoSchema = z.object({
  email: z.string().email('Valid email required'),
  fullName: z.string().optional(),
  relation: z.enum(['MOTHER', 'FATHER', 'GUARDIAN']).optional(),
});

const CreateStudentAccountDtoSchema = z.object({
  email: z.string().email('Valid email required'),
});

@Controller('students')
@UseGuards(AuthGuard, RoleGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @RequireRole(['ADMIN', 'PRINCIPAL', 'TEACHER'])
  @HttpCode(201)
  async createStudent(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = CreateStudentDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }

    try {
      return await this.studentsService.createStudent(user, validation.data);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create student';
      if (message.includes('Unique constraint')) {
        throw new BadRequestException({
          code: 'ADMISSION_NO_EXISTS',
          message: 'A student with this admission number already exists',
        });
      }
      throw new BadRequestException({ code: 'STUDENT_CREATE_FAILED', message });
    }
  }

  @Get()
  @RequireRole(['ADMIN', 'PRINCIPAL', 'TEACHER'])
  async listStudents(@CurrentUser() user: JwtPayload) {
    return this.studentsService.listStudents(user);
  }

  @Get('mine')
  @RequireRole(['PARENT'])
  async listGuardedChildren(@CurrentUser() user: JwtPayload) {
    return this.studentsService.listGuardedChildren(user);
  }

  @Get(':personId/timeline')
  @RequireRole(['PRINCIPAL', 'TEACHER'])
  async getTimeline(@Param('personId') personId: string, @CurrentUser() user: JwtPayload) {
    return this.studentsService.getTimeline(user, personId);
  }

  @Post(':personId/account')
  @RequireRole(['ADMIN', 'PRINCIPAL', 'TEACHER'])
  @HttpCode(201)
  async createStudentAccount(
    @Param('personId') personId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const validation = CreateStudentAccountDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    return this.studentsService.createStudentAccount(user, personId, validation.data);
  }

  @Post(':personId/parent')
  @RequireRole(['ADMIN', 'PRINCIPAL', 'TEACHER'])
  @HttpCode(201)
  async inviteParent(
    @Param('personId') personId: string,
    @Body() dto: unknown,
    @CurrentUser() user: JwtPayload,
  ) {
    const validation = InviteParentDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    return this.studentsService.inviteParent(user, personId, validation.data);
  }
}
