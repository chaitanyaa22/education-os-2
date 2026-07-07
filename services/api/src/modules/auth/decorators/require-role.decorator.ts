import { SetMetadata } from '@nestjs/common';

/**
 * @RequireRole('ADMIN', 'PRINCIPAL') decorator
 * Sets metadata that RoleGuard checks
 */
export const REQUIRE_ROLE_KEY = 'require_role';

export const RequireRole = (roles: string[]) => {
  return SetMetadata(REQUIRE_ROLE_KEY, roles);
};
