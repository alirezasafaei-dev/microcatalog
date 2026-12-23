import { noIndex } from '@/lib/site';
import { Suspense } from 'react';
export const metadata = { ...noIndex, title: 'ورود فروشنده' };
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="dl-loading" role="status">
          در حال آماده‌سازی ورود…
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
