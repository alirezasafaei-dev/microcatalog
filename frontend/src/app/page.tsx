import Link from 'next/link';
import { brand, description, pageMetadata, siteUrl } from '@/lib/site';
import ShopPreview from '@/components/ShopPreview';
import SiteIcon from '@/components/SiteIcon';
import SiteFaq from '@/components/SiteFaq';
import { TextLink } from '@/components/PageIntro';
import ProductGrid from '@/components/ProductGrid';
import { collection } from '@/lib/showcase';

export const metadata = pageMetadata('/');

const benefits = [
  ['store', 'ویترین اختصاصی شما', 'عکس، قیمت و موجودی هر کالا را یک‌جا به‌روز کنید.'],
  ['link', 'یک لینک برای همه‌جا', 'آدرس ویترین را در پیام‌رسان یا صفحهٔ اجتماعی خود بگذارید.'],
  ['orders', 'سفارش‌های قابل پیگیری', 'درخواست‌ها را در پنل ببینید و هر کدام را تأیید یا رد کنید.'],
] as const;

export default function HomePage() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: brand,
    url: siteUrl.href,
    inLanguage: 'fa-IR',
    description,
  };
  return (
    <main className="dl-home">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <div className="dl-container dl-hero">
        <div className="dl-hero-copy">
          <div className="dl-kicker">ویترین آنلاین برای فروش مستقیم</div>
          <h1>
            فروشگاه شما،
            <br />
            <em>در یک لینک</em>
          </h1>
          <p>
            کالاهایتان را با عکس و قیمت بچینید، لینک ویترین را بفرستید و درخواست‌های سفارش را مستقیم
            از مشتری بگیرید.
          </p>
          <div className="dl-buttons">
            <Link className="dl-btn" href="/showcase">
              دیدن نمونه ویترین <SiteIcon name="arrow" />
            </Link>
            <Link className="dl-btn dl-outline" href="/how-it-works">
              چطور کار می‌کند؟
            </Link>
          </div>
          {process.env.NEXT_PUBLIC_DOKANLINK_PUBLIC_SIGNUP === 'true' ? (
            <>
              <Link className="dl-btn" href="/signup">
                ساخت فروشگاه رایگان <SiteIcon name="arrow" />
              </Link>
              <small>خریدار به حساب نیاز ندارد.</small>
            </>
          ) : (
            <small>ورود فروشندگان فعلاً دعوتی است. خریدار به حساب نیاز ندارد.</small>
          )}
        </div>
        <ShopPreview />
      </div>
      <section className="dl-value" aria-label="مزایای دکان‌لینک">
        <div className="dl-container dl-benefits">
          {benefits.map(([icon, title, copy]) => (
            <div key={icon}>
              <span className="dl-icon">
                <SiteIcon name={icon} size={26} />
              </span>
              <div>
                <h2>{title}</h2>
                <p>{copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="dl-container dl-section">
        <header className="dl-section-top">
          <div>
            <div className="dl-kicker">از نگاه خریدار</div>
            <h2>ویترین نمونهٔ سفال‌خانه</h2>
          </div>
          <TextLink href="/showcase">جست‌وجو در ویترین</TextLink>
        </header>
        <ProductGrid products={collection} showcase />
        <p className="dl-fine">
          این چهار کالا برای نمایش نحوهٔ کار ویترین‌اند و امکان سفارش ندارند.
        </p>
      </section>
      <section className="dl-container dl-band">
        <div>
          <div className="dl-kicker">برای فروشنده</div>
          <h2>از اولین عکس تا اولین درخواست</h2>
          <p>
            با شمارهٔ موبایل وارد شوید. راهنمای شروع، ساخت ویترین و انتشار اولین محصول را قدم‌به‌قدم
            نشان می‌دهد.
          </p>
        </div>
        <Link href="/guide" className="dl-btn">
          راهنمای شروع <SiteIcon name="arrow" />
        </Link>
      </section>
      <section className="dl-container dl-section dl-split">
        <div>
          <h2>پرسش‌های متداول</h2>
          <TextLink href="/faq">همهٔ پرسش‌ها</TextLink>
        </div>
        <SiteFaq limit={4} />
      </section>
    </main>
  );
}
