import { fetchApi } from './api';

const TOKEN_KEY = 'microcatalog_token';
const TOKEN_EXPIRY_KEY = 'microcatalog_token_expiry';
const COOKIE_NAME = 'mc_session';

interface SessionResponse {
  token?: string;
  expiresAt: string;
  user: {
    id: string;
    phone: string;
    displayName?: string;
    platformRole: string;
  };
  merchant: {
    id: string;
    phone: string;
    displayName: string;
    slug: string;
    bio?: string;
    status: string;
    createdAt: string;
    onboardingCompleted: boolean;
  };
  membership: {
    role: string;
  };
}

function setSessionMarker(expiresAt: string): void {
  if (typeof document === 'undefined') return;
  const expires = new Date(expiresAt).toUTCString();
  // Middleware only needs a presence hint. Do not send a bearer credential with every page and image.
  document.cookie = `${COOKIE_NAME}=present; path=/; expires=${expires}; SameSite=Lax; Secure`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure`;
}

export async function requestOtp(
  phone: string,
  options?: { register: boolean; acceptedTerms: boolean },
): Promise<{ success: boolean; message: string }> {
  return fetchApi<{ success: boolean; message: string }>('/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ phone, ...options }),
  });
}

export async function verifyOtp(phone: string, otp: string): Promise<SessionResponse> {
  const result = await fetchApi<SessionResponse>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ phone, otp }),
  });
  if (result.token) {
    setSessionToken(result.token, result.expiresAt);
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
    setSessionMarker(result.expiresAt);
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
    deleteCookie(COOKIE_NAME);
    return null;
  }

  return token;
}

function hasSessionMarker(): boolean {
  return (
    typeof document !== 'undefined' &&
    document.cookie.split(';').some((item) => item.trim() === COOKIE_NAME + '=present')
  );
}

export async function logout(): Promise<void> {
  const token = getToken();
  if (token || hasSessionMarker()) {
    try {
      await fetchApi<{ success: boolean; message: string }>('/auth/session', {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch (error) {
      // Only a successful server response clears an HttpOnly credential. Allow a retry if offline.
      const code = error instanceof Error && 'code' in error ? error.code : undefined;
      if (!token && code !== 'AUTH_TOKEN_INVALID' && code !== 'AUTH_SESSION_REVOKED') {
        throw new Error('خروج کامل نشد. اتصال را بررسی کنید و دوباره خروج را بزنید.');
      }
    }
  }
  removeToken();
}

export function isAuthenticated(): boolean {
  return getToken() !== null || hasSessionMarker();
}

export function removeToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_EXPIRY_KEY);
  deleteCookie(COOKIE_NAME);
}

export function setSessionToken(token: string, expiresAt: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(TOKEN_EXPIRY_KEY, expiresAt);
  setSessionMarker(expiresAt);
}

export interface SessionInfo {
  user: {
    id: string;
    phone: string;
    displayName?: string;
    platformRole: string;
  };
  merchant: {
    id: string;
    displayName: string;
    slug: string;
    status: string;
  };
  membership: {
    role: string;
  };
}

export async function getSession(): Promise<SessionInfo> {
  const token = getToken();
  if (!token && !hasSessionMarker()) {
    throw new Error('Not authenticated');
  }
  return fetchApi<SessionInfo>('/auth/session', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export function isPlatformAdmin(platformRole: string): boolean {
  return platformRole === 'super_admin' || platformRole === 'support';
}
