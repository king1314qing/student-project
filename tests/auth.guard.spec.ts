import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { ErrorCode } from '../src/common/constants/error-codes';

describe('JwtAuthGuard', () => {
  it('rejects a request without a valid user', () => {
    expect(() => new JwtAuthGuard().handleRequest(null, undefined, undefined)).toThrow(
      expect.objectContaining({ code: ErrorCode.AuthTokenInvalid }),
    );
  });

  it('accepts a request with a valid user', () => {
    const user = { id: 'user-1', email: 'user@example.com', username: null, role: 'user' as const };
    expect(new JwtAuthGuard().handleRequest(null, user, undefined)).toEqual(user);
  });

  it('returns a dedicated error for an expired token', () => {
    expect(() => new JwtAuthGuard().handleRequest(null, undefined, { name: 'TokenExpiredError' })).toThrow(
      expect.objectContaining({ code: ErrorCode.AuthTokenExpired }),
    );
  });
});
