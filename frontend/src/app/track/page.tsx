'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { getPublicOrderStatus, type OrderStatus } from '@/lib/orders';

const trackingCodePattern = /^[a-f0-9]{32}$/;
const statusLabels: Record<OrderStatus, string> = {
  pending: 'در انتظار بررسی فروشنده',
  confirmed: 'تأیید شده',
  rejected: 'رد شده',
};

export default function TrackOrderPage(): JSX.Element {
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const track = async (trackingCode: string) => {
    const normalized = trackingCode.trim().toLowerCase();
    setError('');
    setStatus(null);
    if (!trackingCodePattern.test(normalized)) {
      setError('کد پیگیری معتبر نیست.');
      return;
    }
    setLoading(true);
    try {
      const result = await getPublicOrderStatus(normalized);
      setStatus(result.status);
    } catch {
      setError('وضعیت درخواست پیدا نشد یا قابل دریافت نیست.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fromHash = window.location.hash.slice(1);
    if (trackingCodePattern.test(fromHash)) {
      setCode(fromHash);
      void track(fromHash);
    }
  }, []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void track(code);
  };

  return (
    <main className="mx-auto max-w-lg px-5 py-16" dir="rtl">
      <div className="dl-kicker mb-3">رسید خریدار</div>
      <h1 className="text-2xl font-bold text-gray-900">پیگیری درخواست سفارش</h1>
      <p className="mt-2 text-sm text-gray-600">
        کد ۳۲ نویسه‌ای روی رسید را وارد کنید. فقط وضعیت درخواست نمایش داده می‌شود.
      </p>
      <form
        className="mt-6 space-y-3 rounded-lg border border-gray-200 bg-white p-4"
        onSubmit={handleSubmit}
      >
        <label className="block text-sm text-gray-700" htmlFor="tracking-code">
          کد پیگیری
          <input
            id="tracking-code"
            aria-label="کد پیگیری"
            value={code}
            disabled={loading}
            onChange={(event) => {
              setCode(event.target.value);
              setStatus(null);
              setError('');
              if (window.location.hash)
                window.history.replaceState(window.history.state, '', window.location.pathname);
            }}
            dir="ltr"
            autoComplete="off"
            className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-mono"
          />
        </label>
        {error ? (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        {status ? (
          <p className="rounded bg-blue-50 p-3 text-sm text-blue-900" role="status">
            {statusLabels[status]}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {loading ? 'در حال پیگیری...' : 'پیگیری'}
        </button>
      </form>
      <Link href="/support" className="dl-textlink mt-4">
        برای پیگیری کمک می‌خواهم
      </Link>
    </main>
  );
}
