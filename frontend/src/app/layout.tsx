import type { Metadata } from 'next';
import '@fontsource/vazirmatn/arabic-400.css';
import '@fontsource/vazirmatn/arabic-700.css';
import './globals.css';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://dokanlink.ir'),
  title: {
    default: 'دکان‌لینک | کاتالوگ آنلاین محصولات',
    template: '%s | دکان‌لینک',
  },
  description: 'ویترین فروشگاه‌ها، ثبت درخواست سفارش و پیگیری وضعیت آن',
  keywords: ['کاتالوگ', 'محصولات', 'خرید آنلاین', 'فروشگاه', 'محصولات دیجیتال'],
  authors: [{ name: 'DokanLink' }],
  openGraph: {
    type: 'website',
    locale: 'fa_IR',
    siteName: 'دکان‌لینک',
    title: 'دکان‌لینک | کاتالوگ آنلاین محصولات',
    description: 'ویترین فروشگاه‌ها، ثبت درخواست سفارش و پیگیری وضعیت آن',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'دکان‌لینک | کاتالوگ آنلاین محصولات',
    description: 'ویترین فروشگاه‌ها، ثبت درخواست سفارش و پیگیری وضعیت آن',
  },
  robots: {
    index: true,
    follow: true,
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
