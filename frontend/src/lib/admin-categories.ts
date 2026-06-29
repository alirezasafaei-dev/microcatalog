import { fetchAuthApi } from './api-auth';
import type { Category, ApiMeta } from './types';

export interface AdminCategoryListResponse {
  data: Category[];
  meta?: ApiMeta;
}

export interface CreateCategoryData {
  name: string;
  slug: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateCategoryData {
  name?: string;
  slug?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export async function getAdminCategories(params?: {
  page?: number;
  pageSize?: number;
  sort?: string;
}): Promise<Category[]> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.pageSize) queryParams.append('pageSize', params.pageSize.toString());
  if (params?.sort) queryParams.append('sort', params.sort);
  const qs = queryParams.toString();
  return fetchAuthApi<Category[]>(`/admin/categories${qs ? `?${qs}` : ''}`);
}

export async function createCategory(data: CreateCategoryData): Promise<Category> {
  return fetchAuthApi<Category>('/admin/categories', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCategory(id: string, data: UpdateCategoryData): Promise<Category> {
  return fetchAuthApi<Category>(`/admin/categories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}
