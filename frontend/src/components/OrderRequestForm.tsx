'use client';

import { FormEvent, useRef, useState } from 'react';
import Link from 'next/link';
import CopyButton from './CopyButton';
import { OrderApiError, submitPublicOrder, type PublicOrderRequest } from '@/lib/orders';
import type { Product } from '@/lib/types';

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

function normalizeIranianPhone(value: string): string | null {
  const digits = normalizeDigits(value).replace(/[\s-]/g, '');
  if (/^09\d{9}$/.test(digits)) return `+98${digits.slice(1)}`;
  if (/^\+989\d{9}$/.test(digits)) return digits;
  if (/^00989\d{9}$/.test(digits)) return `+${digits.slice(2)}`;
  return null;
}

// Only a random intent identifier is kept in this tab. The contact is never persisted.
function readIntent(slot: string) {
  try {
    return sessionStorage.getItem(slot);
  } catch {
    return null;
  }
}

function persistIntent(slot: string, value: string | null) {
  try {
    if (value) sessionStorage.setItem(slot, value);
    else sessionStorage.removeItem(slot);
  } catch {
    // Retries still reuse the in-memory intent if storage is unavailable.
  }
}

export function OrderRequestForm({ product }: { product: Product }): JSX.Element {
  const slot = 'order-intent:' + product.id;
  const sending = useRef(false);
  const [priceChanged, setPriceChanged] = useState(false);
  const [soldOut, setSoldOut] = useState(false);
  const [quantity, setQuantity] = useState('1');
  const [phone, setPhone] = useState('');
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ trackingCode: string } | null>(null);

  const isAvailable = product.availabilityStatus === 'in_stock' && !soldOut;
  const canSubmit =
    product.merchantSlug && product.priceAmount > 0 && product.priceCurrency === 'IRR';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!isAvailable || sending.current || priceChanged) return;
    const contactPhone = normalizeIranianPhone(phone);
    if (!contactPhone) {
      setError('شماره تماس معتبر ایران را وارد کنید.');
      return;
    }
    if (!/^[1-9]\d?$/.test(quantity)) {
      setError('تعداد باید بین ۱ تا ۹۹ باشد.');
      return;
    }
    if (!canSubmit || !product.merchantSlug) {
      setError('این کالا برای ثبت درخواست آماده نیست.');
      return;
    }
    const idempotencyKey = key ?? readIntent(slot) ?? crypto.randomUUID();
    sending.current = true;
    persistIntent(slot, idempotencyKey);
    setKey(idempotencyKey);
    setSubmitting(true);
    const request: PublicOrderRequest = {
      productId: product.id,
      quantity: Number(quantity),
      contactPhone,
      expectedPriceAmount: product.priceAmount,
      expectedPriceCurrency: product.priceCurrency,
      idempotencyKey,
    };
    try {
      const result = await submitPublicOrder(product.merchantSlug, request);
      persistIntent(slot, null);
      setReceipt({ trackingCode: result.trackingCode });
      setPhone('');
      setKey(null);
    } catch (cause) {
      if (
        cause instanceof OrderApiError &&
        [
          'PRICE_CHANGED',
          'DUPLICATE_REQUEST',
          'PRODUCT_UNAVAILABLE',
          'NOT_FOUND',
          'VALIDATION_ERROR',
        ].includes(cause.code)
      ) {
        persistIntent(slot, null);
        setKey(null);
      }
      if (cause instanceof OrderApiError && cause.code === 'PRICE_CHANGED') {
        setPriceChanged(true);
        setError('قیمت کالا تغییر کرده است. صفحه را تازه کنید و قیمت جدید را تأیید کنید.');
      } else if (cause instanceof OrderApiError && cause.code === 'PRODUCT_UNAVAILABLE') {
        setSoldOut(true);
      } else if (cause instanceof OrderApiError && cause.code === 'DUPLICATE_REQUEST') {
        setError(
          'در یک دقیقهٔ گذشته درخواست مشابهی ثبت شده است. از کد قبلی برای پیگیری استفاده کنید.',
        );
      } else if (cause instanceof OrderApiError && cause.code === 'IDEMPOTENCY_CONFLICT') {
        setError(
          'درخواست قبلی با اطلاعات دیگری ثبت شده است. اطلاعات همان درخواست را وارد کنید تا کد آن بازیابی شود.',
        );
      } else if (cause instanceof OrderApiError && cause.code === 'RATE_LIMITED') {
        setError('تعداد تلاش‌ها زیاد است. کمی بعد دوباره تلاش کنید.');
      } else if (cause instanceof OrderApiError && cause.code === 'VALIDATION_ERROR') {
        setError('شماره تماس و تعداد را بررسی کنید و دوباره تلاش کنید.');
      } else if (cause instanceof OrderApiError && cause.code === 'NOT_FOUND') {
        setError('کالا یا فروشگاه یافت نشد.');
      } else {
        setError('نتیجهٔ ثبت مشخص نیست. برای بازیابی رسید، همان اطلاعات را دوباره بفرستید.');
      }
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  };

  if (!canSubmit && isAvailable)
    return (
      <p role="status" className="mt-6 text-sm text-gray-700">
        قیمت این کالا برای ثبت درخواست در دسترس نیست.
      </p>
    );
  if (!isAvailable)
    return (
      <p className="mt-6 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
        این کالا فعلاً ناموجود است
      </p>
    );
  if (receipt) {
    return (
      <section
        className="mt-6 rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-900"
        aria-live="polite"
      >
        <h2 className="font-bold">درخواست شما ثبت شد</h2>
        <p className="mt-1">این درخواست خرید قطعی یا پرداخت نیست. کد پیگیری خود را نگه دارید.</p>
        <p className="mt-2 break-all select-all font-mono" dir="ltr">
          {receipt.trackingCode}
        </p>
        <CopyButton value={receipt.trackingCode} label="کپی کد پیگیری" />
        <Link
          className="mt-3 inline-block text-blue-700 underline"
          href={`/track#${receipt.trackingCode}`}
        >
          پیگیری درخواست
        </Link>
      </section>
    );
  }
  return (
    <form
      className="mt-6 space-y-3 rounded-md border border-gray-200 p-4"
      dir="rtl"
      onSubmit={(event) => void submit(event)}
    >
      <h2 className="font-bold text-gray-900">درخواست سفارش</h2>
      <p className="text-xs text-gray-600">
        فروشنده شمارهٔ شما را برای هماهنگی می‌بیند. پرداخت آنلاین فعال نیست. درخواست پس از بررسی
        فروشنده تأیید یا رد می‌شود.{' '}
        <Link className="dl-under" href="/privacy" target="_blank" rel="noopener noreferrer">
          حریم خصوصی
        </Link>
      </p>
      <label className="block text-sm text-gray-700" htmlFor="order-phone">
        شماره تماس
        <input
          type="tel"
          dir="ltr"
          disabled={submitting}
          maxLength={24}
          id="order-phone"
          aria-label="شماره تماس"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputMode="tel"
          autoComplete="tel"
          className="mt-1 block w-full rounded border border-gray-300 px-3 py-2"
          required
        />
      </label>
      <label className="block text-sm text-gray-700" htmlFor="order-quantity">
        تعداد
        <input
          id="order-quantity"
          aria-label="تعداد"
          value={quantity}
          onChange={(event) => setQuantity(normalizeDigits(event.target.value))}
          disabled={submitting}
          maxLength={2}
          type="text"
          inputMode="numeric"
          className="mt-1 block w-full rounded border border-gray-300 px-3 py-2"
          required
        />
      </label>
      <p className="text-xs text-gray-600">
        تعداد مجاز ۱ تا ۹۹ است. شمارهٔ تماس فقط برای پیگیری درخواست در اختیار این فروشگاه قرار
        می‌گیرد.
      </p>
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {priceChanged ? (
        <button
          type="button"
          className="w-full rounded bg-blue-600 px-4 py-3 text-white"
          onClick={() => window.location.reload()}
        >
          مشاهدهٔ قیمت جدید
        </button>
      ) : (
        <button
          disabled={submitting || !canSubmit}
          type="submit"
          className="w-full rounded bg-blue-600 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {submitting ? 'در حال ثبت...' : key ? 'تلاش دوباره با همان درخواست' : 'ثبت درخواست سفارش'}
        </button>
      )}
    </form>
  );
}

export default OrderRequestForm;
