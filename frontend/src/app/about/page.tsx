import PageIntro, { TextLink } from '@/components/PageIntro';
import { pageMetadata } from '@/lib/site';

export const metadata = pageMetadata('/about');
export default function AboutPage() {
  return (
    <PageIntro
      label="دربارهٔ ما"
      title="یک ویترین برای فروش مستقیم"
      intro="دکان‌لینک برای فروشنده‌ای ساخته شده که عکس و قیمت کالاها را هر روز برای چند مشتری می‌فرستد و می‌خواهد سفارش‌ها را میان پیام‌ها گم نکند."
    >
      <div className="dl-prose">
        <section>
          <h2>از کجا شروع کردیم؟</h2>
          <p>
            هدف ما این است که فروشنده با یک نشانی ثابت، تازه‌ترین فهرست کالاهایش را نشان بدهد. مشتری
            از روی همان صفحه درخواست می‌دهد و فروشنده درخواست‌ها را در پنل خودش بررسی می‌کند.
          </p>
        </section>
        <section>
          <h2>ارتباط با فروشنده مستقیم می‌ماند</h2>
          <p>
            فروشنده دربارهٔ قیمت، موجودی، پذیرش و تحویل تصمیم می‌گیرد. دکان‌لینک درخواست و پاسخ را
            ثبت می‌کند. در این نسخه وجهی دریافت نمی‌کنیم و ارسال کالا را بر عهده نداریم.
          </p>
        </section>
        <section>
          <h2>دسترسی فعلی</h2>
          <p>
            صفحات راهنما و نمونه ویترین برای همه بازند. ورود فروشنده با تأیید شمارهٔ موبایل انجام
            می‌شود.
            {process.env.NEXT_PUBLIC_DOKANLINK_PUBLIC_SIGNUP === 'true'
              ? 'ثبت‌نام عمومی فعال است. پرداخت آنلاین فعال نیست.'
              : 'ثبت‌نام عمومی و پرداخت آنلاین هنوز فعال نشده‌اند.'}
          </p>
        </section>
      </div>
      <div className="dl-end">
        <TextLink href="/how-it-works">نحوهٔ کار</TextLink>
        <TextLink href="/contact">ارتباط با دکان‌لینک</TextLink>
      </div>
    </PageIntro>
  );
}
