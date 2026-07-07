/**
 * Auth DTOs with Zod validation schemas
 * Used by both API (validation) and Web (client-side validation)
 */
import { z } from 'zod';

/**
 * POST /auth/signup
 * Create institution + first admin user
 */
export const SignupDtoSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  institutionName: z.string().min(2, 'Institution name must be at least 2 characters'),
  type: z.enum(['SCHOOL', 'COACHING', 'COLLEGE']),
  city: z.string().optional(),
});

export type SignupDto = z.infer<typeof SignupDtoSchema>;

/**
 * POST /auth/login
 * Email + password authentication
 */
export const LoginDtoSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginDto = z.infer<typeof LoginDtoSchema>;

/**
 * POST /auth/invite
 * Admin/Principal invites staff with role
 */
export const InviteDtoSchema = z.object({
  email: z.string().email('Invalid email format'),
  role: z.enum(['ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT']),
});

export type InviteDto = z.infer<typeof InviteDtoSchema>;

/**
 * POST /auth/invite/accept
 * Accept invite: validate token + set password
 */
export const AcceptInviteDtoSchema = z.object({
  inviteToken: z.string().min(1, 'Invite token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export type AcceptInviteDto = z.infer<typeof AcceptInviteDtoSchema>;

/**
 * POST /auth/password-reset
 * Request password reset link via email
 */
export const ResetPasswordRequestDtoSchema = z.object({
  email: z.string().email('Invalid email format'),
});

export type ResetPasswordRequestDto = z.infer<typeof ResetPasswordRequestDtoSchema>;

/**
 * POST /auth/password-reset/confirm
 * Confirm password reset with token + new password
 */
export const ConfirmResetPasswordDtoSchema = z.object({
  resetToken: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export type ConfirmResetPasswordDto = z.infer<typeof ConfirmResetPasswordDtoSchema>;

/**
 * Refresh token response payload
 */
export const RefreshTokenResponseSchema = z.object({
  token: z.string(),
  expiresIn: z.number(),
});

export type RefreshTokenResponse = z.infer<typeof RefreshTokenResponseSchema>;

/**
 * Login/Signup response with JWT
 */
export const AuthResponseSchema = z.object({
  token: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    fullName: z.string(),
    role: z.enum(['ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT']),
    institutionId: z.string(),
  }),
  expiresIn: z.number(),
});

export type AuthResponse = z.infer<typeof AuthResponseSchema>;

/**
 * API error response (standardized across all endpoints)
 */
export const ApiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.any()).optional(),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;
