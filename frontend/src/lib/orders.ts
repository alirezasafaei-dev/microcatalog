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

export async function getPendingOrderCount(): Promise<number> {
  const result = await fetchAuthApi<{ pending: number }>('/admin/orders/pending-count');
  if (!Number.isSafeInteger(result.pending) || result.pending < 0)
    throw new Error('شمارنده درخواست‌ها معتبر نیست.');
  return result.pending;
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

export type OrderExport = 'pdf' | 'xlsx' | 'csv';

const reportTypes = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
};

export async function downloadAdminOrders(format: OrderExport): Promise<void> {
  const token = getToken();
  const response = await fetch(`${API_BASE_URL}/admin/orders/export.${format}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'include',
    cache: 'no-store',
    signal: AbortSignal.timeout(60000),
  });
  const type = response.headers.get('content-type')?.split(';')[0].trim();
  if (response.status === 413)
    throw new Error(
      format === 'pdf'
        ? 'تعداد سفارش‌ها برای PDF زیاد است. خروجی اکسل را دریافت کنید.'
        : 'تعداد سفارش‌ها برای اکسل زیاد است. خروجی CSV را دریافت کنید.',
    );
  if (response.status === 429) throw new Error('یک دقیقه صبر کنید و دوباره خروجی بگیرید.');
  if (response.status === 401) throw new Error('برای گرفتن خروجی دوباره وارد پنل شوید.');
  if (!response.ok || type !== reportTypes[format])
    throw new Error('ساخت فایل سفارش‌ها ناموفق بود. دوباره تلاش کنید.');
  const blob = await response.blob();
  if (!blob.size) throw new Error('فایل خالی دریافت شد. دوباره تلاش کنید.');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download =
    format === 'csv'
      ? 'orders.csv'
      : `dokanlink-orders-${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Mobile browsers may start consuming the object URL after the click returns.
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
