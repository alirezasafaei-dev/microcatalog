// API Response Types based on docs/15-api-contract.md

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

// Product Types
export interface Product {
  id: string;
  slug: string;
  title: string;
  summary?: string;
  description?: string;
  status: 'draft' | 'published' | 'archived';
  priceAmount: number;
  priceCurrency: string;
  availabilityStatus: 'in_stock' | 'out_of_stock' | 'preorder';
  thumbnail?: {
    url: string;
    alt: string;
  };
  category?: {
    id: string;
    name: string;
    slug?: string;
  };
  media?: ProductMedia[];
  attributes?: ProductAttribute[];
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
  createdAt: string;
  updatedAt?: string;
  publishedAt?: string;
}

export interface ProductMedia {
  id: string;
  type: 'image';
  url: string;
  alt?: string;
  sortOrder?: number;
  status?: 'pending' | 'ready' | 'failed' | 'deleted';
}

export interface ProductAttribute {
  key: string;
  label: string;
  value: string;
}

// Category Types
export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// Query Parameters
export interface ProductListParams {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  q?: string;
  sort?: 'createdAt:desc' | 'priceAmount:asc' | 'priceAmount:desc';
}

export interface CategoryListParams {
  page?: number;
  pageSize?: number;
  sort?: 'sortOrder:asc' | 'createdAt:desc';
}
