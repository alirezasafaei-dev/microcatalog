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
        title="ورود اعضای دعوت‌شده"
        subtitle="ثبت‌نام عمومی در پایلوت فعال نیست. اگر دعوت شده‌اید با همان شماره وارد شوید."
        onSuccess={() => { void handleSuccess(); }}
        footer={
          <>
            عضو دعوت‌شده هستید؟{' '}
            <Link href="/admin/login" className="text-blue-600 hover:underline">
              ورود
            </Link>
          </>
        }
      />
    </div>
  );
}
