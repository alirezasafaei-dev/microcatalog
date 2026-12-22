import type { Metadata } from 'next';
import '@fontsource/vazirmatn/arabic-400.css';
import '@fontsource/vazirmatn/arabic-700.css';
import '@fontsource/vazirmatn/arabic-900.css';
import './globals.css';
import './site.css';
import SiteFrame from '@/components/SiteFrame';
import Footer from '@/components/Footer';
import { brand, siteUrl, description, homeTitle } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: homeTitle + ' | ' + brand, template: '%s | ' + brand },
  description,
  icons: { icon: '/favicon.svg' },
  applicationName: brand,
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body className="antialiased">
        <SiteFrame footer={<Footer />}>{children}</SiteFrame>
      </body>
    </html>
  );
}
