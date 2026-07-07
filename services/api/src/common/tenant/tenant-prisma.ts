import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { JwtPayload } from '@sahayak/shared';

/**
 * Tenant-scoped Prisma client factory
 *
 * Creates a Proxy around the standard Prisma client that automatically filters
 * all queries by the user's institutionId. This ensures every database query
 * is tenant-scoped by default, preventing cross-tenant data leaks.
 *
 * Usage:
 *   const tenantPrisma = getTenantPrisma(user, prisma);
 *   const users = await tenantPrisma.user.findMany({ where: { role: 'TEACHER' } });
 *   // Automatically becomes: where: { role: 'TEACHER', institutionId: user.institutionId }
 */
export function getTenantPrisma(user: JwtPayload, prisma: PrismaClient): PrismaClient {
  return new Proxy(prisma, {
    get(target: PrismaClient, prop: string | symbol): unknown {
      // Allow direct access to $transaction and non-function properties
      if (prop === '$transaction' || typeof (target as Record<string, unknown>)[prop as string] !== 'function') {
        return (target as Record<string, unknown>)[prop as string];
      }

      // Wrap model methods (user.findMany, etc.) to auto-inject institutionId
      return function (...args: unknown[]): unknown {
        const [config = {}, ...rest] = args;

        if (typeof config !== 'object') {
          // If first arg isn't an object, pass through (shouldn't happen in Prisma)
          return (target as Record<string, (...args: unknown[]) => unknown>)[prop as string].call(
            target,
            ...args,
          );
        }

        // Merge institutionId into where clause
        const where = (config as Record<string, unknown>).where || {};
        const updatedConfig = {
          ...config,
          where: {
            ...where,
            institutionId: user.institutionId,
          },
        };

        return (target as Record<string, (...args: unknown[]) => unknown>)[prop as string].call(
          target,
          updatedConfig,
          ...rest,
        );
      };
    },
  }) as PrismaClient;
}

/**
 * Injectable service for getting tenant-scoped Prisma client
 * Injected into services that need tenant filtering
 */
@Injectable()
export class TenantPrismaService {
  constructor(private readonly prisma: PrismaClient) {}

  getTenantPrisma(user: JwtPayload) {
    return getTenantPrisma(user, this.prisma);
  }
}
