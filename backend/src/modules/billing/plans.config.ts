export type PlanCode = 'free' | 'basic' | 'pro';

export type PlanConfig = {
  code: PlanCode;
  name: string;
  priceMonthlyToman: number;
  productLimit: number | null;
  storageLimitMb: number;
  teamLimit: number | null;
  description: string;
};

export const PLANS: Record<PlanCode, PlanConfig> = {
  free: {
    code: 'free',
    name: 'رایگان',
    priceMonthlyToman: 0,
    productLimit: 5,
    storageLimitMb: 50,
    teamLimit: 1,
    description: 'شروع رایگان — مناسب تست و فروشگاه‌های کوچک',
  },
  basic: {
    code: 'basic',
    name: 'پایه',
    priceMonthlyToman: 199_000,
    productLimit: 50,
    storageLimitMb: 500,
    teamLimit: 2,
    description: 'برای فروشگاه‌های در حال رشد',
  },
  pro: {
    code: 'pro',
    name: 'حرفه‌ای',
    priceMonthlyToman: 499_000,
    productLimit: null,
    storageLimitMb: 5120,
    teamLimit: 5,
    description: 'نامحدود محصول — برای فروشگاه‌های حرفه‌ای',
  },
};

export const DEFAULT_PLAN_CODE: PlanCode = 'free';

export function isPaidPlan(code: string): boolean {
  return code !== 'free';
}

export function normalizePlanCode(code: string | null | undefined): PlanCode {
  if (!code) return DEFAULT_PLAN_CODE;
  const normalized = code.toLowerCase() as PlanCode;
  return normalized in PLANS ? normalized : DEFAULT_PLAN_CODE;
}

export function formatPriceToman(price: number): string {
  if (price === 0) return 'رایگان';
  return `${new Intl.NumberFormat('fa-IR').format(price)} تومان`;
}