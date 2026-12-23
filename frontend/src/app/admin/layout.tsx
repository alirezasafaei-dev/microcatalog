'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { isAuthenticated, logout, getSession, isPlatformAdmin } from '@/lib/auth';
import { supportAccess } from '@/lib/support';
import ToastContainer, { showToast } from '@/components/Toast';
import PendingOrdersBadge from '@/components/PendingOrdersBadge';

const navItems = [
  {
    href: '/admin',
    label: 'داشبورد',
    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    exact: true,
  },
  {
    href: '/admin/products',
    label: 'محصولات',
    icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
  },
  {
    href: '/admin/orders',
    label: 'درخواست‌ها',
    icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a3 3 0 016 0M9 5a3 3 0 006 0m-6 9h6m-6 4h6',
  },
  {
    href: '/admin/categories',
    label: 'دسته‌بندی‌ها',
    icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
  },
  {
    href: '/admin/profile',
    label: 'پروفایل',
    icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  },
  {
    href: '/admin/settings/billing',
    label: 'صورتحساب',
    icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  },
  {
    href: '/admin/settings/team',
    label: 'تیم',
    icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
  },
  {
    href: '/admin/settings/domains',
    label: 'دامنه',
    icon: 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9',
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [hasInbox, setHasInbox] = useState(false);
  const [showPlatformLink, setShowPlatformLink] = useState(false);

  useEffect(() => {
    if (pathname === '/admin/login' || pathname === '/admin/onboarding') {
      setReady(true);
      return;
    }
    if (!isAuthenticated()) {
      router.replace('/admin/login');
    } else {
      void supportAccess()
        .then(({ enabled }) => setHasInbox(enabled))
        .catch(() => setHasInbox(false));
      void getSession()
        .then((s) => setShowPlatformLink(isPlatformAdmin(s.user.platformRole)))
        .catch(() => setShowPlatformLink(false));
      setReady(true);
    }
  }, [pathname, router]);

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/admin/login');
    } catch {
      showToast('error', 'خروج کامل نشد. اتصال را بررسی کنید و دوباره خروج را بزنید.');
    }
  };

  if (!ready) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">در حال بارگذاری...</div>
      </div>
    );
  }

  if (pathname === '/admin/login' || pathname === '/admin/onboarding') {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex" dir="rtl">
      <ToastContainer />

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 right-0 h-screen w-64 bg-white border-l border-gray-200 flex flex-col z-40 transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">پنل دکان‌لینک</h2>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-gray-500 hover:text-gray-700"
            aria-label="بستن منو"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
        <nav aria-label="منوی پنل فروشنده" className="flex-1 p-4 space-y-1">
          {navItems
            .filter(
              (item) =>
                process.env.NEXT_PUBLIC_OWNER_ONLY_LAUNCH !== 'true' ||
                !['/admin/settings/team', '/admin/settings/domains'].includes(item.href),
            )
            .map((item) => {
              const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium ${
                    isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <svg
                    className="w-5 h-5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d={item.icon}
                    />
                  </svg>
                  {item.label}
                  {item.href === '/admin/orders' && <PendingOrdersBadge />}
                </Link>
              );
            })}
          {hasInbox && (
            <Link
              href="/admin/support"
              onClick={() => setSidebarOpen(false)}
              className="block rounded-md px-3 py-3 text-sm text-gray-800 hover:bg-gray-100"
            >
              صندوق پشتیبانی
            </Link>
          )}
          <Link href="/guide" className="block px-3 py-3 text-sm text-gray-700 hover:bg-gray-100">
            راهنمای شروع
          </Link>
        </nav>
        <div className="p-4 border-t border-gray-200 space-y-1">
          {showPlatformLink ? (
            <Link
              href="/platform"
              className="w-full flex items-center gap-3 px-3 py-2 text-sm text-indigo-600 hover:bg-indigo-50 rounded-md"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
              پنل پلتفرم
            </Link>
          ) : null}
          <button
            onClick={() => {
              void handleLogout();
            }}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-md"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
            خروج
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        {/* Mobile header */}
        <div className="sticky top-0 z-20 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1 text-gray-600 hover:text-gray-900"
            aria-label="باز کردن منو"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
          <h2 className="text-lg font-bold text-gray-900">پنل دکان‌لینک</h2>
        </div>

        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
