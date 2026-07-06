'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AuthForm from '@/components/AuthForm';
import { getOnboardingStatus } from '@/lib/onboarding';

export default function SignupPage() {
  const router = useRouter();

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
    router.push('/admin');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <AuthForm
        title="شروع رایگان"
        subtitle="در کمتر از ۱۰ دقیقه فروشگاه آنلاین خود را بسازید"
        onSuccess={() => { void handleSuccess(); }}
        footer={
          <>
            قبلاً ثبت‌نام کرده‌اید؟{' '}
            <Link href="/admin/login" className="text-blue-600 hover:underline">
              ورود
            </Link>
            {' · '}
            <Link href="/pricing" className="text-blue-600 hover:underline">
              تعرفه‌ها
            </Link>
          </>
        }
      />
    </div>
  );
}