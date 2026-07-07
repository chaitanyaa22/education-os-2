import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtPayload } from '@sahayak/shared';

/**
 * @CurrentUser() decorator extracts JWT payload from request
 * Used on controller method parameters
 */
export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): JwtPayload => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
