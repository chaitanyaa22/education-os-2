import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LlmService } from './llm.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Global module so any feature module can inject LlmService without re-importing.
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [LlmService, PrismaService],
  exports: [LlmService],
})
export class LlmModule {}
