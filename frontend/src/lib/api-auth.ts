import { ApiError, API_BASE_URL } from './api';
import { getToken, removeToken } from './auth';
import type { ApiResponse, ApiResult } from './types';

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;
const REQUEST_TIMEOUT_MS = 30000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function handleAuthRedirect() {
  removeToken();
  if (typeof window === 'undefined') return;
  const path = window.location.pathname;
  if (path.startsWith('/admin/login')) return;
  const redirect = path.startsWith('/platform') ? '/admin/login?redirect=' + encodeURIComponent(path) : '/admin/login';
  window.location.href = redirect;
}

export async function fetchAuthApi<T>(
  endpoint: string,
  options?: RequestInit,
): Promise<T> {
  return (await fetchAuthResponse<T>(endpoint, options)).data;
}

export async function fetchAuthResponse<T>(
  endpoint: string,
  options?: RequestInit,
  retryCount = 0,
): Promise<ApiResponse<T>> {
  const token = getToken();
  const url = `${API_BASE_URL}${endpoint}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options?.headers,
      },
      credentials: 'include',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.status === 401) {
      handleAuthRedirect();
      throw new ApiError({
        code: 'UNAUTHORIZED',
        message: 'جلسه شما منقضی شده است. لطفاً دوباره وارد شوید.',
      });
    }

    const safeRead = ['GET', 'HEAD'].includes(options?.method?.toUpperCase() ?? 'GET');
    if (safeRead && isRetryable(response.status) && retryCount < MAX_RETRIES) {
      await sleep(RETRY_DELAY_MS * (retryCount + 1));
      return fetchAuthResponse<T>(endpoint, options, retryCount + 1);
    }

    const text = await response.text();
    let data: ApiResult<T>;
    try {
      data = JSON.parse(text) as ApiResult<T>;
    } catch {
      throw new Error(`HTTP ${response.status}`);
    }

    if (!response.ok) {
      if (data.success === false) {
        throw new ApiError(data.error);
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    if (data.success === false) {
      throw new ApiError(data.error);
    }

    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('درخواست بیش از حد طول کشید. لطفاً دوباره تلاش کنید.');
    }
    throw err;
  }
}
