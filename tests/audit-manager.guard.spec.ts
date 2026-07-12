import { ConfigService } from '@nestjs/config';
import { AuditManagerGuard } from '../src/common/guards/audit-manager.guard';
import { ErrorCode } from '../src/common/constants/error-codes';

function executionContext(user: { email: string; role: 'admin' | 'manager' | 'user' }) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as never;
}

describe('AuditManagerGuard', () => {
  const config = { get: () => 'manager@example.com' } as unknown as ConfigService;
  const guard = new AuditManagerGuard(config);

  it('allows only the designated manager account', () => {
    expect(
      guard.canActivate(executionContext({ email: 'manager@example.com', role: 'manager' })),
    ).toBe(true);
  });

  it('rejects administrators and other manager accounts', () => {
    expect(() => guard.canActivate(executionContext({ email: 'admin@example.com', role: 'admin' }))).toThrow(
      expect.objectContaining({ code: ErrorCode.AuthForbidden }),
    );
    expect(() => guard.canActivate(executionContext({ email: 'other@example.com', role: 'manager' }))).toThrow(
      expect.objectContaining({ code: ErrorCode.AuthForbidden }),
    );
  });
});
