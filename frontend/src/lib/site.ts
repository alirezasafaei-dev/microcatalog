import type { Metadata } from 'next';

export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://dokanlink.ir');
export const brand = 'دکان‌لینک';
export const homeTitle = 'ویترین آنلاین برای فروش مستقیم';
export const description =
  'محصولات‌تان را در یک ویترین فارسی معرفی کنید، لینک فروشگاه را به اشتراک بگذارید و درخواست‌های سفارش را از پنل فروشنده پاسخ دهید.';

export const publicPages = {
  '/': [homeTitle, description],
  '/showcase': [
    'نمونه ویترین سفال‌خانه',
    'نمونهٔ قابل مرور ویترین دکان‌لینک را ببینید و بین ظرف‌های سفالی جست‌وجو کنید. این مجموعه برای آشنایی با ویترین است و سفارش نمی‌پذیرد.',
  ],
  '/how-it-works': [
    'دکان‌لینک چطور کار می‌کند؟',
    'از ساخت ویترین و ارسال لینک تا ثبت درخواست، پاسخ فروشنده و پیگیری بدون ساخت حساب.',
  ],
  '/guide': [
    'راهنمای شروع',
    'مراحل ورود با دعوت، تنظیم ویترین، ثبت محصول و عکس، انتشار و رسیدگی به درخواست‌های سفارش در دکان‌لینک.',
  ],
  '/pricing': [
    'تعرفه‌ها و ظرفیت ویترین',
    'محدودیت تعداد محصول و فضای هر طرح دکان‌لینک را مقایسه کنید. دسترسی دعوتی است و خرید آنلاین طرح فعال نیست.',
  ],
  '/faq': [
    'پرسش‌های متداول',
    'پاسخ به پرسش‌های خریداران و فروشندگان دربارهٔ لینک ویترین، ورود دعوتی، ثبت سفارش، پیگیری و پرداخت.',
  ],
  '/support': [
    'راهنمای پشتیبانی',
    'راه‌حل‌های ورود، انتشار کالا، نمایش عکس و پیگیری درخواست‌های سفارش را بخوانید یا پیام پشتیبانی خود را پیگیری کنید.',
  ],
  '/contact': [
    'تماس با دکان‌لینک',
    'برای مشکل فنی یا پرسش خود در دکان‌لینک پیام بگذارید و با کد خصوصی پاسخ را پیگیری کنید.',
  ],
  '/about': [
    'دربارهٔ دکان‌لینک',
    'آشنایی با ابزار فارسی ساخت ویترین و دریافت مستقیم درخواست سفارش برای فروشندگان کوچک.',
  ],
  '/privacy': [
    'حریم خصوصی',
    'نحوهٔ استفاده از اطلاعات فروشنده و خریدار، کدهای پیگیری، پیامک ورود و روش درخواست بررسی یا اصلاح اطلاعات.',
  ],
  '/terms': [
    'شرایط استفاده',
    'شرایط انتشار محصول، ثبت و بررسی درخواست سفارش و مسئولیت فروشنده و خریدار در دکان‌لینک.',
  ],
} as const;

export const noIndex: Metadata = { robots: { index: false, follow: false } };

export function pageMetadata(path: keyof typeof publicPages): Metadata {
  const [title, summary] = publicPages[path];
  return publicMetadata(path, title, summary);
}

export function publicMetadata(
  path: string,
  title: string,
  summary: string,
  image = '/showcase/pitcher.webp',
): Metadata {
  const url = new URL(path, siteUrl);
  const fullTitle = title + ' | ' + brand;
  const images = [{ url: new URL(image, siteUrl), alt: title }];
  return {
    title: { absolute: fullTitle },
    description: summary,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      siteName: brand,
      locale: 'fa_IR',
      title: fullTitle,
      description: summary,
      url,
      images,
    },
    twitter: { card: 'summary_large_image', title: fullTitle, description: summary, images },
  };
}

export const headerLinks = [
  ['/showcase', 'نمونه ویترین'],
  ['/how-it-works', 'نحوهٔ کار'],
  ['/pricing', 'تعرفه‌ها'],
  ['/guide', 'راهنمای شروع'],
  ['/support', 'پشتیبانی'],
] as const;

export const footerGroups = [
  ['محصول', [...headerLinks.slice(0, 3), ['/admin/login', 'ورود فروشنده']]],
  [
    'راهنما و پشتیبانی',
    [
      ['/guide', 'راهنمای شروع'],
      ['/faq', 'پرسش‌های متداول'],
      ['/support', 'پشتیبانی'],
      ['/track', 'پیگیری درخواست'],
    ],
  ],
  [
    'دکان‌لینک',
    [
      ['/about', 'دربارهٔ ما'],
      ['/contact', 'تماس با ما'],
      ['/privacy', 'حریم خصوصی'],
      ['/terms', 'شرایط استفاده'],
    ],
  ],
] as const;
