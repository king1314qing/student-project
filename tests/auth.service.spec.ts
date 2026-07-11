import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { ErrorCode } from '../src/common/constants/error-codes';
import { AuthService } from '../src/modules/auth/auth.service';

describe('AuthService', () => {
  const user = {
    id: 'user-1',
    email: 'user@example.com',
    username: 'Test User',
    passwordHash: '',
    role: 'user' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    emailVerifiedAt: null,
  };

  let authService: AuthService;
  let usersService: {
    create: jest.Mock;
    findByEmail: jest.Mock;
  };
  let prisma: {
    refreshToken: { create: jest.Mock; findUnique: jest.Mock; updateMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let jwtService: { signAsync: jest.Mock; verifyAsync: jest.Mock };
  let tokenNumber: number;

  beforeEach(async () => {
    user.passwordHash = await bcrypt.hash('strongPassword123', 4);
    tokenNumber = 0;
    usersService = {
      create: jest.fn().mockResolvedValue(user),
      findByEmail: jest.fn().mockResolvedValue(user),
    };
    prisma = {
      refreshToken: {
        create: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(async (callback: (client: typeof prisma) => unknown) => callback(prisma)),
    };
    jwtService = {
      signAsync: jest.fn().mockImplementation(async () => `token-${++tokenNumber}`),
      verifyAsync: jest.fn(),
    };
    const configService = {
      get: jest.fn((key: string, fallback?: string) =>
        ({ JWT_ACCESS_EXPIRES_IN: '15m', JWT_REFRESH_EXPIRES_IN: '7d' })[key] ?? fallback,
      ),
      getOrThrow: jest.fn((key: string) =>
        key === 'JWT_ACCESS_SECRET' ? 'a'.repeat(40) : 'b'.repeat(40),
      ),
    };
    authService = new AuthService(usersService as never, prisma as never, jwtService as never, configService as never);
  });

  it('registers a user and returns tokens without password hash', async () => {
    const result = await authService.register({
      email: ' User@Example.com ',
      password: 'strongPassword123',
      username: 'Test User',
    });

    expect(usersService.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'user@example.com', username: 'Test User' }),
    );
    expect(result).toEqual({
      user: { id: 'user-1', email: 'user@example.com', username: 'Test User', role: 'user' },
      accessToken: 'token-1',
      refreshToken: 'token-2',
    });
    expect(result).not.toHaveProperty('user.passwordHash');
  });

  it('rejects duplicate email', async () => {
    usersService.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '6.7.0',
      }),
    );

    await expect(
      authService.register({ email: 'user@example.com', password: 'strongPassword123' }),
    ).rejects.toMatchObject({ code: ErrorCode.UserEmailAlreadyExists });
  });

  it('logs in with valid credentials', async () => {
    const result = await authService.login({ email: 'USER@example.com', password: 'strongPassword123' });
    expect(result.accessToken).toBe('token-1');
    expect(usersService.findByEmail).toHaveBeenCalledWith('user@example.com');
  });

  it('rejects an invalid password without revealing account existence', async () => {
    await expect(
      authService.login({ email: 'user@example.com', password: 'wrongPassword' }),
    ).rejects.toMatchObject({ code: ErrorCode.AuthInvalidCredentials });
  });

  it('rotates a valid refresh token and revokes the old token', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: user.id, email: user.email, role: user.role, type: 'refresh' });
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-1',
      userId: user.id,
      tokenHash: 'old-hash',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await authService.refresh('old-refresh-token-value');

    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'refresh-1', revokedAt: null } }),
    );
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
    expect(result.refreshToken).toBe('token-2');
  });

  it('revokes a refresh token on logout', async () => {
    await authService.logout('refresh-token-value');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { revokedAt: expect.any(Date) } }),
    );
  });
});
