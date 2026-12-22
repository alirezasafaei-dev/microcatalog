import Link from 'next/link';
import { pageMetadata } from '@/lib/site';
import PageIntro from '@/components/PageIntro';
import ContactForm from './ContactForm';

export const metadata = pageMetadata('/contact');

export default function Contact() {
  return (
    <PageIntro
      label="تماس با ما"
      title="پیام به پشتیبانی دکان‌لینک"
      intro="مشکل یا پرسش خود را اینجا بنویسید. بعد از ثبت، کد خصوصی دریافت می‌کنید. برای دیدن پاسخ با همان کد به صفحهٔ پشتیبانی برگردید."
    >
      <div className="dl-note mb-6">
        برای اطلاع از وضعیت خرید، <Link href="/track">پیگیری سفارش</Link> را باز کنید. اگر قبلاً
        پیامی فرستاده‌اید، <Link href="/support#follow-up">پاسخ پشتیبانی</Link> را ببینید.
      </div>
      <ContactForm />
    </PageIntro>
  );
}
