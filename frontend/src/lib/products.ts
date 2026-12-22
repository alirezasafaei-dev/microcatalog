// Product API functions
import { fetchApi } from './api';
import type { Product, ProductListParams, ApiMeta } from './types';

export interface ProductListResponse {
  products: Product[];
  meta: ApiMeta;
}

export async function getProducts(params?: ProductListParams): Promise<ProductListResponse> {
  const queryParams = new URLSearchParams();

  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.pageSize) queryParams.append('limit', params.pageSize.toString());
  if (params?.categoryId) queryParams.append('categoryId', params.categoryId);
  if (params?.merchantId) queryParams.append('merchantId', params.merchantId);
  if (params?.q) queryParams.append('q', params.q);
  if (params?.sort) {
    const [sortField, sortOrder] = params.sort.split(':');
    queryParams.append('sort', sortField);
    queryParams.append('order', sortOrder);
  }

  const queryString = queryParams.toString();
  const endpoint = `/public/products${queryString ? `?${queryString}` : ''}`;

  const result = await fetchApi<{ items: Product[]; meta: ApiMeta }>(endpoint, {
    cache: 'no-store',
  });

  return {
    products: result.items,
    meta: result.meta,
  };
}

export async function getProductBySlug(slug: string): Promise<Product> {
  return fetchApi<Product>(`/public/products/${encodeURIComponent(slug)}`, { cache: 'no-store' });
}

export async function getProductByStoreAndSlug(
  merchantSlug: string,
  slug: string,
): Promise<Product> {
  return fetchApi<Product>(
    `/public/stores/${encodeURIComponent(merchantSlug)}/products/${encodeURIComponent(slug)}`,
    { cache: 'no-store' },
  );
}
