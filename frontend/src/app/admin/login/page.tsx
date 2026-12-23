'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AuthForm from '@/components/AuthForm';
import { getOnboardingStatus } from '@/lib/onboarding';

export default function AdminLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');

  const handleSuccess = async () => {
    try {
      const status = await getOnboardingStatus();
      if (!status.completed) {
        router.push('/admin/onboarding');
        return;
      }
    } catch {
      router.push('/admin/onboarding');
      return;
    }

    if (
      redirect &&
      /^\/admin(?:\/[a-zA-Z0-9_-]+)*$/.test(redirect) &&
      redirect !== '/admin/login'
    ) {
      router.push(redirect);
      return;
    }
    router.push('/admin');
  };

  return (
    <main className="dl-auth">
      <AuthForm
        title="ورود فروشنده"
        allowRegistration={process.env.NEXT_PUBLIC_DOKANLINK_PUBLIC_SIGNUP === 'true'}
        initialRegistration={searchParams.get('signup') === '1'}
        subtitle={
          process.env.NEXT_PUBLIC_DOKANLINK_PUBLIC_SIGNUP === 'true'
            ? 'با شمارهٔ موبایل وارد شوید یا فروشگاه جدید بسازید.'
            : 'ورود دعوتی است. در این مرحله فقط شمارهٔ مالک فعال است.'
        }
        footer={
          <Link href="/support" className="dl-under">
            برای ورود کمک می‌خواهم
          </Link>
        }
        onSuccess={() => {
          void handleSuccess();
        }}
      />
    </main>
  );
}
