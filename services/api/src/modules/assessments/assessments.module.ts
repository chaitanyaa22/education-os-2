import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AssessmentsService } from './assessments.service';
import { AssessmentsController } from './assessments.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ConfigModule, AuthModule],
  providers: [AssessmentsService],
  controllers: [AssessmentsController],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}
