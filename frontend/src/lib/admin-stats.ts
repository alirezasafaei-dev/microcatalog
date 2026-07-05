import { fetchAuthApi } from './api-auth';

export interface DashboardStats {
  totalProducts: number;
  publishedProducts: number;
  draftProducts: number;
  archivedProducts: number;
  totalCategories: number;
  totalViews: number;
}

export async function getMerchantStats(): Promise<DashboardStats> {
  return fetchAuthApi<DashboardStats>('/admin/merchant/stats');
}
