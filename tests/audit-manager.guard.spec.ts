import { ConfigService } from '@nestjs/config';
import { AuditManagerGuard } from '../src/common/guards/audit-manager.guard';
import { ErrorCode } from '../src/common/constants/error-codes';

function executionContext(user: { email: string; role: 'admin' | 'manager' | 'editor' | 'viewer' | 'user' }) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as never;
}

describe('AuditManagerGuard', () => {
  const config = { get: () => '301061948@qq.com' } as unknown as ConfigService;
  const guard = new AuditManagerGuard(config);

  it('allows only the designated administrator account', () => {
    expect(
      guard.canActivate(executionContext({ email: '301061948@qq.com', role: 'admin' })),
    ).toBe(true);
  });

  it('rejects all other accounts', () => {
    expect(() => guard.canActivate(executionContext({ email: 'admin@example.com', role: 'admin' }))).toThrow(
      expect.objectContaining({ code: ErrorCode.AuthForbidden }),
    );
    expect(() => guard.canActivate(executionContext({ email: 'other@example.com', role: 'editor' }))).toThrow(
      expect.objectContaining({ code: ErrorCode.AuthForbidden }),
    );
  });
});
