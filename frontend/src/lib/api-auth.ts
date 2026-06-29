import { ApiError, API_BASE_URL } from './api';
import { getToken } from './auth';
import type { ApiResult } from './types';

export async function fetchAuthApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
    credentials: 'include',
  });

  const text = await response.text();
  let data: ApiResult<T>;
  try {
    data = JSON.parse(text) as ApiResult<T>;
  } catch {
    throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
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

  return data.data;
}
