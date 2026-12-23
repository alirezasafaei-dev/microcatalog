// API Response Types based on backend DTOs

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: ApiMeta;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{
      field?: string;
      reason?: string;
    }>;
    correlationId?: string;
  };
}

export type ApiResult<T> = ApiResponse<T> | ApiErrorResponse;

export interface ApiMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

// Product Types - aligned with backend ProductResponseDto / ProductListResponseDto
export interface Product {
  id: string;
  slug: string;
  merchantSlug?: string;
  title: string;
  summary?: string;
  description?: string;
  status: 'draft' | 'published' | 'archived';
  priceAmount: number;
  priceCurrency: string;
  availabilityStatus?: 'in_stock' | 'out_of_stock' | 'preorder';
  categoryId?: string;
  category?: {
    id: string;
    name: string;
    slug?: string;
  };
  media?: Array<{
    id: string;
    type: string;
    url: string;
    alt?: string;
    sortOrder?: number;
  }>;
  mediaCount?: number;
  viewCount?: number;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  archivedAt?: string;
}

// Category Types - aligned with backend CategoryResponseDto
export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder?: number;
  isActive?: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

// Query Parameters
export interface ProductListParams {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  merchantId?: string;
  q?: string;
  sort?: 'createdAt:desc' | 'priceAmount:asc' | 'priceAmount:desc';
}

export interface CategoryListParams {
  page?: number;
  pageSize?: number;
  sort?: 'sortOrder:asc' | 'createdAt:desc';
}
