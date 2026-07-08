import { Module } from '@nestjs/common';
import { StudentsService } from './students.service';
import { StudentsController } from './students.controller';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  providers: [StudentsService, PrismaService],
  controllers: [StudentsController],
  exports: [StudentsService],
})
export class StudentsModule {}
