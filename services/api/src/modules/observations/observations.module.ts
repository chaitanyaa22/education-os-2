import { Module } from '@nestjs/common';
import { ObservationsService } from './observations.service';
import { ObservationsController } from './observations.controller';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  providers: [ObservationsService, PrismaService],
  controllers: [ObservationsController],
  exports: [ObservationsService],
})
export class ObservationsModule {}
