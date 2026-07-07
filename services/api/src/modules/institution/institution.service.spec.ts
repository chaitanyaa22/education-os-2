import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionService } from './institution.service';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../../common/prisma/prisma.service';

describe('InstitutionService', () => {
  let service: InstitutionService;

  const mockPrisma = {
    institution: {
      findUnique: jest.fn(),
    },
    moduleActivation: {
      upsert: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    person: {
      create: jest.fn(),
    },
    studentProfile: {
      create: jest.fn(),
    },
    guardianship: {
      create: jest.fn(),
    },
    $transaction: jest.fn(async (cb) => cb(mockPrisma)),
  };

  const mockAuthService = {
    hashPassword: jest.fn(),
    generateInviteToken: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstitutionService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compile();

    service = module.get<InstitutionService>(InstitutionService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('CSV Import', () => {
    const mockUser = {
      institutionId: 'inst-1',
      userId: 'user-1',
      role: 'ADMIN' as const,
      iat: 0,
      exp: 999999999,
    };

    it('should parse valid CSV and create students + parents', async () => {
      const csvContent = `admissionNo,firstName,lastName,motherEmail
        ADM001,John,Doe,john.doe.mother@example.com
        ADM002,Jane,Smith,jane.smith.mother@example.com
      `;

      mockPrisma.person.create.mockResolvedValueOnce({ id: 'person-1' });
      mockPrisma.person.create.mockResolvedValueOnce({ id: 'person-2' });
      mockPrisma.studentProfile.create.mockResolvedValue({ id: 'profile-1' });
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.user.create.mockResolvedValue({ id: 'parent-1' });
      mockPrisma.guardianship.create.mockResolvedValue({ id: 'gship-1' });
      mockAuthService.hashPassword.mockResolvedValue('hashed');
      mockAuthService.generateInviteToken.mockReturnValue({
        token: 'invite-token',
        expiresAt: new Date(),
      });

      const result = await service.importStudentsFromCsv(mockUser, csvContent);

      expect(result.personsCreated).toBe(2);
      expect(result.studentProfilesCreated).toBe(2);
      expect(result.parentUsersCreated).toBeGreaterThan(0);
    });

    it('should reject CSV with missing headers', async () => {
      const csvContent = `firstName,lastName
        John,Doe
      `;

      await expect(service.importStudentsFromCsv(mockUser, csvContent)).rejects.toThrow(
        'Missing required columns',
      );
    });

    it('should reject empty CSV', async () => {
      const csvContent = `admissionNo,firstName,lastName,motherEmail`;

      await expect(service.importStudentsFromCsv(mockUser, csvContent)).rejects.toThrow(
        'No valid data rows in CSV',
      );
    });

    it('should handle CSV with no data rows gracefully', async () => {
      const csvContent = `admissionNo,firstName,lastName,motherEmail

      `;

      await expect(service.importStudentsFromCsv(mockUser, csvContent)).rejects.toThrow();
    });
  });

  describe('Module Toggle', () => {
    const mockUser = {
      institutionId: 'inst-1',
      userId: 'user-1',
      role: 'ADMIN' as const,
      iat: 0,
      exp: 999999999,
    };

    it('should toggle module activation', async () => {
      mockPrisma.moduleActivation.upsert.mockResolvedValueOnce({
        moduleId: 'teacher-copilot',
        enabled: true,
      });

      // Note: in real test, getTenantPrisma would wrap this
      const result = await service.toggleModule(mockUser, 'teacher-copilot', true);

      expect(result).toEqual({ moduleId: 'teacher-copilot', enabled: true });
    });
  });

  describe('User Disable', () => {
    const mockUser = {
      institutionId: 'inst-1',
      userId: 'user-1',
      role: 'ADMIN' as const,
      iat: 0,
      exp: 999999999,
    };

    it('should disable user by setting status=DISABLED', async () => {
      mockPrisma.user.update.mockResolvedValueOnce({ id: 'user-2', status: 'DISABLED' });

      // Note: in real test, getTenantPrisma would wrap this
      const result = await service.disableUser(mockUser, 'user-2');

      expect(result.status).toBe('DISABLED');
    });
  });
});
