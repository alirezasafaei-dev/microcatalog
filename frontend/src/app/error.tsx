'use client';
import Link from 'next/link';
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="dl-centered">
      <h1>صفحه بارگذاری نشد</h1>
      <p role="alert">
        اتصال خود را بررسی کنید و دوباره تلاش کنید. اگر سفارش ثبت کرده‌اید و کد دارید، از صفحهٔ
        پیگیری وضعیت آن را ببینید.
      </p>
      <div className="dl-buttons">
        <button type="button" className="dl-btn" onClick={reset}>
          تلاش مجدد
        </button>
        <Link className="dl-btn dl-outline" href="/support">
          پشتیبانی
        </Link>
      </div>
    </main>
  );
}
