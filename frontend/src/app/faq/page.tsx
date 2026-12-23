import PageIntro, { TextLink } from '@/components/PageIntro';
import SiteFaq from '@/components/SiteFaq';
import { pageMetadata } from '@/lib/site';

export const metadata = pageMetadata('/faq');
export default function FAQ() {
  return (
    <PageIntro
      label="راهنمای خریدار و فروشنده"
      title="پرسش‌های متداول"
      intro="پیش از ورود، ثبت درخواست یا پیگیری سفارش، پاسخ پرسش‌های رایج را اینجا بخوانید."
    >
      <SiteFaq />
      <div className="dl-end">
        <TextLink href="/support">راهنمای رفع مشکل</TextLink>
        <TextLink href="/contact">پرسش دیگری دارم</TextLink>
      </div>
    </PageIntro>
  );
}
