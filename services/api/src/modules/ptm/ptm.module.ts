import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PtmService } from './ptm.service';
import { PtmController } from './ptm.controller';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ConfigModule, AuthModule],
  providers: [PtmService, PrismaService],
  controllers: [PtmController],
  exports: [PtmService],
})
export class PtmModule {}
