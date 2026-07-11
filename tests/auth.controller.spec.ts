import { AuthController } from '../src/modules/auth/auth.controller';

describe('AuthController', () => {
  it('returns the current authenticated user without sensitive fields', () => {
    const controller = new AuthController({} as never);
    expect(
      controller.me({ id: 'user-1', email: 'user@example.com', username: 'Test User', role: 'user' }),
    ).toEqual({ id: 'user-1', email: 'user@example.com', username: 'Test User', role: 'user' });
  });
});
