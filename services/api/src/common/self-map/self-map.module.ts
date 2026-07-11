import { Global, Module } from '@nestjs/common';
import { SelfMapService } from './self-map.service';
import { PrismaService } from '../prisma/prisma.service';

/** Global: any agent surface can inject SelfMapService to carry the learner forward. */
@Global()
@Module({
  providers: [SelfMapService, PrismaService],
  exports: [SelfMapService],
})
export class SelfMapModule {}
