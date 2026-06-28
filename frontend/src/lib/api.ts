// Base API client with fetch wrapper and error handling
import type { ApiResult, ApiErrorResponse } from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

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
    credentials: 'include', // For cookie-based session auth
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

export { fetchApi, ApiError };
