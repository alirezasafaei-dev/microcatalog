import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'میکروکتالوگ | کاتالوگ آنلاین محصولات',
    template: '%s | میکروکتالوگ',
  },
  description: 'کاتالوگ آنلاین محصولات دیجیتال — مشاهده، مقایسه و خرید آسان محصولات',
  keywords: ['کاتالوگ', 'محصولات', 'خرید آنلاین', 'فروشگاه', 'محصولات دیجیتال'],
  authors: [{ name: 'MicroCatalog' }],
  openGraph: {
    type: 'website',
    locale: 'fa_IR',
    siteName: 'میکروکتالوگ',
    title: 'میکروکتالوگ | کاتالوگ آنلاین محصولات',
    description: 'کاتالوگ آنلاین محصولات دیجیتال — مشاهده، مقایسه و خرید آسان محصولات',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'میکروکتالوگ | کاتالوگ آنلاین محصولات',
    description: 'کاتالوگ آنلاین محصولات دیجیتال — مشاهده، مقایسه و خرید آسان محصولات',
  },
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: '/',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
