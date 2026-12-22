import { fetchApi } from '@/lib/api';
import { getSession, getToken, logout, setSessionToken, verifyOtp } from '@/lib/auth';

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

it('does not store a bearer when the server manages a secure browser session', async () => {
  const expiry = new Date(Date.now() + 1_000_000).toISOString();
  const api = fetchApi as jest.Mock;
  api.mockResolvedValueOnce({ expiresAt: expiry });
  await verifyOtp('synthetic', 'synthetic');
  expect(getToken()).toBeNull();
  expect(localStorage.getItem('microcatalog_token')).toBeNull();
  // JSDOM may run at http://localhost and reject a Secure marker.
  document.cookie = 'mc_session=present; path=/';
  api.mockResolvedValueOnce({ merchant: { slug: 'example' } });
  await getSession();
  expect(api).toHaveBeenLastCalledWith('/auth/session', { headers: {} });
  api.mockRejectedValueOnce(new Error('offline'));
  await expect(logout()).rejects.toThrow('خروج کامل نشد');
  api.mockResolvedValueOnce({ success: true });
  await logout();
  expect(api).toHaveBeenLastCalledWith('/auth/session', { method: 'DELETE', headers: {} });
  document.cookie = 'mc_session=; path=/; max-age=0';
});
