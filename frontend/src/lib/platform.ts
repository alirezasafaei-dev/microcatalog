import { fetchAuthApi } from './api-auth';

export interface PlatformOverview {
  merchants: {
    total: number;
    active: number;
    suspended: number;
  };
  revenue: {
    mrrToman: number;
    paidLast30dToman: number;
    paidInvoicesLast30d: number;
    subscriptionsByPlan: Array<{
      planCode: string;
      planName: string;
      count: number;
      priceMonthlyToman: number;
    }>;
  };
  recentAudit: Array<{
    id: string;
    eventType: string;
    actorType: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    payload: unknown;
  }>;
}

export interface MerchantListItem {
  id: string;
  displayName: string;
  slug: string;
  phone: string;
  status: string;
  isActive: boolean;
  createdAt: string;
  onboardingCompleted: boolean;
  planCode: string;
  planName: string;
  subscriptionStatus: string | null;
  periodEnd: string | null;
  ownerPhone: string | null;
  productCount: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface MerchantDetail {
  merchant: {
    id: string;
    displayName: string;
    slug: string;
    phone: string;
    bio?: string;
    status: string;
    isActive: boolean;
    createdAt: string;
    onboardingCompleted: boolean;
  };
  subscription: {
    status: string;
    planCode: string;
    planName: string;
    priceMonthlyToman: number;
    currentPeriodStart: string;
    currentPeriodEnd: string;
  } | null;
  stats: { productCount: number };
  members: Array<{
    userId: string;
    phone: string;
    role: string;
    platformRole: string;
  }>;
  invoices: Array<{
    id: string;
    amountToman: number;
    status: string;
    planCode: string;
    paidAt: string | null;
    createdAt: string;
  }>;
}

export interface RevenueStats {
  mrrToman: number;
  activeSubscriptions: number;
  churnRatePercent: string;
  subscriptionsByPlan: Array<{
    planCode: string;
    planName: string;
    count: number;
    revenueToman: number;
  }>;
  monthlyRevenue: Array<{
    month: string;
    totalToman: number;
    invoiceCount: number;
  }>;
}

export interface AuditEvent {
  id: string;
  actorId: string | null;
  actorType: string;
  eventType: string;
  entityType: string;
  entityId: string;
  payload: unknown;
  createdAt: string;
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  return fetchAuthApi<PlatformOverview>('/platform/overview');
}

export async function listMerchants(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  planCode?: string;
}): Promise<PaginatedResponse<MerchantListItem>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);
  if (params.planCode) qs.set('planCode', params.planCode);
  const query = qs.toString();
  return fetchAuthApi<PaginatedResponse<MerchantListItem>>(
    `/platform/merchants${query ? `?${query}` : ''}`,
  );
}

export async function getMerchantDetail(id: string): Promise<MerchantDetail> {
  return fetchAuthApi<MerchantDetail>(`/platform/merchants/${id}`);
}

export async function updateMerchantStatus(
  id: string,
  status: 'active' | 'suspended',
): Promise<{ id: string; status: string }> {
  return fetchAuthApi<{ id: string; status: string }>(`/platform/merchants/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function impersonateMerchant(id: string): Promise<{
  token: string;
  expiresAt: string;
}> {
  return fetchAuthApi<{ token: string; expiresAt: string }>(
    `/platform/merchants/${id}/impersonate`,
    { method: 'POST' },
  );
}

export async function listAuditEvents(params: {
  page?: number;
  limit?: number;
  eventType?: string;
}): Promise<PaginatedResponse<AuditEvent>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.eventType) qs.set('eventType', params.eventType);
  const query = qs.toString();
  return fetchAuthApi<PaginatedResponse<AuditEvent>>(`/platform/audit${query ? `?${query}` : ''}`);
}

export async function getRevenueStats(): Promise<RevenueStats> {
  return fetchAuthApi<RevenueStats>('/platform/revenue');
}

export function formatToman(amount: number): string {
  return `${new Intl.NumberFormat('fa-IR').format(amount)} تومان`;
}