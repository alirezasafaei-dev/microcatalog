import { fetchApi } from './api';

const TOKEN_KEY = 'microcatalog_token';
const TOKEN_EXPIRY_KEY = 'microcatalog_token_expiry';

interface SessionResponse {
  token: string;
  expiresAt: string;
  merchant: {
    id: string;
    phone: string;
    displayName: string;
    slug: string;
    bio?: string;
    status: string;
    createdAt: string;
  };
}

export async function requestOtp(phone: string): Promise<{ success: boolean; message: string }> {
  return fetchApi<{ success: boolean; message: string }>('/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

export async function verifyOtp(phone: string, otp: string): Promise<SessionResponse> {
  const result = await fetchApi<SessionResponse>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ phone, otp }),
  });
  if (result.token) {
    localStorage.setItem(TOKEN_KEY, result.token);
    localStorage.setItem(TOKEN_EXPIRY_KEY, result.expiresAt);
  }
  return result;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;

  const token = localStorage.getItem(TOKEN_KEY);
  const expiry = localStorage.getItem(TOKEN_EXPIRY_KEY);

  if (!token) return null;

  if (expiry && new Date(expiry) < new Date()) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
    return null;
  }

  return token;
}

export async function logout(): Promise<void> {
  const token = getToken();
  if (token) {
    try {
      await fetchApi<{ success: boolean; message: string }>('/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore logout errors
    }
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_EXPIRY_KEY);
}

export function isAuthenticated(): boolean {
  return getToken() !== null;
}
