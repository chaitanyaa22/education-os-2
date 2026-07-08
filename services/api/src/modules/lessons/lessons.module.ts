import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LessonsService } from './lessons.service';
import { LessonsController } from './lessons.controller';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ConfigModule, AuthModule],
  providers: [LessonsService, PrismaService],
  controllers: [LessonsController],
  exports: [LessonsService],
})
export class LessonsModule {}
