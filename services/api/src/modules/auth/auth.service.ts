import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

/**
 * Auth service handles:
 * - JWT operations (sign, verify, refresh)
 * - Password hashing/verification via bcrypt
 * - Token generation (invite, reset) with TTL
 * - User status management
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Sign JWT payload into a token
   * Token TTL: 15 minutes
   */
  signJwt(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    return this.jwtService.sign(payload, {
      expiresIn: '15m',
      algorithm: 'HS256',
    });
  }

  /**
   * Verify JWT token and return decoded payload
   * Throws if invalid or expired
   */
  verifyJwt(token: string): JwtPayload {
    return this.jwtService.verify(token);
  }

  /**
   * Refresh token by verifying old token and issuing new one
   * Called on request if token is within 2-min expiry window
   */
  refreshJwt(oldToken: string): string {
    const payload = this.verifyJwt(oldToken);
    // Remove iat/exp from old payload
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { iat, exp, ...refreshPayload } = payload;
    return this.signJwt(refreshPayload);
  }

  /**
   * Hash password using bcrypt (salt rounds: 10)
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }

  /**
   * Verify password against hash
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generate invite token (32 bytes, hex-encoded)
   * Expire in 30 days
   */
  generateInviteToken(): { token: string; expiresAt: Date } {
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);
    return { token, expiresAt };
  }

  /**
   * Generate password reset token (32 bytes, hex-encoded)
   * Expire in 24 hours
   */
  generateResetToken(): { token: string; expiresAt: Date } {
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);
    return { token, expiresAt };
  }

  /**
   * Validate invite token: check exists and not expired
   * Returns user or null if invalid
   */
  async validateInviteToken(token: string) {
    return this.prisma.user.findFirst({
      where: {
        inviteToken: token,
        inviteTokenExpiry: { gt: new Date() },
        status: 'INVITED',
      },
    });
  }

  /**
   * Validate reset token: check exists and not expired
   * Returns user or null if invalid
   */
  async validateResetToken(token: string) {
    return this.prisma.user.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: { gt: new Date() },
      },
    });
  }

  /**
   * Clear invite token after user accepts
   */
  async clearInviteToken(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        inviteToken: null,
        inviteTokenExpiry: null,
      },
    });
  }

  /**
   * Clear reset token after user confirms new password
   */
  async clearResetToken(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        resetToken: null,
        resetTokenExpiry: null,
      },
    });
  }

  /**
   * Update lastLoginAt timestamp
   */
  async recordLogin(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
    });
  }
}
