import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import { ErrorCode } from '../constants/error-codes';
import { AppError } from '../errors/app-error';
import { AuthenticatedUser } from '../../modules/auth/types/authenticated-user';

@Injectable()
export class AuditManagerGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;
    const auditManagerEmail = this.configService.get<string>('auditManagerEmail', 'manager@example.com');

    if (!user || user.role !== UserRole.manager || user.email !== auditManagerEmail) {
      throw new AppError(ErrorCode.AuthForbidden, 'Only the designated audit manager can access audit logs', 403);
    }
    return true;
  }
}
