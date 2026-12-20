'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  downloadAdminOrdersCsv,
  getAdminOrders,
  updateAdminOrderStatus,
  type AdminOrder,
  type OrderStatus,
} from '@/lib/orders';

const labels: Record<OrderStatus, string> = {
  pending: 'در انتظار',
  confirmed: 'تأیید شده',
  rejected: 'رد شده',
};

function formatPrice(value: number): string {
  return new Intl.NumberFormat('fa-IR').format(value);
}

export default function AdminOrdersPage(): JSX.Element {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setError('');
    try {
      const result = await getAdminOrders(page, 20);
      setOrders(result.items);
      setTotalPages(Math.max(1, result.meta.totalPages));
    } catch {
      setLoadFailed(true);
      setOrders([]);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeStatus = async (
    order: AdminOrder,
    status: Extract<OrderStatus, 'confirmed' | 'rejected'>,
  ) => {
    setBusyId(order.id);
    setError('');
    try {
      await updateAdminOrderStatus(order.id, status);
    } catch {
      // A timeout may occur after a decision commits. Reconcile before offering another decision.
      await load();
      setError('پاسخ تغییر وضعیت دریافت نشد. وضعیت تازهٔ درخواست را بررسی کنید.');
      return;
    } finally {
      setBusyId(null);
    }
    await load();
  };

  const exportCsv = async () => {
    setError('');
    try {
      await downloadAdminOrdersCsv();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت خروجی ناموفق بود.');
    }
  };

  if (loadFailed)
    return (
      <section dir="rtl" className="rounded border bg-white p-5">
        <p role="alert" className="mb-3 text-red-700">
          بارگذاری درخواست‌ها ناموفق بود. اتصال را بررسی کنید.
        </p>
        <button onClick={() => void load()} className="rounded border px-4 py-2">
          تلاش دوباره
        </button>
      </section>
    );

  return (
    <section dir="rtl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">درخواست‌های سفارش</h1>
          <p className="mt-1 text-sm text-gray-600">ثبت درخواست فروش قطعی یا پرداخت نیست.</p>
        </div>
        <button
          onClick={() => void exportCsv()}
          className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          دریافت CSV
        </button>
      </div>
      {error ? (
        <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="text-gray-600">در حال بارگذاری...</p>
      ) : orders.length === 0 ? (
        <p className="rounded border border-gray-200 bg-white p-6 text-sm text-gray-600">
          درخواستی ثبت نشده است.
        </p>
      ) : (
        <div className="overflow-x-auto rounded border border-gray-200 bg-white">
          <table className="w-full min-w-[680px] text-right text-sm">
            <thead className="bg-gray-50 text-gray-700">
              <tr>
                <th className="px-4 py-3">کالا</th>
                <th className="px-4 py-3">تعداد</th>
                <th className="px-4 py-3">قیمت ثبت‌شده</th>
                <th className="px-4 py-3">تماس</th>
                <th className="px-4 py-3">وضعیت</th>
                <th className="px-4 py-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className="px-4 py-3 font-medium">
                    <span>{order.productTitle}</span>
                    <time
                      dateTime={order.createdAt}
                      className="mt-1 block text-xs font-normal text-gray-500"
                    >
                      {new Date(order.createdAt).toLocaleString('fa-IR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </time>
                  </td>
                  <td className="px-4 py-3">{order.quantity}</td>
                  <td className="px-4 py-3">{formatPrice(order.priceAmount)} ریال</td>
                  <td className="px-4 py-3" dir="ltr">
                    {order.contactPhone}
                  </td>
                  <td className="px-4 py-3">{labels[order.status]}</td>
                  <td className="px-4 py-3">
                    {order.status === 'pending' ? (
                      <span className="flex gap-2">
                        <button
                          disabled={busyId !== null}
                          onClick={() => void changeStatus(order, 'confirmed')}
                          className="rounded bg-green-600 px-2 py-1 text-xs text-white disabled:opacity-50"
                        >
                          تأیید
                        </button>
                        <button
                          disabled={busyId !== null}
                          onClick={() => void changeStatus(order, 'rejected')}
                          className="rounded bg-red-600 px-2 py-1 text-xs text-white disabled:opacity-50"
                        >
                          رد
                        </button>
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {totalPages > 1 ? (
        <div className="mt-5 flex justify-center gap-3">
          <button
            disabled={loading || busyId !== null || page === 1}
            onClick={() => setPage((current) => current - 1)}
            className="rounded border px-3 py-1.5 disabled:opacity-50"
          >
            قبلی
          </button>
          <span className="py-1.5 text-sm">
            صفحه {page} از {totalPages}
          </span>
          <button
            disabled={loading || busyId !== null || page === totalPages}
            onClick={() => setPage((current) => current + 1)}
            className="rounded border px-3 py-1.5 disabled:opacity-50"
          >
            بعدی
          </button>
        </div>
      ) : null}
    </section>
  );
}
