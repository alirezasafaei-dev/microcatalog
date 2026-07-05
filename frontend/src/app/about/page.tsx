import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'درباره ما',
  description: 'میکروکتالوگ — پلتفرم کاتالوگ آنلاین محصولات برای فروشندگان و خریداران',
};

export default function AboutPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">درباره میکروکتالوگ</h1>

      <div className="prose prose-gray max-w-none space-y-6">
        <p className="text-lg text-gray-700">
          میکروکتالوگ یک پلتفرم کاتالوگ آنلاین محصولات است که به فروشندگان امکان می‌دهد محصولات خود
          را به صورت حرفه‌ای به نمایش بگذارند و خریداران بتوانند به راحتی محصولات مورد نظر خود را
          جستجو و مقایسه کنند.
        </p>

        <h2 className="text-xl font-semibold text-gray-900">ویژگی‌ها</h2>
        <ul className="list-disc list-inside text-gray-700 space-y-2">
          <li>ایجاد و مدیریت فروشگاه اختصاصی</li>
          <li>آپلود و مدیریت تصاویر محصولات</li>
          <li>دسته‌بندی و فیلتر محصولات</li>
          <li>جستجوی پیشرفته</li>
          <li>پشتیبانی از زبان فارسی و راست به چپ</li>
          <li>طراحی واکنش‌گرا برای تمام دستگاه‌ها</li>
        </ul>

        <h2 className="text-xl font-semibold text-gray-900">تکنولوژی‌ها</h2>
        <p className="text-gray-700">
          میکروکتالوگ با استفاده از جدیدترین تکنولوژی‌ها ساخته شده است:
        </p>
        <ul className="list-disc list-inside text-gray-700 space-y-2">
          <li>بک‌اند: NestJS با PostgreSQL</li>
          <li>فرانت‌اند: Next.js با Tailwind CSS</li>
          <li>ORM: Drizzle</li>
          <li>احراز هویت: OTP (رمز یکبار مصرف)</li>
        </ul>
      </div>
    </div>
  );
}
