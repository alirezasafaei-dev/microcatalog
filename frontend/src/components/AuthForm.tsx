'use client';

import { type FormEvent, useState } from 'react';
import { requestOtp, verifyOtp } from '@/lib/auth';

type Step = 'phone' | 'otp';

interface AuthFormProps {
  title: string;
  subtitle?: string;
  onSuccess: () => void;
  footer?: React.ReactNode;
  allowRegistration?: boolean;
  initialRegistration?: boolean;
}

export default function AuthForm({
  title,
  subtitle,
  onSuccess,
  footer,
  allowRegistration = false,
  initialRegistration = false,
}: AuthFormProps) {
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [register, setRegister] = useState(allowRegistration && initialRegistration);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (loading || !phone.trim() || (register && !acceptedTerms)) return;
    setLoading(true);
    setError('');
    try {
      const response = register
        ? await requestOtp(phone, { register: true, acceptedTerms })
        : await requestOtp(phone);
      if (!response.success) throw new Error();
      setStep('otp');
    } catch {
      setError('ارسال کد انجام نشد. شماره و اتصال را بررسی کنید و کمی بعد دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (loading || !otp.trim()) return;
    setError('');
    setLoading(true);
    try {
      await verifyOtp(phone, otp);
      onSuccess();
    } catch {
      setError('شماره یا کد ورود معتبر نیست یا دسترسی فعال ندارید.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm bg-white rounded-lg shadow-md p-6">
      <h1 className="text-xl font-bold text-center text-gray-900 mb-2">{title}</h1>
      {subtitle && <p className="text-sm text-center text-gray-600 mb-6">{subtitle}</p>}

      {allowRegistration && step === 'phone' && (
        <button
          type="button"
          className="mb-4 w-full rounded border border-blue-200 p-2 text-blue-700"
          onClick={() => {
            setRegister(!register);
            setAcceptedTerms(false);
            setError('');
          }}
        >
          {register ? 'قبلاً حساب دارم' : 'ساخت فروشگاه جدید'}
        </button>
      )}
      {error && (
        <div role="alert" className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-md">
          {error}
        </div>
      )}

      {step === 'phone' ? (
        <form key="phone" onSubmit={(e) => void handleRequestOtp(e)} className="space-y-4">
          <div>
            <label htmlFor="member-phone" className="block text-sm font-medium text-gray-700 mb-1">
              شماره موبایل
            </label>
            <input
              id="member-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09…"
              dir="ltr"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-left"
              required
            />
          </div>
          <p className="text-sm text-gray-600">
            کد ورود با پیامک ارسال می‌شود و پنج دقیقه اعتبار دارد.
          </p>
          {register && (
            <label className="flex gap-2 items-start text-sm text-gray-700">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
                required
              />
              <span>
                <a href="/terms" target="_blank" rel="noreferrer" className="underline">
                  شرایط استفاده
                </a>{' '}
                و{' '}
                <a href="/privacy" target="_blank" rel="noreferrer" className="underline">
                  حریم خصوصی
                </a>{' '}
                را خوانده‌ام و می‌پذیرم.
              </span>
            </label>
          )}
          <button
            type="submit"
            disabled={loading || !phone.trim() || (register && !acceptedTerms)}
            className="w-full py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'در حال ارسال…' : 'ارسال کد ورود'}
          </button>
          <button
            type="button"
            disabled={loading || !phone.trim()}
            onClick={(event) => {
              event.preventDefault();
              setError('');
              setStep('otp');
            }}
            className="w-full py-2 text-sm text-gray-600 hover:text-gray-900"
          >
            کد ورود دارم
          </button>
        </form>
      ) : (
        <form
          key="otp"
          onSubmit={(e) => {
            void handleVerifyOtp(e);
          }}
          className="space-y-4"
        >
          <div>
            <p className="mb-3 text-sm text-gray-600">
              کد شش‌رقمی پیامک را اینجا وارد کنید. کد را با کسی به اشتراک نگذارید.
            </p>
            <label htmlFor="member-otp" className="block text-sm font-medium text-gray-700 mb-1">
              کد تأیید
            </label>
            <input
              type="password"
              id="member-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="کد شش‌رقمی"
              dir="ltr"
              maxLength={6}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-left tracking-widest"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'در حال تایید...' : 'تأیید و ادامه'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={(event) => {
              event.preventDefault();
              setStep('phone');
              setOtp('');
              setError('');
            }}
            className="w-full py-2 text-sm text-gray-600 hover:text-gray-900"
          >
            تغییر شماره موبایل
          </button>
        </form>
      )}

      {footer && <div className="mt-6 text-center text-sm text-gray-600">{footer}</div>}
    </div>
  );
}
