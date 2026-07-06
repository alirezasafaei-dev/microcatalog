'use client';

import { useCallback, useEffect, useState } from 'react';
import Pagination from '@/components/Pagination';
import { listAuditEvents, type AuditEvent } from '@/lib/platform';

const EVENT_LABELS: Record<string, string> = {
  PLATFORM_MERCHANT_SUSPENDED: 'تعلیق فروشگاه',
  PLATFORM_MERCHANT_ACTIVATED: 'فعال‌سازی فروشگاه',
  PLATFORM_IMPERSONATION: 'ورود به حساب فروشگاه',
  AUTH_OTP_REQUESTED: 'درخواست OTP',
  AUTH_OTP_VERIFIED: 'تأیید OTP',
  AUTH_SESSION_CREATED: 'ایجاد نشست',
  AUTH_SESSION_REVOKED: 'لغو نشست',
  CATEGORY_CREATED: 'ایجاد دسته‌بندی',
  CATEGORY_UPDATED: 'ویرایش دسته‌بندی',
  CATEGORY_DELETED: 'حذف دسته‌بندی',
  PRODUCT_CREATED: 'ایجاد محصول',
  PRODUCT_UPDATED: 'ویرایش محصول',
  PRODUCT_PUBLISHED: 'انتشار محصول',
  PRODUCT_ARCHIVED: 'بایگانی محصول',
  PRODUCT_DELETED: 'حذف محصول',
  MEDIA_UPLOADED: 'آپلود رسانه',
  MEDIA_DELETED: 'حذف رسانه',
};

const EVENT_COLORS: Record<string, string> = {
  PLATFORM_MERCHANT_SUSPENDED: 'bg-amber-100 text-amber-800',
  PLATFORM_MERCHANT_ACTIVATED: 'bg-green-100 text-green-800',
  PLATFORM_IMPERSONATION: 'bg-indigo-100 text-indigo-800',
  AUTH_OTP_VERIFIED: 'bg-blue-100 text-blue-800',
  PRODUCT_CREATED: 'bg-purple-100 text-purple-800',
};

const PAGE_SIZE = 50;

function formatPayload(payload: unknown): string {
  if (!payload) return '—';
  try {
    const str = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return str.length > 80 ? str.slice(0, 80) + '…' : str;
  } catch {
    return '—';
  }
}

function downloadCSV(events: AuditEvent[]) {
  const header = 'زمان,نوع,بازیگر,موجودیت,جزئیات';
  const rows = events.map(
    (e) =>
      `"${e.createdAt}","${EVENT_LABELS[e.eventType] ?? e.eventType}","${e.actorType}","${e.entityType}","${formatPayload(e.payload)}"`,
  );
  const csv = `\uFEFF${[header, ...rows].join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `platform-audit-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function PlatformAuditPage() {
  const [items, setItems] = useState<AuditEvent[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [eventFilter, setEventFilter] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listAuditEvents({
        page,
        limit: PAGE_SIZE,
        eventType: eventFilter || undefined,
      });
      setItems(res.items);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
      setLastRefresh(new Date());
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [page, eventFilter]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => void fetchData(), 30_000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchData]);

  useEffect(() => {
    setPage(1);
  }, [eventFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">گزارش عملیات</h1>
          <p className="mt-1 text-sm text-slate-500">
            تاریخچه رویدادهای سیستم • آخرین بروزرسانی:{' '}
            {lastRefresh.toLocaleTimeString('fa-IR')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`rounded-md px-3 py-2 text-xs font-semibold ${
              autoRefresh
                ? 'bg-green-100 text-green-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {autoRefresh ? 'خودکار فعال' : 'خودکار غیرفعال'}
          </button>
          <button
            type="button"
            onClick={() => downloadCSV(items)}
            disabled={!items.length}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            خروجی CSV
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-sm font-medium text-slate-700">نوع رویداد:</label>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">همه</option>
            {Object.entries(EVENT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <span className="text-sm text-slate-500">{total.toLocaleString('fa-IR')} رکورد</span>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-slate-500">در حال بارگذاری...</div>
        ) : items.length === 0 ? (
          <div className="py-20 text-center text-slate-500">رکوردی یافت نشد</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-3 text-right font-semibold">زمان</th>
                  <th className="px-4 py-3 text-right font-semibold">رویداد</th>
                  <th className="px-4 py-3 text-right font-semibold">بازیگر</th>
                  <th className="px-4 py-3 text-right font-semibold">موجودیت</th>
                  <th className="px-4 py-3 text-right font-semibold">جزئیات</th>
                </tr>
              </thead>
              <tbody>
                {items.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500" dir="ltr">
                      {new Date(entry.createdAt).toLocaleString('fa-IR', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          EVENT_COLORS[entry.eventType] ?? 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {EVENT_LABELS[entry.eventType] ?? entry.eventType}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{entry.actorType}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {entry.entityType}
                      {entry.entityId ? (
                        <span className="block text-xs text-slate-400 font-mono truncate max-w-[120px]">
                          {entry.entityId}
                        </span>
                      ) : null}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                      {formatPayload(entry.payload)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}