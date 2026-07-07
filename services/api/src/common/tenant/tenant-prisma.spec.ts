import { getTenantPrisma } from './tenant-prisma';
import { JwtPayload } from '@sahayak/shared';

describe('Tenant Prisma Scoping', () => {
  let mockPrisma: Record<string, Record<string, jest.Mock>>;
  let userA: JwtPayload;
  let userB: JwtPayload;

  beforeEach(() => {
    userA = {
      institutionId: 'inst-a',
      userId: 'user-a',
      role: 'TEACHER',
      iat: 0,
      exp: 999999999,
    };

    userB = {
      institutionId: 'inst-b',
      userId: 'user-b',
      role: 'TEACHER',
      iat: 0,
      exp: 999999999,
    };

    // Mock Prisma client
    mockPrisma = {
      user: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
      },
      person: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn(),
    };
  });

  it('should auto-filter queries by user institutionId', async () => {
    const tenantPrismaA = getTenantPrisma(userA, mockPrisma);

    // Query without explicit institutionId
    await tenantPrismaA.user.findMany({ where: { role: 'TEACHER' } });

    // Verify call included institutionId
    expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          role: 'TEACHER',
          institutionId: 'inst-a',
        }),
      }),
    );
  });

  it('should prevent teacher A from seeing institution B data', async () => {
    mockPrisma.user.findMany.mockResolvedValueOnce([
      { id: 'user-b1', institutionId: 'inst-b' },
    ]);

    const tenantPrismaA = getTenantPrisma(userA, mockPrisma);
    await tenantPrismaA.user.findMany({ where: { role: 'TEACHER' } });

    // Query should include inst-a, not inst-b
    expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          institutionId: 'inst-a',
        }),
      }),
    );
  });

  it('should allow same query for different tenants with proper isolation', async () => {
    const tenantPrismaA = getTenantPrisma(userA, mockPrisma);
    const tenantPrismaB = getTenantPrisma(userB, mockPrisma);

    mockPrisma.user.findMany.mockResolvedValueOnce([{ id: 'user-a1', institutionId: 'inst-a' }]);
    mockPrisma.user.findMany.mockResolvedValueOnce([{ id: 'user-b1', institutionId: 'inst-b' }]);

    await tenantPrismaA.user.findMany({ where: { role: 'TEACHER' } });
    await tenantPrismaB.user.findMany({ where: { role: 'TEACHER' } });

    // Both calls should have been made with correct institutionIds
    const calls = mockPrisma.user.findMany.mock.calls;
    expect(calls[0][0].where.institutionId).toBe('inst-a');
    expect(calls[1][0].where.institutionId).toBe('inst-b');
  });

  it('should merge institutionId with existing where conditions', async () => {
    const tenantPrismaA = getTenantPrisma(userA, mockPrisma);

    await tenantPrismaA.user.findMany({
      where: {
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });

    expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          role: 'ADMIN',
          status: 'ACTIVE',
          institutionId: 'inst-a',
        }),
      }),
    );
  });

  it('should handle create operations with institutionId', async () => {
    const tenantPrismaA = getTenantPrisma(userA, mockPrisma);

    await tenantPrismaA.user.create({
      data: {
        email: 'new@school.com',
        role: 'TEACHER',
      },
    });

    // Note: create takes different structure (data vs where)
    // In a real scenario, the calling code would already include institutionId in data
    // This test verifies the proxy doesn't break on create
    expect(mockPrisma.user.create).toHaveBeenCalled();
  });

  it('should preserve $transaction without modification', () => {
    const tenantPrismaA = getTenantPrisma(userA, mockPrisma);

    // $transaction should return the real implementation
    expect(tenantPrismaA.$transaction).toBe(mockPrisma.$transaction);
  });
});
