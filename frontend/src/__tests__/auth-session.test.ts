import { fetchApi } from '@/lib/api';
import { getToken, logout, setSessionToken } from '@/lib/auth';

jest.mock('@/lib/api', () => ({ fetchApi: jest.fn() }));

it('revokes the server session when signing out and always clears local state', async () => {
  const token = crypto.randomUUID();
  setSessionToken(token, new Date(Date.now() + 1_000_000).toISOString());
  (fetchApi as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  await logout();
  expect(fetchApi).toHaveBeenCalledWith('/auth/session', {
    method: 'DELETE',
    headers: { Authorization: 'Bearer ' + token },
  });
  expect(getToken()).toBeNull();
});
