import Link from 'next/link';
import { getPublicPlans, type PublicPlan } from '@/lib/billing';

function formatPrice(plan: PublicPlan): string {
  if (plan.priceMonthlyToman === 0) return 'رایگان';
  return `${new Intl.NumberFormat('fa-IR').format(plan.priceMonthlyToman)} تومان / ماه`;
}

function formatLimit(value: number | null, unit: string): string {
  if (value === null) return 'نامحدود';
  return `${new Intl.NumberFormat('fa-IR').format(value)} ${unit}`;
}

export default async function PricingPage() {
  let plans: PublicPlan[] = [];
  try {
    plans = await getPublicPlans();
  } catch {
    plans = [];
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold text-gray-900 mb-3">تعرفه‌ها</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          با پلن رایگان شروع کنید و هر زمان که نیاز داشتید ارتقا دهید. پرداخت امن با زرین‌پال.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.code}
            className={`rounded-xl border p-6 flex flex-col ${
              plan.code === 'basic'
                ? 'border-blue-500 shadow-lg ring-2 ring-blue-100'
                : 'border-gray-200 bg-white'
            }`}
          >
            <h2 className="text-xl font-bold text-gray-900">{plan.name}</h2>
            <p className="text-2xl font-semibold text-blue-600 mt-3">{formatPrice(plan)}</p>
            <p className="text-sm text-gray-600 mt-2 flex-grow">{plan.description}</p>
            <ul className="mt-6 space-y-2 text-sm text-gray-700">
              <li>محصول: {formatLimit(plan.productLimit, 'عدد')}</li>
              <li>فضای ذخیره: {formatLimit(plan.storageLimitMb, 'مگابایت')}</li>
            </ul>
            <Link
              href={plan.code === 'free' ? '/signup' : '/signup'}
              className={`mt-6 block text-center py-2 rounded-md font-medium ${
                plan.code === 'free'
                  ? 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {plan.code === 'free' ? 'شروع رایگان' : 'انتخاب پلن'}
            </Link>
          </div>
        ))}
      </div>

      <p className="text-center text-sm text-gray-500 mt-8">
        پس از ثبت‌نام، ارتقا به پلن‌های پولی از بخش{' '}
        <Link href="/admin/settings/billing" className="text-blue-600 hover:underline">
          صورتحساب
        </Link>{' '}
        در پنل مدیریت انجام می‌شود.
      </p>
    </div>
  );
}