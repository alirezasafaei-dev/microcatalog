import Link from 'next/link';
import { footerGroups } from '@/lib/site';
import Wordmark from './Wordmark';

export default function Footer() {
  return (
    <footer className="dl-footer">
      <div className="dl-container">
        <div className="dl-footer-nav">
          <div>
            <Wordmark />
            <p>یک لینک برای معرفی محصولات و دریافت مستقیم درخواست‌های سفارش.</p>
          </div>
          {footerGroups.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              {links.map(([href, label]) => (
                <Link key={href} href={href} prefetch={false}>
                  {label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="dl-footnote">
          <span>
            {process.env.NEXT_PUBLIC_DOKANLINK_PUBLIC_SIGNUP === 'true'
              ? 'ثبت‌نام فروشندگان با شماره موبایل. پرداخت آنلاین فعال نیست.'
              : 'ورود فروشندگان دعوتی است. پرداخت آنلاین فعال نیست.'}
          </span>
          <span lang="en" dir="ltr">
            DokanLink.ir
          </span>
        </div>
      </div>
    </footer>
  );
}
