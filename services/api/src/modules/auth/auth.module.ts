import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { AuthGuard, TenantGuard } from './auth.guard';
import { RoleGuard } from './guards/role.guard';
import { PrismaService } from '../../common/prisma/prisma.service';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'dev-secret-key',
      signOptions: { algorithm: 'HS256' },
    }),
  ],
  providers: [AuthService, AuthGuard, TenantGuard, RoleGuard, PrismaService],
  controllers: [AuthController],
  exports: [AuthService, AuthGuard, TenantGuard, RoleGuard],
})
export class AuthModule {}
