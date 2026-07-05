import { fetchAuthApi } from './api-auth';
import type { Category, ApiMeta } from './types';

export interface AdminCategoryListResponse {
  items: Category[];
  meta: ApiMeta;
}

export interface CreateCategoryData {
  name: string;
  slug: string;
  description?: string;
  sortOrder?: number;
}

export interface UpdateCategoryData {
  name?: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  status?: 'active' | 'inactive';
}

export async function getAdminCategories(params?: {
  page?: number;
  limit?: number;
}): Promise<AdminCategoryListResponse> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.limit) queryParams.append('limit', params.limit.toString());
  const qs = queryParams.toString();
  return fetchAuthApi<AdminCategoryListResponse>(`/admin/categories${qs ? `?${qs}` : ''}`);
}

export async function getAdminCategory(id: string): Promise<Category> {
  return fetchAuthApi<Category>(`/admin/categories/${id}`);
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

export async function deleteCategory(id: string): Promise<void> {
  return fetchAuthApi<void>(`/admin/categories/${id}`, {
    method: 'DELETE',
  });
}
