import type { Metadata } from 'next';
import '@fontsource/vazirmatn/arabic-400.css';
import '@fontsource/vazirmatn/arabic-700.css';
import './globals.css';
import Footer from '@/components/Footer';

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
      </head>
      <body className="antialiased min-h-screen flex flex-col">
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
