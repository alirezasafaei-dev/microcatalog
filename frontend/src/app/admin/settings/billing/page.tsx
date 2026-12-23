'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createCheckout, getBillingCurrent, type BillingCurrent } from '@/lib/billing';

export default function BillingSettingsPage() {
  const checkoutConfigured = process.env.NEXT_PUBLIC_BILLING_CHECKOUT_ENABLED !== 'false';
  const searchParams = useSearchParams();
  const paymentStatus = searchParams.get('status');
  const [billing, setBilling] = useState<BillingCurrent | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const checkoutEnabled = checkoutConfigured && billing?.plan.code !== 'launch';

  const load = async () => {
    try {
      const data = await getBillingCurrent();
      setBilling(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleUpgrade = async (planCode: string) => {
    if (!checkoutEnabled) return;
    setUpgrading(planCode);
    setError('');
    try {
      const result = await createCheckout(planCode);
      window.location.href = result.redirectUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ایجاد پرداخت');
      setUpgrading(null);
    }
  };

  if (loading) {
    return <div className="text-gray-500">در حال بارگذاری...</div>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">صورتحساب و پلن</h1>
        <p className="text-gray-600 mt-1">
          {checkoutEnabled
            ? 'مدیریت اشتراک و پرداخت با زرین‌پال'
            : 'مدیریت اشتراک. پرداخت آنلاین فعلاً فعال نیست.'}
        </p>
      </div>

      {checkoutEnabled && paymentStatus === 'success' && (
        <div className="p-4 bg-green-50 text-green-800 rounded-md text-sm">
          پرداخت با موفقیت انجام شد. پلن شما فعال شد.
        </div>
      )}
      {checkoutEnabled && paymentStatus === 'failed' && (
        <div className="p-4 bg-red-50 text-red-800 rounded-md text-sm">
          پرداخت ناموفق بود. لطفاً دوباره تلاش کنید.
        </div>
      )}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-md text-sm">{error}</div>}

      {billing && (
        <>
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900 mb-3">پلن فعلی</h2>
            <p className="text-lg font-bold text-blue-600">{billing.plan.name}</p>
            <p className="text-sm text-gray-600 mt-1">
              {billing.plan.priceMonthlyToman === 0
                ? 'رایگان'
                : `${new Intl.NumberFormat('fa-IR').format(billing.plan.priceMonthlyToman)} تومان / ماه`}
            </p>
            {billing.subscription && (
              <p className="text-xs text-gray-500 mt-2">
                اعتبار تا:{' '}
                {new Date(billing.subscription.currentPeriodEnd).toLocaleDateString('fa-IR')}
              </p>
            )}
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900 mb-3">مصرف</h2>
            <p className="text-gray-700">
              محصولات: {billing.usage.productCount}
              {billing.usage.productLimit !== null && ` / ${billing.usage.productLimit}`}
            </p>
            {checkoutEnabled &&
              billing.usage.productsRemaining !== null &&
              billing.usage.productsRemaining <= 1 && (
                <p className="text-sm text-amber-700 mt-2">
                  نزدیک به سقف پلن هستید.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      void handleUpgrade('basic');
                    }}
                    className="text-blue-600 hover:underline"
                  >
                    ارتقا دهید
                  </button>
                </p>
              )}
          </div>

          {checkoutEnabled && billing.plan.code !== 'pro' && (
            <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-3">
              <h2 className="font-semibold text-gray-900">ارتقای پلن</h2>
              {billing.plan.code === 'free' && (
                <button
                  type="button"
                  disabled={upgrading !== null}
                  onClick={() => {
                    void handleUpgrade('basic');
                  }}
                  className="w-full py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {upgrading === 'basic'
                    ? 'در حال انتقال به درگاه...'
                    : 'ارتقا به پایه — ۱۹۹,۰۰۰ تومان'}
                </button>
              )}
              <button
                type="button"
                disabled={upgrading !== null}
                onClick={() => {
                  void handleUpgrade('pro');
                }}
                className="w-full py-2 bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:opacity-50"
              >
                {upgrading === 'pro'
                  ? 'در حال انتقال به درگاه...'
                  : 'ارتقا به حرفه‌ای — ۴۹۹,۰۰۰ تومان'}
              </button>
              <Link
                href="/pricing"
                className="block text-center text-sm text-blue-600 hover:underline"
              >
                مقایسه پلن‌ها
              </Link>
            </div>
          )}

          {billing.invoices.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-5">
              <h2 className="font-semibold text-gray-900 mb-3">تاریخچه پرداخت</h2>
              <ul className="divide-y divide-gray-100">
                {billing.invoices.map((inv) => (
                  <li key={inv.id} className="py-3 flex justify-between text-sm">
                    <span>
                      {inv.planName} — {new Intl.NumberFormat('fa-IR').format(inv.amountToman)}{' '}
                      تومان
                    </span>
                    <span
                      className={
                        inv.status === 'PAID'
                          ? 'text-green-600'
                          : inv.status === 'PENDING'
                            ? 'text-amber-600'
                            : 'text-red-600'
                      }
                    >
                      {inv.status === 'PAID'
                        ? 'پرداخت شده'
                        : inv.status === 'PENDING'
                          ? 'در انتظار'
                          : 'ناموفق'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
