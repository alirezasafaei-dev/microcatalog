'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { answerQuestion, getInbox, supportTopics, type SupportMessage } from '@/lib/support';

function Reply({ item, onAnswered }: { item: SupportMessage; onAnswered: () => void }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || value.trim().length < 3) return;
    setError('');
    setBusy(true);
    try {
      const result = await answerQuestion(item.id, value.trim());
      if (result.answered) onAnswered();
      else throw new Error();
    } catch {
      setError('پاسخ ثبت نشد. شاید قبلاً به پیام پاسخ داده شده باشد. فهرست را تازه کنید.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="dl-panel" onSubmit={(e) => void submit(e)}>
      <h2 className="font-bold">
        {supportTopics[item.topic]} · {new Date(item.createdAt).toLocaleDateString('fa-IR')}
      </h2>
      <p className="whitespace-pre-wrap">{item.question}</p>
      <label>
        پاسخ به پیام
        <textarea
          required
          minLength={3}
          maxLength={1500}
          disabled={busy}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="dl-btn" type="submit" disabled={busy || value.trim().length < 3}>
        {busy ? 'در حال ارسال…' : 'ثبت پاسخ نهایی'}
      </button>
    </form>
  );
}
export default function Inbox() {
  const [list, setList] = useState<SupportMessage[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    setList(null);
    void getInbox()
      .then(({ items }) => {
        if (current) setList(items);
      })
      .catch(() => {
        if (current) setError('امکان نمایش صندوق نیست. دسترسی و اتصال خود را بررسی کنید.');
      });
    return () => {
      current = false;
    };
  }, [reload]);
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <h1 className="font-bold text-2xl">صندوق پشتیبانی دکان‌لینک</h1>
      <p>
        تا ۴۰ پیام بی‌پاسخ از قدیمی‌ترین نمایش داده می‌شود. هر پاسخ فقط یک بار ثبت می‌شود و با کد
        همان پیام قابل مشاهده است. اطلاعات شخصی را در پاسخ ننویسید.
      </p>
      <button
        className="dl-under"
        onClick={() => {
          setNotice('');
          setReload((x) => x + 1);
        }}
      >
        تازه‌سازی صندوق
      </button>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <div role="status">
          {notice}{' '}
          {list === null ? 'در حال بارگذاری…' : !list.length ? 'پیام بی‌پاسخی ندارید.' : ''}
        </div>
      )}
      {list?.map((item) => (
        <Reply
          key={item.id}
          item={item}
          onAnswered={() => {
            setNotice('پاسخ ثبت شد.');
            setList((items) => items?.filter((i) => i.id !== item.id) ?? null);
          }}
        />
      ))}
    </div>
  );
}
