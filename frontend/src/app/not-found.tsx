import Link from 'next/link';
import { noIndex } from '@/lib/site';

export const metadata = { ...noIndex, title: 'صفحه پیدا نشد' };
export default function NotFoundPage() {
  return (
    <main className="dl-centered">
      <div className="dl-kicker">خطای ۴۰۴</div>
      <h1>این صفحه پیدا نشد</h1>
      <p>
        نشانی را بررسی کنید. اگر دنبال کالایی هستید، ممکن است فروشنده آن را از ویترین برداشته باشد.
      </p>
      <div className="dl-buttons">
        <Link className="dl-btn" href="/">
          بازگشت به خانه
        </Link>
        <Link className="dl-btn dl-outline" href="/track">
          پیگیری سفارش
        </Link>
      </div>
    </main>
  );
}
