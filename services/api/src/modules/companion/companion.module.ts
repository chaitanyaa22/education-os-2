import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CompanionService } from './companion.service';
import { CompanionController } from './companion.controller';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ConfigModule, AuthModule],
  providers: [CompanionService, PrismaService],
  controllers: [CompanionController],
})
export class CompanionModule {}
