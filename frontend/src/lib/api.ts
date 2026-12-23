// Base API client with fetch wrapper and error handling
import type { ApiResult, ApiErrorResponse } from './types';

const publicApi = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';
// A same-origin browser URL can use a separate loopback upstream during server rendering.
export const API_BASE_URL = typeof window === 'undefined' ? process.env.INTERNAL_API_URL || publicApi : publicApi;

class ApiError extends Error {
  public code: string;
  public correlationId?: string;
  public details?: Array<{ field?: string; reason?: string }>;

  constructor(errorResponse: ApiErrorResponse['error']) {
    super(errorResponse.message);
    this.name = 'ApiError';
    this.code = errorResponse.code;
    this.correlationId = errorResponse.correlationId;
    this.details = errorResponse.details;
  }
}

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    credentials: 'include',
  });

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

  return data.data;
}

export { fetchApi, ApiError };
