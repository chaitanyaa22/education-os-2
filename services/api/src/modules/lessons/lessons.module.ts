import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LessonsService } from './lessons.service';
import { LessonsController } from './lessons.controller';
import { PrismaService } from '../../common/prisma/prisma.service';

@Module({
  imports: [ConfigModule],
  providers: [LessonsService, PrismaService],
  controllers: [LessonsController],
  exports: [LessonsService],
})
export class LessonsModule {}
