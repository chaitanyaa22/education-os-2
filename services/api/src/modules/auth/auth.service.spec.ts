import { Test, TestingModule } from '@nestjs/testing';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { PrismaService } from '../../common/prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;

  const mockPrisma = {
    user: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: 'test-secret-key-for-unit-tests-only',
          signOptions: { algorithm: 'HS256' },
        }),
      ],
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('JWT operations', () => {
    it('should sign JWT with correct payload', () => {
      const payload = {
        institutionId: 'inst-1',
        userId: 'user-1',
        role: 'TEACHER' as const,
      };

      const token = service.signJwt(payload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3); // JWT has 3 parts
    });

    it('should verify valid JWT token', () => {
      const payload = {
        institutionId: 'inst-1',
        userId: 'user-1',
        role: 'ADMIN' as const,
      };

      const token = service.signJwt(payload);
      const decoded = service.verifyJwt(token);

      expect(decoded).toMatchObject({
        institutionId: 'inst-1',
        userId: 'user-1',
        role: 'ADMIN',
      });
      expect(decoded.iat).toBeDefined();
      expect(decoded.exp).toBeDefined();
    });

    it('should throw on invalid JWT token', () => {
      const invalidToken = 'invalid.token.here';

      expect(() => service.verifyJwt(invalidToken)).toThrow();
    });

    it('should refresh JWT token', () => {
      const payload = {
        institutionId: 'inst-1',
        userId: 'user-1',
        role: 'TEACHER' as const,
      };

      const oldToken = service.signJwt(payload);
      const newToken = service.refreshJwt(oldToken);

      expect(newToken).toBeDefined();
      expect(newToken).not.toEqual(oldToken);

      const decoded = service.verifyJwt(newToken);
      expect(decoded).toMatchObject({
        institutionId: 'inst-1',
        userId: 'user-1',
        role: 'TEACHER',
      });
    });
  });

  describe('Password operations', () => {
    it('should hash password with bcrypt', async () => {
      const password = 'TestPassword123!';
      const hash = await service.hashPassword(password);

      expect(hash).toBeDefined();
      expect(hash).not.toEqual(password);
      expect(hash.length).toBeGreaterThan(20); // bcrypt hash is long
    });

    it('should verify correct password', async () => {
      const password = 'TestPassword123!';
      const hash = await service.hashPassword(password);

      const isMatch = await service.verifyPassword(password, hash);
      expect(isMatch).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'TestPassword123!';
      const wrongPassword = 'WrongPassword456!';
      const hash = await service.hashPassword(password);

      const isMatch = await service.verifyPassword(wrongPassword, hash);
      expect(isMatch).toBe(false);
    });
  });

  describe('Token generation', () => {
    it('should generate invite token with 30-day expiry', () => {
      const { token, expiresAt } = service.generateInviteToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(20); // 32 bytes hex = 64 chars

      // Check expiry is ~30 days from now
      const now = new Date();
      const daysDiff = (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
      expect(daysDiff).toBeGreaterThan(29);
      expect(daysDiff).toBeLessThan(31);
    });

    it('should generate reset token with 24-hour expiry', () => {
      const { token, expiresAt } = service.generateResetToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(20);

      // Check expiry is ~24 hours from now
      const now = new Date();
      const hoursDiff = (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60);
      expect(hoursDiff).toBeGreaterThan(23);
      expect(hoursDiff).toBeLessThan(25);
    });
  });

  describe('Token validation', () => {
    it('should validate invite token when valid', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        status: 'INVITED',
      };

      mockPrisma.user.findFirst.mockResolvedValueOnce(mockUser);

      const result = await service.validateInviteToken('valid-token');
      expect(result).toEqual(mockUser);
      expect(mockPrisma.user.findFirst).toHaveBeenCalledWith({
        where: {
          inviteToken: 'valid-token',
          inviteTokenExpiry: { gt: expect.any(Date) },
          status: 'INVITED',
        },
      });
    });

    it('should return null for expired invite token', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce(null);

      const result = await service.validateInviteToken('expired-token');
      expect(result).toBeNull();
    });

    it('should clear invite token after accept', async () => {
      const mockUpdatedUser = { id: 'user-1' };
      mockPrisma.user.update.mockResolvedValueOnce(mockUpdatedUser);

      await service.clearInviteToken('user-1');

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: {
          inviteToken: null,
          inviteTokenExpiry: null,
        },
      });
    });
  });

  describe('Login tracking', () => {
    it('should record login timestamp', async () => {
      mockPrisma.user.update.mockResolvedValueOnce({ id: 'user-1' });

      await service.recordLogin('user-1');

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { lastLoginAt: expect.any(Date) },
      });
    });
  });
});
