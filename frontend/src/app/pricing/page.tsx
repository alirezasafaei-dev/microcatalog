import PageIntro, { TextLink } from '@/components/PageIntro';
import { getPublicPlans, type PublicPlan } from '@/lib/billing';
import { pageMetadata } from '@/lib/site';
import SiteIcon from '@/components/SiteIcon';

export const metadata = pageMetadata('/pricing');
export const dynamic = 'force-dynamic';

function formatPrice(plan: PublicPlan) {
  return plan.priceMonthlyToman === 0
    ? 'رایگان'
    : plan.priceMonthlyToman.toLocaleString('fa-IR') + ' تومان در ماه';
}

export default async function PricingPage() {
  let plans: PublicPlan[] = [];
  try {
    plans = await getPublicPlans();
  } catch {
    // Do not display hard-coded or stale offers when the plan service is unavailable.
  }
  const launch = plans.find((plan) => plan.code === 'launch' && plan.launchEndsAt);
  return (
    <PageIntro
      label="تعرفه‌ها"
      title="ظرفیت هر ویترین"
      wide
      intro="تعداد محصولات و فضای تصاویر هر طرح را بررسی کنید."
    >
      <div className="dl-note">
        {launch && launch.launchEndsAt ? (
          <p>
            تمام امکانات فعلی برای همهٔ فروشندگان رایگان است. پایان دوره:{' '}
            {new Intl.DateTimeFormat('fa-IR', {
              dateStyle: 'long',
              timeZone: 'Asia/Tehran',
            }).format(new Date(launch.launchEndsAt))}{' '}
            (به وقت ایران). بعد از پایان دوره هیچ پرداخت خودکاری انجام نمی‌شود.
          </p>
        ) : (
          <p>این تعرفه‌ها برای اطلاع از ظرفیت طرح‌هاست؛ خرید و ارتقای آنلاین فعلاً غیرفعال است.</p>
        )}
        برای دیدن نمونه ویترین یا پیگیری سفارش هزینه‌ای نمی‌پردازید.
      </div>
      {plans.length ? (
        <div className="dl-boxes">
          {plans.map((plan) => (
            <section key={plan.code} className="dl-box">
              <h2>طرح {plan.name}</h2>
              <strong>{formatPrice(plan)}</strong>
              <ul>
                <li>
                  <SiteIcon name="tick" />
                  {plan.productLimit === null
                    ? 'تعداد محصول نامحدود'
                    : 'تا ' + plan.productLimit.toLocaleString('fa-IR') + ' محصول'}
                </li>
                <li>
                  <SiteIcon name="tick" />
                  {plan.storageLimitMb.toLocaleString('fa-IR')} مگابایت فضا
                </li>
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="dl-end" role="status">
          دریافت تعرفه‌ها فعلاً ممکن نیست. <a href="/pricing">تلاش مجدد</a>
        </p>
      )}
      <div className="dl-end">
        <TextLink href="/showcase">مشاهدهٔ نمونه ویترین</TextLink>
        <TextLink href="/faq">پرسش‌های متداول</TextLink>
      </div>
    </PageIntro>
  );
}
