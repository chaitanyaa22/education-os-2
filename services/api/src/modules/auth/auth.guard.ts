import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { JwtPayload } from '@sahayak/shared';

/**
 * AuthGuard validates JWT on protected endpoints
 * - Extracts token from Authorization header (Bearer <token>)
 * - Verifies signature + expiry
 * - Auto-refreshes if within 2-min expiry window (opaque rotation)
 * - Attaches user + institutionId to request for downstream handlers
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException({
        code: 'MISSING_AUTH_TOKEN',
        message: 'Authorization header is missing or malformed',
      });
    }

    try {
      const payload = this.authService.verifyJwt(token);

      // Check if token within 2-min of expiry; if so, rotate
      const now = Math.floor(Date.now() / 1000);
      const timeToExpiry = payload.exp - now;
      if (timeToExpiry < 120 && timeToExpiry > 0) {
        // Token expiring soon: issue new token and attach to response
        const newToken = this.authService.refreshJwt(token);
        request.headers['x-refreshed-token'] = newToken;
      }

      // Attach user to request for @CurrentUser decorator
      const requestWithUser = request as Request & { user?: JwtPayload; institutionId?: string };
      requestWithUser.user = payload;
      requestWithUser.institutionId = payload.institutionId;

      return true;
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_OR_EXPIRED_TOKEN',
        message: 'Authorization token is invalid or has expired',
      });
    }
  }

  private extractTokenFromHeader(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (!authHeader) return null;

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      throw new BadRequestException({
        code: 'MALFORMED_AUTH_HEADER',
        message: 'Authorization header must be "Bearer <token>"',
      });
    }

    return parts[1];
  }
}

/**
 * TenantGuard verifies that institutionId in JWT matches requested resource
 * Applied after AuthGuard; ensures no cross-tenant access
 */
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const requestWithUser = request as Request & { user?: JwtPayload };
    const user = requestWithUser.user as JwtPayload;

    if (!user || !user.institutionId) {
      throw new UnauthorizedException({
        code: 'MISSING_TENANT_CONTEXT',
        message: 'Unable to determine tenant context',
      });
    }

    // If route has :id parameter, verify it matches institutionId
    const routeInstitutionId = request.params.id;
    if (routeInstitutionId && routeInstitutionId !== user.institutionId) {
      throw new BadRequestException({
        code: 'TENANT_MISMATCH',
        message: 'Requested resource belongs to a different institution',
      });
    }

    return true;
  }
}
