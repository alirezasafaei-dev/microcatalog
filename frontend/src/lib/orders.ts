import { API_BASE_URL, ApiError, fetchApi } from './api';
import { getToken } from './auth';
import { fetchAuthApi } from './api-auth';

export type OrderStatus = 'pending' | 'confirmed' | 'rejected';

export interface PublicOrderRequest {
  productId: string;
  quantity: number;
  contactPhone: string;
  expectedPriceAmount: number;
  expectedPriceCurrency: string;
  idempotencyKey: string;
}

export interface PublicOrderReceipt {
  trackingCode: string;
  status: OrderStatus;
}

export interface PublicOrderTracking {
  status: OrderStatus;
}

export interface AdminOrder {
  id: string;
  productTitle: string;
  quantity: number;
  priceAmount: number;
  priceCurrency: string;
  contactPhone: string;
  status: OrderStatus;
  createdAt: string;
}

export interface AdminOrderList {
  items: AdminOrder[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export { ApiError as OrderApiError };

function validStatus(value: unknown): value is OrderStatus {
  return value === 'pending' || value === 'confirmed' || value === 'rejected';
}

export async function submitPublicOrder(
  merchantSlug: string,
  request: PublicOrderRequest,
): Promise<PublicOrderReceipt> {
  const receipt = await fetchApi<PublicOrderReceipt>(
    `/public/stores/${encodeURIComponent(merchantSlug)}/orders`,
    {
      method: 'POST',
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(30000),
    },
  );
  if (
    !validStatus(receipt?.status) ||
    typeof receipt.trackingCode !== 'string' ||
    !/^[0-9a-f]{32}$/.test(receipt.trackingCode)
  ) {
    throw new Error('کد پیگیری معتبر دریافت نشد.');
  }
  return { trackingCode: receipt.trackingCode, status: receipt.status };
}

export async function getPublicOrderStatus(trackingCode: string): Promise<PublicOrderTracking> {
  const result = await fetchApi<PublicOrderTracking>('/public/orders/track', {
    method: 'POST',
    body: JSON.stringify({ trackingCode }),
    signal: AbortSignal.timeout(15000),
  });
  if (!validStatus(result?.status)) throw new Error('وضعیت درخواست معتبر نیست.');
  return { status: result.status };
}

export function getAdminOrders(page = 1, limit = 20): Promise<AdminOrderList> {
  return fetchAuthApi<AdminOrderList>(`/admin/orders?page=${page}&limit=${limit}`);
}

export function updateAdminOrderStatus(
  id: string,
  status: Extract<OrderStatus, 'confirmed' | 'rejected'>,
): Promise<AdminOrder> {
  return fetchAuthApi<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function downloadAdminOrdersCsv(): Promise<void> {
  const token = getToken();
  const response = await fetch(`${API_BASE_URL}/admin/orders/export.csv`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'include',
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('text/csv'))
    throw new Error('دریافت خروجی سفارش‌ها ناموفق بود.');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'orders.csv';
  link.click();
  URL.revokeObjectURL(url);
}
