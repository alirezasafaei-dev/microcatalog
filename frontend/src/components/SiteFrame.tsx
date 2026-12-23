'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { headerLinks } from '@/lib/site';
import Wordmark from './Wordmark';
import SiteIcon from './SiteIcon';

export default function SiteFrame({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const closeOutside = (event: Event) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [open]);

  if (/^\/(admin|platform)(\/|$)/.test(pathname) && pathname !== '/admin/login') {
    return <div className="dl-console">{children}</div>;
  }
  return (
    <div className="dl-frame">
      <a className="dl-skip" href="#main-content">
        رفتن به محتوای اصلی
      </a>
      <header className="dl-header" ref={header}>
        <div className="dl-container dl-nav">
          <Wordmark />
          <button
            ref={toggle}
            type="button"
            className="dl-menu"
            aria-label={open ? 'بستن فهرست' : 'باز کردن فهرست'}
            aria-controls="primary-nav"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <SiteIcon name={open ? 'close' : 'menu'} />
          </button>
          <nav
            id="primary-nav"
            aria-label="فهرست اصلی"
            data-open={open}
            onClick={() => setOpen(false)}
          >
            {headerLinks.map(([href, label]) => (
              <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
                {label}
              </Link>
            ))}
            <Link className="dl-mobile-track" href="/track">
              پیگیری سفارش
            </Link>
          </nav>
          <div className="dl-actions">
            <Link className="dl-track-link" href="/track">
              <SiteIcon name="orders" size={18} /> پیگیری سفارش
            </Link>
            <Link className="dl-btn dl-login" href="/admin/login" prefetch={false}>
              <SiteIcon name="person" size={18} />
              ورود فروشنده
            </Link>
          </div>
        </div>
      </header>
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
      {footer}
    </div>
  );
}
