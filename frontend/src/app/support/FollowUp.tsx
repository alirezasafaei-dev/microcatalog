'use client';
import { useState, type FormEvent } from 'react';
import { lookupAnswer, type SupportStatus } from '@/lib/support';

export default function FollowUp() {
  const [code, setCode] = useState('');
  const [answer, setAnswer] = useState<SupportStatus | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const track = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const receipt = code.trim().toLowerCase();
    setError('');
    setAnswer(null);
    if (!/^[a-f0-9]{32}$/.test(receipt)) {
      setError('کد پشتیبانی باید ۳۲ نویسه باشد.');
      return;
    }
    setPending(true);
    try {
      setAnswer(await lookupAnswer(receipt));
    } catch {
      setError('پاسخ پیدا نشد یا قابل دریافت نیست. کد پشتیبانی و زمان ثبت را بررسی کنید.');
    } finally {
      setPending(false);
    }
  };
  return (
    <form className="dl-panel" onSubmit={(e) => void track(e)}>
      <h2>پیگیری پیام پشتیبانی</h2>
      <label>
        کد پشتیبانی
        <input
          dir="ltr"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={code}
          disabled={pending}
          onChange={(e) => {
            setCode(e.target.value);
            setError('');
            setAnswer(null);
          }}
        />
      </label>
      <button className="dl-btn" type="submit" disabled={pending}>
        {pending ? 'در حال بررسی…' : 'دیدن پاسخ'}
      </button>
      {error && <p role="alert">{error}</p>}
      {answer && (
        <div className="dl-note whitespace-pre-wrap" role="status">
          {answer.reply || 'پیام ثبت شده و در انتظار پاسخ است.'}
        </div>
      )}
    </form>
  );
}
