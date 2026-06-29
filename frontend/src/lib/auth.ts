import { fetchApi } from './api';

const TOKEN_KEY = 'microcatalog_token';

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
  }
  return result;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export async function logout(): Promise<void> {
  const token = getToken();
  if (token) {
    try {
      await fetchApi<{ success: boolean; message: string }>('/auth/session', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore logout errors
    }
  }
  localStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  if (typeof window === 'undefined') return false;
  return !!localStorage.getItem(TOKEN_KEY);
}
