'use client';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { supportTopics, sendQuestion, type SupportTopic } from '@/lib/support';
import { ApiError } from '@/lib/api';
import CopyButton from '@/components/CopyButton';

export default function ContactForm() {
  const [topic, choose] = useState<SupportTopic>('catalog');
  const [question, write] = useState('');
  const [receipt, save] = useState('');
  const [error, warn] = useState('');
  const [pending, setPending] = useState(false);
  const intent = useRef('');
  const busy = useRef(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy.current) return;
    warn('');
    const content = question.trim();
    if (content.length < 10 || content.length > 1000) {
      warn('پیام را بین ۱۰ تا ۱۰۰۰ نویسه بنویسید.');
      return;
    }
    if (/@|(?:[0-9۰-۹٠-٩][\s-]*){6}|[a-zA-Z0-9]{24}/u.test(content)) {
      warn('شماره، نشانی ایمیل و کدها را از پیام حذف کنید.');
      return;
    }
    busy.current = true;
    setPending(true);
    try {
      // Retain a retry capability in this tab only, never in URLs or local storage.
      intent.current ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('');
      const result = await sendQuestion({ topic, question: content, receipt: intent.current });
      if (!result.accepted) throw new Error();
      save(intent.current);
      write('');
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'RATE_LIMITED')
        warn('تعداد پیام‌ها زیاد است. یک دقیقه دیگر تلاش کنید.');
      else warn('ثبت پیام تأیید نشد. برای تلاش دوباره همین پیام را بدون تغییر بفرستید.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  };
  if (receipt)
    return (
      <section className="dl-panel" role="status">
        <h2>پیام شما ثبت شد</h2>
        <p>
          کد خصوصی را اکنون ذخیره کنید. تا ۳۰ روز از زمان ثبت می‌توانید پاسخ را با این کد ببینید.
          نسخه‌ای از آن در مرورگر ذخیره نمی‌شود.
        </p>
        <code className="dl-note select-all text-center" dir="ltr">
          {receipt}
        </code>
        <CopyButton label="کپی کد پشتیبانی" value={receipt} />
        <Link href="/support#follow-up" className="dl-btn">
          پیگیری پیام
        </Link>
      </section>
    );
  return (
    <form className="dl-panel" onSubmit={(e) => void submit(e)}>
      <label>
        موضوع پیام
        <select
          disabled={pending}
          value={topic}
          onChange={(e) => {
            choose(e.target.value as SupportTopic);
            intent.current = '';
            warn('');
          }}
        >
          {Object.entries(supportTopics).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label>
        متن پیام
        <textarea
          value={question}
          onChange={(e) => {
            write(e.target.value);
            intent.current = '';
            warn('');
          }}
          disabled={pending}
          aria-describedby="contact-help"
          required
          minLength={10}
          maxLength={1000}
          placeholder="در کدام بخش با چه مشکلی روبه‌رو شدید؟"
        />
      </label>
      <p id="contact-help">
        کد ورود، کد سفارش، اطلاعات بانکی یا مشخصات تماس را ننویسید. پاسخ فقط با کد خصوصی پشتیبانی
        قابل مشاهده است. <Link href="/privacy">حریم خصوصی</Link>
      </p>
      {error && <p role="alert">{error}</p>}
      <button className="dl-btn" disabled={pending} type="submit">
        {pending ? 'در حال ارسال…' : 'ارسال پیام'}
      </button>
    </form>
  );
}
