import { fetchApi } from './api';
import { fetchAuthApi } from './api-auth';

export interface PublicPlan {
  code: string;
  name: string;
  priceMonthlyToman: number;
  productLimit: number | null;
  storageLimitMb: number;
  description: string;
  formattedPrice: string;
  launchEndsAt?: string;
}

export interface BillingCurrent {
  plan: {
    code: string;
    name: string;
    priceMonthlyToman: number;
    productLimit: number | null;
    storageLimitMb: number;
  };
  subscription: {
    status: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
  } | null;
  usage: {
    productCount: number;
    productLimit: number | null;
    productsRemaining: number | null;
  };
  invoices: Array<{
    id: string;
    amountToman: number;
    status: string;
    provider: string;
    planCode: string;
    planName: string;
    paidAt: string | null;
    createdAt: string;
  }>;
}

export async function getPublicPlans(): Promise<PublicPlan[]> {
  return fetchApi<PublicPlan[]>('/public/plans');
}

export async function getBillingCurrent(): Promise<BillingCurrent> {
  return fetchAuthApi<BillingCurrent>('/admin/billing/current');
}

export async function createCheckout(planCode: string): Promise<{ redirectUrl: string }> {
  return fetchAuthApi<{ redirectUrl: string }>('/admin/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({ planCode }),
  });
}
