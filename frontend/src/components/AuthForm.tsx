'use client';

import { useState } from 'react';
import Link from 'next/link';
import { requestOtp, verifyOtp } from '@/lib/auth';

type Step = 'phone' | 'otp';

interface AuthFormProps {
  title: string;
  subtitle?: string;
  onSuccess: () => void;
  footer?: React.ReactNode;
}

export default function AuthForm({ title, subtitle, onSuccess, footer }: AuthFormProps) {
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await requestOtp(phone);
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ارسال کد');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyOtp(phone, otp);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'کد نامعتبر است');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm bg-white rounded-lg shadow-md p-6">
      <h1 className="text-xl font-bold text-center text-gray-900 mb-2">{title}</h1>
      {subtitle && <p className="text-sm text-center text-gray-600 mb-6">{subtitle}</p>}

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-md">{error}</div>
      )}

      {step === 'phone' ? (
        <form onSubmit={(e) => { void handleRequestOtp(e); }} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">شماره موبایل</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+989123456789"
              dir="ltr"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-left"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'در حال ارسال...' : 'ارسال کد تایید'}
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => { void handleVerifyOtp(e); }} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">کد تایید</label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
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
            {loading ? 'در حال تایید...' : 'تایید و ادامه'}
          </button>
          <button
            type="button"
            onClick={() => { setStep('phone'); setOtp(''); setError(''); }}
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