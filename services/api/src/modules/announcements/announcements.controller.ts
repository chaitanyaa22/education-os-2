import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  BadRequestException,
} from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const CreateAnnouncementDtoSchema = z.object({
  title: z.string().min(3, 'Title required').max(150),
  body: z.string().min(3, 'Body required').max(2000),
  audience: z
    .array(z.enum(['ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT']))
    .default([]),
});

@Controller('announcements')
@UseGuards(AuthGuard, RoleGuard)
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Post()
  @RequireRole(['ADMIN', 'PRINCIPAL'])
  @HttpCode(201)
  async create(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = CreateAnnouncementDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    return this.announcementsService.create(user, validation.data);
  }

  @Get()
  async list(@CurrentUser() user: JwtPayload) {
    return this.announcementsService.list(user);
  }

  @Delete(':id')
  @RequireRole(['ADMIN', 'PRINCIPAL'])
  async remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.announcementsService.remove(user, id);
  }
}
