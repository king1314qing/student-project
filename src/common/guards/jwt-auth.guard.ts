import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ErrorCode } from '../constants/error-codes';
import { AppError } from '../errors/app-error';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = unknown>(err: unknown, user: TUser, info: { name?: string } | undefined): TUser {
    if (info?.name === 'TokenExpiredError') {
      throw new AppError(ErrorCode.AuthTokenExpired, 'Access token expired', 401);
    }
    if (err || !user) {
      throw new AppError(ErrorCode.AuthTokenInvalid, 'Invalid access token', 401);
    }
    return user;
  }
}
