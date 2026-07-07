import { Module } from '@nestjs/common';
import { InstitutionService } from './institution.service';
import { InstitutionController } from './institution.controller';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../common/prisma/prisma.service';

@Module({
  imports: [AuthModule],
  providers: [InstitutionService, PrismaService],
  controllers: [InstitutionController],
  exports: [InstitutionService],
})
export class InstitutionModule {}
