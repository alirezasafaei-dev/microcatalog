'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  downloadAdminOrders,
  type OrderExport,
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

function formatPrice(value: number | bigint): string {
  return new Intl.NumberFormat('fa-IR').format(value);
}

export default function AdminOrdersPage(): JSX.Element {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [exporting, setExporting] = useState<OrderExport | null>(null);
  const [exportNotice, setExportNotice] = useState('');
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
      window.dispatchEvent(new Event('dokanlink:orders-updated'));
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

  const exportOrders = async (format: OrderExport) => {
    if (exporting) return;
    setExporting(format);
    setExportNotice('');
    setError('');
    try {
      await downloadAdminOrders(format);
      setExportNotice('درخواست دانلود ارسال شد. پوشهٔ دانلودها را بررسی کنید.');
    } catch (cause) {
      setError(
        cause instanceof Error && cause.name === 'Error'
          ? cause.message
          : 'دانلود انجام نشد. اتصال را بررسی و دوباره تلاش کنید.',
      );
    } finally {
      setExporting(null);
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
      </div>
      <section
        aria-label="خروجی سفارش‌ها"
        className="mb-5 rounded-2xl border border-teal-100 bg-white p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-gray-900">خروجی همهٔ سفارش‌ها</h2>
            <p className="mt-1 text-sm leading-6 text-gray-600">
              برای چاپ PDF بگیرید. برای فیلتر و محاسبه، اکسل را انتخاب کنید.
            </p>
          </div>
          <div className="dl-export-buttons flex flex-wrap gap-2" aria-busy={!!exporting}>
            {(['pdf', 'xlsx', 'csv'] as const).map((format) => (
              <button
                key={format}
                type="button"
                disabled={!!exporting || loading || !!busyId}
                onClick={() => void exportOrders(format)}
                className={
                  'min-h-11 rounded-xl border px-3 py-2 text-sm font-bold disabled:opacity-50 ' +
                  (format === 'pdf'
                    ? 'border-teal-800 bg-teal-800 text-white hover:bg-teal-900'
                    : format === 'xlsx'
                      ? 'border-teal-700 text-teal-900 hover:bg-teal-50'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50')
                }
              >
                {exporting === format
                  ? 'در حال ساخت…'
                  : { pdf: 'دریافت PDF', xlsx: 'دریافت اکسل', csv: 'دریافت CSV' }[format]}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs leading-6 text-gray-600">
          فایل شامل شمارهٔ تماس خریداران است. آن را فقط در اختیار افراد مجاز بگذارید.
        </p>
        <p role="status" className="text-sm leading-6 text-teal-800">
          {exportNotice}
        </p>
      </section>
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
        <div className="dl-order-list overflow-x-auto rounded border border-gray-200 bg-white">
          <table className="w-full min-w-[680px] text-right text-sm">
            <thead className="bg-gray-50 text-gray-700">
              <tr>
                <th className="px-4 py-3">کالا</th>
                <th className="px-4 py-3">تعداد</th>
                <th className="px-4 py-3">قیمت واحد و جمع</th>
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
                        timeZone: 'Asia/Tehran',
                      })}
                    </time>
                  </td>
                  <td data-label="تعداد" className="px-4 py-3">
                    {order.quantity.toLocaleString('fa-IR')}
                  </td>
                  <td data-label="قیمت واحد و جمع" className="px-4 py-3">
                    <span className="text-gray-600">{formatPrice(order.priceAmount)} ریال</span>
                    <strong className="block text-teal-900">
                      جمع {formatPrice(BigInt(order.priceAmount) * BigInt(order.quantity))} ریال
                    </strong>
                  </td>
                  <td data-label="تماس خریدار" className="px-4 py-3" dir="ltr">
                    <a
                      href={'tel:' + order.contactPhone}
                      className="inline-flex min-h-11 items-center font-bold text-teal-800 underline underline-offset-4"
                    >
                      {order.contactPhone}
                    </a>
                  </td>
                  <td data-label="وضعیت" className="px-4 py-3">
                    <span className="font-bold">{labels[order.status]}</span>
                  </td>
                  <td className="px-4 py-3" data-active={order.status === 'pending'}>
                    {order.status === 'pending' ? (
                      <span className="flex gap-2">
                        <button
                          disabled={busyId !== null}
                          onClick={() => void changeStatus(order, 'confirmed')}
                          className="min-h-11 flex-1 rounded-lg bg-teal-800 px-3 py-1 text-sm font-bold text-white disabled:opacity-50"
                        >
                          تأیید
                        </button>
                        <button
                          disabled={busyId !== null}
                          onClick={() => void changeStatus(order, 'rejected')}
                          className="min-h-11 flex-1 rounded-lg border border-red-300 bg-white px-3 py-1 text-sm font-bold text-red-800 disabled:opacity-50"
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
