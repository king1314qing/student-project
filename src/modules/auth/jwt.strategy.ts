import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ErrorCode } from '../../common/constants/error-codes';
import { AppError } from '../../common/errors/app-error';
import { UsersService } from '../users/users.service';
import { AccessTokenPayload, AuthenticatedUser } from './types/authenticated-user';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    if (payload.type !== 'access' || !payload.sub) {
      throw new AppError(ErrorCode.AuthTokenInvalid, 'Invalid access token', 401);
    }
    const user = await this.usersService.findPublicById(payload.sub);
    if (!user) {
      throw new AppError(ErrorCode.AuthTokenInvalid, 'Invalid access token', 401);
    }
    return { id: user.id, email: user.email, username: user.username, role: user.role };
  }
}
