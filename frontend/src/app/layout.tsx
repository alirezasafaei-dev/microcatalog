// path: frontend/src/app/layout.tsx
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'کاتالوگ محصولات | MicroCatalog',
  description: 'کاتالوگ آنلاین محصولات — مشاهده و خرید آسان',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body className="antialiased">{children}</body>
    </html>
  );
}
