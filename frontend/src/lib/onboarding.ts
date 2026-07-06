import { fetchAuthApi } from './api-auth';

export interface OnboardingStatus {
  completed: boolean;
  displayName: string;
  slug: string;
  bio?: string;
}

export async function getOnboardingStatus(): Promise<OnboardingStatus> {
  return fetchAuthApi<OnboardingStatus>('/admin/merchant/onboarding');
}

export async function completeOnboarding(data: {
  displayName: string;
  slug: string;
  bio?: string;
}): Promise<{ completed: boolean; slug: string }> {
  return fetchAuthApi<{ completed: boolean; slug: string }>('/admin/merchant/onboarding', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}