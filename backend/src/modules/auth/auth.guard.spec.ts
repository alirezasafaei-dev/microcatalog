import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';

const createContext = (authorization?: string): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ headers: { authorization } }),
    }),
  }) as ExecutionContext;

describe('AuthGuard', () => {
  it('rejects requests without bearer tokens', async () => {
    const guard = new AuthGuard({} as AuthService);

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('loads current merchant from bearer token', async () => {
    const getCurrentSession = jest
      .fn()
      .mockResolvedValue({ sessionId: 'session-1', merchant: { id: 'm1' } });
    const authService = { getCurrentSession } as unknown as AuthService;
    const request = { headers: { authorization: 'Bearer token-1' } };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as ExecutionContext;
    const guard = new AuthGuard(authService);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(getCurrentSession).toHaveBeenCalledWith('token-1');
    expect(request).toHaveProperty('bearerToken', 'token-1');
    expect(request).toHaveProperty('currentMerchant.sessionId', 'session-1');
  });
});
