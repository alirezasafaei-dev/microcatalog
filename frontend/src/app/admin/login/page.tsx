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

    if (redirect && redirect.startsWith('/admin')) {
      router.push(redirect);
      return;
    }
    router.push('/admin');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <AuthForm
        title="ورود به پنل مدیریت"
        onSuccess={() => { void handleSuccess(); }}
        footer={
          <>
            حساب ندارید؟{' '}
            <Link href="/signup" className="text-blue-600 hover:underline">
              شروع رایگان
            </Link>
          </>
        }
      />
    </div>
  );
}