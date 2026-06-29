import { ApiError } from './api';
import { getToken } from './auth';
import type { ApiResult, ApiErrorResponse } from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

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

  const data = (await response.json()) as ApiResult<T>;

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
