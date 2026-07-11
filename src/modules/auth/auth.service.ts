import { Injectable, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { ErrorCode } from '../../common/constants/error-codes';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError } from '../../common/errors/app-error';
import { hashToken } from '../../common/utils/token-hash.util';
import { PublicUser, toPublicUser } from '../users/dto/public-user.dto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AccessTokenPayload, RefreshTokenPayload } from './types/authenticated-user';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: PublicUser;
}

interface RequestMetadata {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto, metadata: RequestMetadata = {}): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(dto.password, 12);

    let user: User;
    try {
      user = await this.usersService.create({
        email,
        username: dto.username?.trim() || undefined,
        passwordHash,
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError(
          ErrorCode.UserEmailAlreadyExists,
          'An account with this email already exists',
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }

    const tokens = await this.issueTokens(user, metadata);
    return { user: toPublicUser(user), ...tokens };
  }

  async login(dto: LoginDto, metadata: RequestMetadata = {}): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.usersService.findByEmail(email);
    const passwordMatches = user ? await bcrypt.compare(dto.password, user.passwordHash) : false;

    if (!user || !passwordMatches) {
      throw new AppError(
        ErrorCode.AuthInvalidCredentials,
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const tokens = await this.issueTokens(user, metadata);
    return { user: toPublicUser(user), ...tokens };
  }

  async refresh(refreshToken: string, metadata: RequestMetadata = {}): Promise<AuthResponse> {
    const payload = await this.verifyRefreshToken(refreshToken);
    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
    });

    if (!storedToken || storedToken.revokedAt || storedToken.expiresAt <= new Date()) {
      throw new AppError(
        ErrorCode.AuthRefreshTokenRevoked,
        'Refresh token is revoked or expired',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (storedToken.userId !== payload.sub) {
      throw new AppError(ErrorCode.AuthTokenInvalid, 'Invalid refresh token', HttpStatus.UNAUTHORIZED);
    }

    const user = await this.usersService.findByEmail(payload.email);
    if (!user || user.id !== payload.sub) {
      throw new AppError(ErrorCode.AuthTokenInvalid, 'Invalid refresh token', HttpStatus.UNAUTHORIZED);
    }

    const newTokens = await this.signTokens(user);
    const newRefreshRecord = this.refreshTokenRecord(user, newTokens.refreshToken, metadata);

    await this.prisma.$transaction(async (transaction) => {
      const revoked = await transaction.refreshToken.updateMany({
        where: { id: storedToken.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count !== 1) {
        throw new AppError(
          ErrorCode.AuthRefreshTokenRevoked,
          'Refresh token is revoked or expired',
          HttpStatus.UNAUTHORIZED,
        );
      }
      await transaction.refreshToken.create({ data: newRefreshRecord });
    });

    return { user: toPublicUser(user), ...newTokens };
  }

  async logout(refreshToken?: string, userId?: string): Promise<void> {
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return;
    }

    if (userId) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return;
    }

    throw new AppError(ErrorCode.AuthTokenInvalid, 'Authentication is required', HttpStatus.UNAUTHORIZED);
  }

  private async issueTokens(user: User, metadata: RequestMetadata): Promise<AuthTokens> {
    const tokens = await this.signTokens(user);
    await this.prisma.refreshToken.create({
      data: this.refreshTokenRecord(user, tokens.refreshToken, metadata),
    });
    return tokens;
  }

  private async signTokens(user: User): Promise<AuthTokens> {
    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      type: 'access',
    };
    const refreshPayload: RefreshTokenPayload = { ...accessPayload, type: 'refresh' };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m') as any,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d') as any,
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private refreshTokenRecord(
    user: User,
    refreshToken: string,
    metadata: RequestMetadata,
  ): Prisma.RefreshTokenCreateInput {
    return {
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + parseDuration(this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d'))),
      user: { connect: { id: user.id } },
      userAgent: metadata.userAgent?.slice(0, 512),
      ipAddress: metadata.ipAddress?.slice(0, 64),
    };
  }

  private async verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(token, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
      if (payload.type !== 'refresh' || !payload.sub || !payload.email) {
        throw new Error('Invalid token payload');
      }
      return payload;
    } catch (error: unknown) {
      if (error instanceof AppError) throw error;
      const isExpired = error instanceof Error && error.name === 'TokenExpiredError';
      throw new AppError(
        isExpired ? ErrorCode.AuthTokenExpired : ErrorCode.AuthTokenInvalid,
        isExpired ? 'Refresh token expired' : 'Invalid refresh token',
        HttpStatus.UNAUTHORIZED,
      );
    }
  }
}

export function parseDuration(value: string): number {
  const match = /^(\d+)\s*(s|m|h|d)$/i.exec(value.trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[match[2].toLowerCase()];
}
