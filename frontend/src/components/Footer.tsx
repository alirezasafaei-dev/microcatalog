import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-gray-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-8">
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">دکان‌لینک</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <Link href="/" className="hover:text-blue-600">
                  صفحه اصلی
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-blue-600">
                  پیگیری درخواست
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-blue-600">
                  درباره ما
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">فروشندگان</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <Link href="/signup" className="hover:text-blue-600">
                  ورود اعضای دعوت‌شده
                </Link>
              </li>
                {process.env.NEXT_PUBLIC_BILLING_CHECKOUT_ENABLED !== 'false' && (
                <li><Link href="/pricing" className="hover:text-blue-600">تعرفه‌ها</Link></li>
              )}
              <li>
                <Link href="/admin/login" className="hover:text-blue-600">
                  ورود فروشندگان
                </Link>
              </li>
              <li>
                <Link href="/admin/products/new" className="hover:text-blue-600">
                  افزودن محصول
                </Link>
              </li>
              <li>
                <Link href="/admin/profile" className="hover:text-blue-600">
                  پروفایل فروشگاه
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">جستجو</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <Link href="/search" className="hover:text-blue-600">
                  جستجوی محصولات
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-gray-200 text-center text-sm text-gray-500">
          <p>دکان‌لینک — پلتفرم کاتالوگ آنلاین محصولات</p>
        </div>
      </div>
    </footer>
  );
}
