import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  UseGuards,
  HttpCode,
  BadRequestException,
} from '@nestjs/common';
import { ObservationsService } from './observations.service';
import { AuthGuard } from '../auth/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { RequireRole } from '../auth/decorators/require-role.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const CreateObservationDtoSchema = z.object({
  personId: z.string().uuid('Valid student id required'),
  text: z.string().min(5, 'Observation must be at least 5 characters').max(500),
  tags: z.array(z.string()).default([]),
});

@Controller('observations')
@UseGuards(AuthGuard, RoleGuard)
export class ObservationsController {
  constructor(private readonly observationsService: ObservationsService) {}

  @Post()
  @RequireRole(['TEACHER'])
  @HttpCode(201)
  async createObservation(@Body() dto: unknown, @CurrentUser() user: JwtPayload) {
    const validation = CreateObservationDtoSchema.safeParse(dto);
    if (!validation.success) {
      throw new BadRequestException(validation.error.flatten().fieldErrors);
    }
    return this.observationsService.createObservation(user, validation.data);
  }

  @Get()
  @RequireRole(['TEACHER', 'PRINCIPAL'])
  async listObservations(
    @Query('personId') personId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!personId) {
      throw new BadRequestException({
        code: 'PERSON_ID_REQUIRED',
        message: 'personId query parameter is required',
      });
    }
    return this.observationsService.listObservations(user, personId);
  }
}
