import { fetchApi } from './api';
import type { Category, CategoryListParams, ApiMeta } from './types';

export interface CategoryListResponse {
  categories: Category[];
  meta?: ApiMeta;
}

export async function getCategories(params?: CategoryListParams): Promise<CategoryListResponse> {
  const queryParams = new URLSearchParams();

  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.pageSize) queryParams.append('limit', params.pageSize.toString());
  if (params?.sort) queryParams.append('sort', params.sort);

  const queryString = queryParams.toString();
  const endpoint = `/public/categories${queryString ? `?${queryString}` : ''}`;

  const categories = await fetchApi<Category[]>(endpoint);

  return { categories };
}
