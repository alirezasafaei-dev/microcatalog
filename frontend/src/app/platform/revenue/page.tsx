'use client';

import { useCallback, useEffect, useState } from 'react';
import { getRevenueStats, formatToman, type RevenueStats } from '@/lib/platform';

function StatCard({ title, value, sub }: { title: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-5">
      <div className="text-xs text-slate-500">{title}</div>
      <div className="mt-1 text-2xl font-bold text-slate-900">{value}</div>
      {sub ? <div className="mt-1 text-xs text-slate-400">{sub}</div> : null}
    </div>
  );
}

function RevenueBar({ label, value, max }: { label: string; value: number; max: number }) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-slate-700">{label}</span>
        <span className="font-medium text-indigo-600">{formatToman(value)}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-indigo-500 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default function PlatformRevenuePage() {
  const [data, setData] = useState<RevenueStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const fetchData = useCallback(async () => {
    try {
      const stats = await getRevenueStats();
      setData(stats);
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
    return <div className="py-20 text-center text-slate-500">در حال بارگذاری...</div>;
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">{error}</div>
    );
  }

  const maxPlanRevenue = Math.max(...(data?.subscriptionsByPlan.map((p) => Number(p.revenueToman)) ?? [1]), 1);
  const maxMonthly = Math.max(...(data?.monthlyRevenue.map((m) => Number(m.totalToman)) ?? [1]), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">گزارش درآمد</h1>
          <p className="mt-1 text-sm text-slate-500">
            MRR، churn و درآمد ماهانه • آخرین بروزرسانی:{' '}
            {lastRefresh.toLocaleTimeString('fa-IR')}
          </p>
        </div>
        <button
          onClick={() => void fetchData()}
          className="px-4 py-2 text-sm border border-slate-300 rounded-md hover:bg-slate-50"
        >
          بروزرسانی
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="MRR" value={formatToman(data?.mrrToman ?? 0)} sub="درآمد ماهانه تکرارشونده" />
        <StatCard
          title="اشتراک‌های فعال"
          value={(data?.activeSubscriptions ?? 0).toLocaleString('fa-IR')}
        />
        <StatCard
          title="نرخ ریزش (۳۰ روز)"
          value={`${data?.churnRatePercent ?? '0'}٪`}
          sub="اشتراک‌های لغوشده"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">درآمد بر اساس پلن</h2>
          {data?.subscriptionsByPlan.length ? (
            <div className="space-y-4">
              {data.subscriptionsByPlan.map((plan) => (
                <div key={plan.planCode}>
                  <RevenueBar
                    label={`${plan.planName} (${plan.count.toLocaleString('fa-IR')} اشتراک)`}
                    value={plan.revenueToman}
                    max={maxPlanRevenue}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">داده‌ای موجود نیست</p>
          )}
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">درآمد ماهانه (۳۰ روز اخیر)</h2>
          {data?.monthlyRevenue.length ? (
            <div className="space-y-4">
              {data.monthlyRevenue.map((month) => (
                <div key={month.month}>
                  <RevenueBar
                    label={`${month.month} (${month.invoiceCount.toLocaleString('fa-IR')} فاکتور)`}
                    value={month.totalToman}
                    max={maxMonthly}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">هنوز پرداختی ثبت نشده</p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">جدول پلن‌ها</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-right font-semibold">پلن</th>
                <th className="px-4 py-3 text-right font-semibold">تعداد</th>
                <th className="px-4 py-3 text-right font-semibold">درآمد ماهانه</th>
              </tr>
            </thead>
            <tbody>
              {(data?.subscriptionsByPlan ?? []).map((plan) => (
                <tr key={plan.planCode} className="border-b border-slate-100">
                  <td className="px-4 py-3 font-medium">{plan.planName}</td>
                  <td className="px-4 py-3">{plan.count.toLocaleString('fa-IR')}</td>
                  <td className="px-4 py-3 text-indigo-600 font-medium">
                    {formatToman(plan.revenueToman)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
