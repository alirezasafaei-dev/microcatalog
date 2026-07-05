import { fetchAuthApi } from './api-auth';
import type { Product, ApiMeta } from './types';

export interface AdminProductListResponse {
  items: Product[];
  meta: ApiMeta;
}

export interface CreateProductData {
  title: string;
  slug: string;
  summary?: string;
  description?: string;
  categoryId?: string;
  priceAmount: number;
  priceCurrency: string;
  availabilityStatus?: string;
}

export interface UpdateProductData {
  title?: string;
  slug?: string;
  summary?: string;
  description?: string;
  categoryId?: string;
  priceAmount?: number;
  priceCurrency?: string;
  availabilityStatus?: string;
}

export async function getAdminProducts(params?: {
  page?: number;
  limit?: number;
  q?: string;
  status?: string;
}): Promise<AdminProductListResponse> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.limit) queryParams.append('limit', params.limit.toString());
  if (params?.q) queryParams.append('q', params.q);
  if (params?.status) queryParams.append('status', params.status);
  const qs = queryParams.toString();
  return fetchAuthApi<AdminProductListResponse>(`/admin/products${qs ? `?${qs}` : ''}`);
}

export async function getAdminProduct(id: string): Promise<Product> {
  return fetchAuthApi<Product>(`/admin/products/${id}`);
}

export async function createProduct(data: CreateProductData): Promise<Product> {
  return fetchAuthApi<Product>('/admin/products', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateProduct(id: string, data: UpdateProductData): Promise<Product> {
  return fetchAuthApi<Product>(`/admin/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function publishProduct(id: string): Promise<Product> {
  return fetchAuthApi<Product>(`/admin/products/${id}/publish`, {
    method: 'POST',
  });
}

export async function archiveProduct(id: string): Promise<Product> {
  return fetchAuthApi<Product>(`/admin/products/${id}/archive`, {
    method: 'POST',
  });
}

export async function deleteProduct(id: string): Promise<void> {
  return fetchAuthApi<void>(`/admin/products/${id}`, {
    method: 'DELETE',
  });
}

export interface BulkActionResult {
  affected: number;
  failed: number;
  action: string;
  errors?: Array<{ id: string; message: string }>;
}

export async function bulkAction(
  ids: string[],
  action: 'publish' | 'archive' | 'delete',
): Promise<BulkActionResult> {
  return fetchAuthApi<BulkActionResult>('/admin/products/bulk', {
    method: 'POST',
    body: JSON.stringify({ ids, action }),
  });
}
