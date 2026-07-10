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
import { TimetableService } from './timetable.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const SetSlotDtoSchema = z.object({
  classGroupId: z.string().uuid(),
  dayOfWeek: z.number().int().min(1).max(6),
  periodNo: z.number().int().min(1).max(8),
  subject: z.string().max(50),
  teacherId: z.string().uuid().nullable().optional(),
});

@Controller('timetable')
@UseGuards(AuthGuard, RoleGuard)
export class TimetableController {
  constructor(private readonly timetableService: TimetableService) {}

  @Get('classes')
  @RequireRole(['ADMIN', 'PRINCIPAL', 'TEACHER'])
  async listClasses(@CurrentUser() user: JwtPayload) {
    return this.timetableService.listClasses(user);
  }

  @Get('teachers')
  @RequireRole(['ADMIN', 'PRINCIPAL'])
  async listTeachers(@CurrentUser() user: JwtPayload) {
    return this.timetableService.listTeachers(user);
  }

  @Get('mine')
  @RequireRole(['STUDENT', 'TEACHER'])
  async myTimetable(@CurrentUser() user: JwtPayload) {
    return this.timetableService.myTimetable(user);
  }

  @Get('class/:classGroupId')
  @RequireRole(['ADMIN', 'PRINCIPAL', 'TEACHER'])
  async getClassTimetable(
    @Param('classGroupId') classGroupId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.timetableService.getClassTimetable(user, classGroupId);
  }

  @Post('slots')
  @RequireRole(['ADMIN', 'PRINCIPAL'])
  @HttpCode(200)
  async setSlot(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = SetSlotDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    return this.timetableService.setSlot(user, validation.data);
  }
}
