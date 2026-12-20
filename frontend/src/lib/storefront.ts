import { fetchApi } from './api';
import type { Product, ApiMeta } from './types';

export interface MerchantPublicProfile {
  id: string;
  displayName: string;
  slug: string;
  bio?: string;
  settings?: {
    contactPhone?: string;
    contactWhatsapp?: string;
    address?: string;
    locationLat?: number;
    locationLng?: number;
  };
  createdAt: string;
}

export interface StorefrontData {
  merchant: MerchantPublicProfile;
  products: Product[];
  meta: ApiMeta;
}

export async function getMerchantPublicProfile(slug: string): Promise<MerchantPublicProfile> {
  return fetchApi<MerchantPublicProfile>(`/public/merchants/${encodeURIComponent(slug)}`, { cache: 'no-store' });
}

export async function getMerchantProducts(
  merchantId: string,
  params?: { page?: number; limit?: number },
): Promise<{ items: Product[]; meta: ApiMeta }> {
  const queryParams = new URLSearchParams();
  queryParams.append('merchantId', merchantId);
  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.limit) queryParams.append('limit', params.limit.toString());

  return fetchApi<{ items: Product[]; meta: ApiMeta }>(
    `/public/products?${queryParams.toString()}`,
  );
}
