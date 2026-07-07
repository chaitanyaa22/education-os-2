import { SetMetadata, UseGuards } from '@nestjs/common';
import { RoleGuard } from '../guards/role.guard';

/**
 * @RequireRole('ADMIN', 'PRINCIPAL') decorator
 * Declares required roles for endpoint; RoleGuard enforces
 */
export const REQUIRE_ROLE_KEY = 'require_role';

export const RequireRole = (roles: string[]) => {
  return (
    target: Record<string, unknown>,
    propertyKey?: string,
    descriptor?: PropertyDescriptor,
  ) => {
    SetMetadata(REQUIRE_ROLE_KEY, roles)(target, propertyKey, descriptor);
    UseGuards(RoleGuard)(target, propertyKey, descriptor);
  };
};
