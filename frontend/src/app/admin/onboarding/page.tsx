'use client';

import { useEffect, useState } from 'react';
import { siteUrl } from '@/lib/site';
import { useRouter } from 'next/navigation';
import { completeOnboarding, getOnboardingStatus } from '@/lib/onboarding';

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function OnboardingPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [slug, setSlug] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const status = await getOnboardingStatus();
        if (status.completed) {
          router.replace('/admin');
          return;
        }
        setDisplayName(status.displayName.startsWith('فروشگاه ') ? '' : status.displayName);
        setSlug(
          status.slug.startsWith('merchant-') || status.slug.startsWith('pending-')
            ? ''
            : status.slug,
        );
        setBio(status.bio ?? '');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [router]);

  useEffect(() => {
    if (!slugTouched && displayName) {
      setSlug(slugify(displayName));
    }
  }, [displayName, slugTouched]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await completeOnboarding({ displayName, slug, bio: bio || undefined });
      router.push('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ذخیره');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        در حال بارگذاری...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-lg shadow-md p-6">
        <h1 className="text-xl font-bold text-gray-900 mb-2">راه‌اندازی فروشگاه</h1>
        <p className="text-sm text-gray-600 mb-6">نام و نشانی فروشگاه خود را وارد کنید.</p>

        {error && (
          <div role="alert" className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-md">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="shop-field-0" className="block text-sm font-medium text-gray-700 mb-1">
              نام فروشگاه
            </label>
            <input
              type="text"
              id="shop-field-0"
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
              required
              minLength={2}
            />
          </div>
          <div>
            <label htmlFor="shop-field-1" className="block text-sm font-medium text-gray-700 mb-1">
              شناسهٔ لینک فروشگاه
            </label>
            <input
              type="text"
              id="shop-field-1"
              maxLength={120}
              autoCapitalize="none"
              spellCheck={false}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              dir="ltr"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 text-left"
              required
              pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
            />
            <p className="mt-2 text-sm text-gray-600">
              فقط حروف کوچک انگلیسی، عدد و خط تیره مجاز است. شماره تلفن را در نشانی ننویسید.
            </p>
            <p className="text-xs text-gray-600 mt-1 break-all" dir="ltr">
              {siteUrl.origin}/stores/{slug || 'your-store'}
            </p>
          </div>
          <div>
            <label htmlFor="shop-field-2" className="block text-sm font-medium text-gray-700 mb-1">
              معرفی کوتاه (اختیاری)
            </label>
            <textarea
              id="shop-field-2"
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'در حال ذخیره...' : 'ذخیره و ورود به پنل'}
          </button>
        </form>
      </div>
    </div>
  );
}
