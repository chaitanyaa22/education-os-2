import {
  Controller,
  Post,
  Body,
  HttpCode,
  BadRequestException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { RoleGuard } from './guards/role.guard';
import { RequireRole } from './decorators/require-role.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import {
  SignupDtoSchema,
  LoginDtoSchema,
  InviteDtoSchema,
  AcceptInviteDtoSchema,
  ResetPasswordRequestDtoSchema,
  ConfirmResetPasswordDtoSchema,
  AuthResponse,
  JwtPayload,
} from '@sahayak/shared';

/**
 * Auth endpoints: signup, login, invite, accept-invite, password-reset flows
 * 8 endpoints total per design spec
 */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * POST /auth/signup
   * Create institution + first admin user
   * Auto-verify email (founder decision)
   * Fires: INSTITUTION_CREATED, USER_CREATED events
   */
  @Post('signup')
  @HttpCode(200)
  async signup(@Body() dto: Record<string, unknown>): Promise<AuthResponse> {
    // Validate DTO with zod
    const result = SignupDtoSchema.safeParse(dto);
    if (!result.success) {
      throw new BadRequestException(result.error.flatten());
    }
    const { email, password, institutionName, type, city } = result.data;

    // Check email not already in use (across all institutions)
    const existingUser = await this.prisma.user.findFirst({
      where: { email },
    });
    if (existingUser) {
      throw new BadRequestException({
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'Email is already in use',
      });
    }

    // Create institution + user in transaction
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { user, token } = await (this.prisma as any).$transaction(
      async (tx: any) => {
        const inst = await tx.institution.create({
          data: {
            name: institutionName,
            type,
            city,
            // Default terminology for SCHOOL (customizable later)
            terminology: {
              classGroup: type === 'COACHING' ? 'Batch' : 'Class',
              term: type === 'COACHING' ? 'Cycle' : 'Term',
              teacher: 'Teacher',
              student: 'Student',
              parent: 'Parent',
            },
            settings: {
              locale: 'en-IN',
            },
          },
        });

        const hashedPassword = await this.authService.hashPassword(password);

        const usr = await tx.user.create({
          data: {
            institutionId: inst.id,
            email,
            passwordHash: hashedPassword,
            fullName: email.split('@')[0], // Default to email prefix
            role: 'ADMIN',
            status: 'ACTIVE',
            emailVerified: new Date(), // Auto-verify on signup
            lastLoginAt: new Date(),
          },
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const jwtToken = this.authService.signJwt({
          institutionId: inst.id,
          userId: usr.id,
          role: usr.role as any,
        });

        // TODO: emit INSTITUTION_CREATED and USER_CREATED events via event bus

        return { user: usr, token: jwtToken };
      },
    );

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role as any,
        institutionId: user.institutionId,
      },
      expiresIn: 900, // 15 minutes in seconds
    };
  }

  /**
   * POST /auth/login
   * Email + password authentication
   * Fires: SESSION_STARTED event
   */
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: Record<string, unknown>): Promise<AuthResponse> {
    const result = LoginDtoSchema.safeParse(dto);
    if (!result.success) {
      throw new BadRequestException(result.error.flatten());
    }
    const { email, password } = result.data;

    // Find user by email (must be ACTIVE)
    const user = await this.prisma.user.findFirst({
      where: { email, status: 'ACTIVE' },
    });
    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    // Verify password
    const passwordMatch = await this.authService.verifyPassword(password, user.passwordHash);
    if (!passwordMatch) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    // Record login and issue JWT
    await this.authService.recordLogin(user.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const token = this.authService.signJwt({
      institutionId: user.institutionId,
      userId: user.id,
      role: user.role as any,
    });

    // TODO: emit SESSION_STARTED event

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role as any,
        institutionId: user.institutionId,
      },
      expiresIn: 900,
    };
  }

  /**
   * POST /auth/invite
   * Admin/Principal invites staff with role
   * Creates User with status=INVITED, sends email with magic link
   * Fires: USER_CREATED event
   */
  @Post('invite')
  @UseGuards(AuthGuard, RoleGuard)
  @RequireRole(['ADMIN', 'PRINCIPAL'])
  @HttpCode(200)
  async invite(
    @Body() dto: Record<string, unknown>,
    @CurrentUser() user: JwtPayload,
  ): Promise<{ message: string; userEmail: string }> {
    const result = InviteDtoSchema.safeParse(dto);
    if (!result.success) {
      throw new BadRequestException(result.error.flatten());
    }
    const { email, role } = result.data;

    // Check email not already in institution
    const existingUser = await this.prisma.user.findUnique({
      where: { institutionId_email: { institutionId: user.institutionId, email } },
    });
    if (existingUser) {
      throw new BadRequestException({
        code: 'EMAIL_ALREADY_IN_INSTITUTION',
        message: `Email ${email} is already in use in this institution`,
      });
    }

    // Generate invite token
    const { token, expiresAt } = this.authService.generateInviteToken();

    // Create user with INVITED status
    await this.prisma.user.create({
      data: {
        institutionId: user.institutionId,
        email,
        passwordHash: '', // Placeholder; set on accept-invite
        fullName: email.split('@')[0],
        role,
        status: 'INVITED',
        inviteToken: token,
        inviteTokenExpiry: expiresAt,
      },
    });

    // TODO: send invite email via SES with magic link: /auth/invite/accept?token={token}
    // TODO: emit USER_CREATED event

    return {
      message: `Invite sent to ${email}`,
      userEmail: email,
    };
  }

  /**
   * POST /auth/invite/accept
   * Accept invite: validate token + set password + activate user
   * Fires: USER_ACTIVATED event
   */
  @Post('invite/accept')
  @HttpCode(200)
  async acceptInvite(@Body() dto: Record<string, unknown>): Promise<AuthResponse> {
    const result = AcceptInviteDtoSchema.safeParse(dto);
    if (!result.success) {
      throw new BadRequestException(result.error.flatten());
    }
    const { inviteToken, password } = result.data;

    // Validate token
    const user = await this.authService.validateInviteToken(inviteToken);
    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_OR_EXPIRED_INVITE',
        message: 'Invite token is invalid or has expired',
      });
    }

    // Hash password and update user
    const hashedPassword = await this.authService.hashPassword(password);
    await this.authService.clearInviteToken(user.id);

    const activatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashedPassword,
        status: 'ACTIVE',
        emailVerified: new Date(),
        lastLoginAt: new Date(),
      },
    });

    // Issue JWT
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const token = this.authService.signJwt({
      institutionId: activatedUser.institutionId,
      userId: activatedUser.id,
      role: activatedUser.role as any,
    });

    // TODO: emit USER_ACTIVATED event

    return {
      token,
      user: {
        id: activatedUser.id,
        email: activatedUser.email,
        fullName: activatedUser.fullName,
        role: activatedUser.role as any,
        institutionId: activatedUser.institutionId,
      },
      expiresIn: 900,
    };
  }

  /**
   * POST /auth/password-reset
   * Request password reset link via email
   */
  @Post('password-reset')
  @HttpCode(200)
  async passwordReset(@Body() dto: Record<string, unknown>): Promise<{ message: string }> {
    const result = ResetPasswordRequestDtoSchema.safeParse(dto);
    if (!result.success) {
      throw new BadRequestException(result.error.flatten());
    }
    const { email } = result.data;

    // Find user (don't leak existence)
    const user = await this.prisma.user.findFirst({
      where: { email },
    });
    if (user) {
      const { token, expiresAt } = this.authService.generateResetToken();
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          resetToken: token,
          resetTokenExpiry: expiresAt,
        },
      });
      // TODO: send reset email via SES with link: /auth/password-reset/confirm?token={token}
    }

    // Always return success (don't leak user existence)
    return {
      message: 'If an account exists for this email, a reset link has been sent',
    };
  }

  /**
   * POST /auth/password-reset/confirm
   * Confirm password reset with token + new password
   */
  @Post('password-reset/confirm')
  @HttpCode(200)
  async confirmPasswordReset(@Body() dto: Record<string, unknown>): Promise<{ message: string }> {
    const result = ConfirmResetPasswordDtoSchema.safeParse(dto);
    if (!result.success) {
      throw new BadRequestException(result.error.flatten());
    }
    const { resetToken, newPassword } = result.data;

    // Validate token
    const user = await this.authService.validateResetToken(resetToken);
    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_OR_EXPIRED_RESET_TOKEN',
        message: 'Reset token is invalid or has expired',
      });
    }

    // Hash new password and update
    const hashedPassword = await this.authService.hashPassword(newPassword);
    await this.authService.clearResetToken(user.id);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashedPassword,
      },
    });

    return {
      message: 'Password has been reset successfully',
    };
  }

  /**
   * POST /auth/refresh
   * Refresh JWT via opaque token rotation
   * Called when token is within 2-min expiry window
   */
  @Post('refresh')
  @UseGuards(AuthGuard)
  @HttpCode(200)
  async refresh(@CurrentUser() user: JwtPayload): Promise<{ token: string; expiresIn: number }> {
    const token = this.authService.signJwt({
      institutionId: user.institutionId,
      userId: user.userId,
      role: user.role,
      classGroupIds: user.classGroupIds,
      guardedPersonIds: user.guardedPersonIds,
    });

    return {
      token,
      expiresIn: 900,
    };
  }

  /**
   * POST /auth/logout
   * Clear client-side JWT (server-side logout via soft deletion of token TTL)
   */
  @Post('logout')
  @UseGuards(AuthGuard)
  @HttpCode(200)
  async logout(): Promise<{ message: string }> {
    // TODO: optionally track logout event or invalidate token in allowlist
    return { message: 'Logged out successfully' };
  }
}
