import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Tenant middleware attaches institutionId from JWT to request
 * Applied globally; ensures request context includes tenant info
 *
 * Note: AuthGuard runs first (extracts JWT + attaches user to request)
 * This middleware ensures institutionId is available for all handlers
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    // JWT is already on request.user from AuthGuard
    const request = req as Request & { user?: { institutionId: string }; institutionId?: string };
    if (request.user && request.user.institutionId) {
      request.institutionId = request.user.institutionId;
    }

    next();
  }
}
