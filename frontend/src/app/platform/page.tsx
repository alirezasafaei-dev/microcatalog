'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getPlatformOverview, formatToman, type PlatformOverview } from '@/lib/platform';

const EVENT_LABELS: Record<string, string> = {
  PLATFORM_MERCHANT_SUSPENDED: 'تعلیق فروشگاه',
  PLATFORM_MERCHANT_ACTIVATED: 'فعال‌سازی فروشگاه',
  PLATFORM_IMPERSONATION: 'ورود به حساب فروشگاه',
  AUTH_OTP_VERIFIED: 'ورود OTP',
  PRODUCT_CREATED: 'ایجاد محصول',
  PRODUCT_PUBLISHED: 'انتشار محصول',
  CATEGORY_CREATED: 'ایجاد دسته‌بندی',
};

function StatCard({
  title,
  value,
  description,
  accent,
}: {
  title: string;
  value: string;
  description?: string;
  accent?: string;
}) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-5">
      <div className="text-xs text-slate-500 mb-1">{title}</div>
      <div className={`text-2xl font-bold ${accent ?? 'text-slate-900'}`}>{value}</div>
      {description ? <div className="text-xs text-slate-400 mt-1">{description}</div> : null}
    </div>
  );
}

export default function PlatformDashboardPage() {
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const fetchData = useCallback(async () => {
    try {
      const overview = await getPlatformOverview();
      setData(overview);
      setError('');
      setLastRefresh(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
    const interval = setInterval(() => void fetchData(), 30_000);
    return () => clearInterval(interval);
  }, [fetchData]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-slate-100 rounded animate-pulse" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">{error}</div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">داشبورد پلتفرم</h1>
          <p className="mt-1 text-sm text-slate-500">
            بروزرسانی خودکار هر ۳۰ ثانیه • آخرین بروزرسانی:{' '}
            {lastRefresh.toLocaleTimeString('fa-IR')}
          </p>
        </div>
        <button
          onClick={() => void fetchData()}
          className="px-4 py-2 text-sm border border-slate-300 rounded-md hover:bg-slate-50"
        >
          بروزرسانی دستی
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="کل فروشگاه‌ها"
          value={(data?.merchants.total ?? 0).toLocaleString('fa-IR')}
          description={`${(data?.merchants.active ?? 0).toLocaleString('fa-IR')} فعال`}
        />
        <StatCard
          title="MRR"
          value={formatToman(data?.revenue.mrrToman ?? 0)}
          description="درآمد ماهانه تکرارشونده"
          accent="text-indigo-600"
        />
        <StatCard
          title="درآمد ۳۰ روز"
          value={formatToman(data?.revenue.paidLast30dToman ?? 0)}
          description={`${(data?.revenue.paidInvoicesLast30d ?? 0).toLocaleString('fa-IR')} فاکتور`}
        />
        <StatCard
          title="تعلیق‌شده"
          value={(data?.merchants.suspended ?? 0).toLocaleString('fa-IR')}
          description="فروشگاه‌های معلق"
          accent="text-amber-600"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">اشتراک‌ها بر اساس پلن</h2>
          {data?.revenue.subscriptionsByPlan.length ? (
            <div className="space-y-3">
              {data.revenue.subscriptionsByPlan.map((plan) => (
                <div
                  key={plan.planCode}
                  className="flex items-center justify-between rounded-md bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{plan.planName}</p>
                    <p className="text-xs text-slate-500">{formatToman(plan.priceMonthlyToman)} / ماه</p>
                  </div>
                  <span className="text-lg font-bold text-indigo-600">
                    {plan.count.toLocaleString('fa-IR')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">هنوز اشتراک فعالی ثبت نشده</p>
          )}
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">آخرین فعالیت‌ها</h2>
            <Link href="/platform/audit" className="text-xs font-semibold text-indigo-600 hover:underline">
              مشاهده همه →
            </Link>
          </div>
          {data?.recentAudit.length ? (
            <div className="space-y-2">
              {data.recentAudit.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-md bg-slate-50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {EVENT_LABELS[entry.eventType] ?? entry.eventType}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {entry.entityType} — {entry.actorType}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">
                    {new Date(entry.createdAt).toLocaleString('fa-IR', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">هنوز فعالیتی ثبت نشده</p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">دسترسی سریع</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: '/platform/merchants', label: 'مدیریت فروشگاه‌ها', icon: '🏪' },
            { href: '/platform/revenue', label: 'گزارش درآمد', icon: '💰' },
            { href: '/platform/audit', label: 'گزارش عملیات', icon: '📋' },
            { href: '/admin', label: 'پنل فروشگاه من', icon: '⚙️' },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex items-center gap-3 rounded-md border border-slate-200 p-4 hover:border-indigo-300 hover:bg-indigo-50 transition-colors"
            >
              <span className="text-xl">{link.icon}</span>
              <span className="text-sm font-medium text-slate-700">{link.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}