import Link from 'next/link';
import { pageMetadata } from '@/lib/site';
import PageIntro, { TextLink } from '@/components/PageIntro';
import SiteIcon from '@/components/SiteIcon';
import FollowUp from './FollowUp';

export const metadata = pageMetadata('/support');
export default function Support() {
  return (
    <PageIntro
      label="مرکز پشتیبانی"
      title="چطور می‌توانیم کمک کنیم؟"
      intro="راهنمای مربوط به مشکل خود را انتخاب کنید. اگر جواب نگرفتید می‌توانید پیام بگذارید و با کد خصوصی پاسخ را همین‌جا ببینید."
      wide
    >
      <div className="dl-boxes">
        <section className="dl-box">
          <span className="dl-icon">
            <SiteIcon name="person" />
          </span>
          <h2>ورود به پنل</h2>
          <p>
            {process.env.NEXT_PUBLIC_DOKANLINK_PUBLIC_SIGNUP === 'true'
              ? 'برای ورود یا ساخت فروشگاه جدید شماره موبایل خود را وارد کنید.'
              : 'ورود فقط برای شمارهٔ دعوت‌شدهٔ مالک باز است.'}{' '}
            اگر کد معتبر دارید، «کد ورود دارم» را انتخاب کنید. در صورت نرسیدن پیامک، یک دقیقه صبر
            کنید و شماره را بررسی کنید.
          </p>
          <TextLink href="/admin/login">ورود فروشنده</TextLink>
        </section>
        <section className="dl-box">
          <span className="dl-icon">
            <SiteIcon name="store" />
          </span>
          <h2>کالا و تصویر</h2>
          <p>
            در «محصولات» وضعیت انتشار را بررسی کنید. اگر بارگذاری ناموفق بود، یک عکس با حجم کمتر از
            ۱۰ مگابایت انتخاب کنید و پیش‌نمایش آن را در ویرایش محصول ببینید.
          </p>
          <TextLink href="/guide">راهنمای انتشار</TextLink>
        </section>
        <section className="dl-box">
          <span className="dl-icon">
            <SiteIcon name="orders" />
          </span>
          <h2>پیگیری سفارش</h2>
          <p>
            کد روی رسید خرید را در مسیر پیگیری سفارش وارد کنید. برای زمان ارسال، بازگشت کالا یا
            تغییر تعداد، با خود فروشنده هماهنگ کنید.
          </p>
          <TextLink href="/track">وضعیت سفارش</TextLink>
        </section>
      </div>
      <div className="dl-split mt-12" id="follow-up">
        <div>
          <h2>هنوز به کمک نیاز دارید؟</h2>
          <p>
            موضوع و شرح مشکل را بدون اطلاعات شخصی بفرستید. پاسخ در همین صفحه و تا ۳۰ روز پس از ثبت
            پیام قابل پیگیری است.
          </p>
          <div className="dl-end">
            <Link href="/contact" className="dl-btn">
              ارسال پیام
            </Link>
            <TextLink href="/faq">پرسش‌های متداول</TextLink>
          </div>
        </div>
        <FollowUp />
      </div>
    </PageIntro>
  );
}
