'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { getSession, isPlatformAdmin, logout } from '@/lib/auth';
import ToastContainer, { showToast } from '@/components/Toast';

const navItems = [
  {
    href: '/platform',
    label: 'داشبورد',
    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    exact: true,
  },
  {
    href: '/platform/merchants',
    label: 'فروشگاه‌ها',
    icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  },
  {
    href: '/platform/revenue',
    label: 'درآمد',
    icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  {
    href: '/platform/audit',
    label: 'گزارش عملیات',
    icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
  },
];

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userPhone, setUserPhone] = useState('');
  const [platformRole, setPlatformRole] = useState('');

  useEffect(() => {
    async function checkAccess() {
      try {
        const session = await getSession();
        if (!isPlatformAdmin(session.user.platformRole)) {
          router.replace('/admin');
          return;
        }
        setUserPhone(session.user.phone);
        setPlatformRole(session.user.platformRole);
        setReady(true);
      } catch {
        router.replace('/admin/login?redirect=' + encodeURIComponent(pathname));
      }
    }
    void checkAccess();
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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
          <p className="text-sm text-slate-500">در حال بارگذاری پنل پلتفرم...</p>
        </div>
      </div>
    );
  }

  const roleLabel = platformRole === 'super_admin' ? 'مدیر ارشد' : 'پشتیبانی';

  return (
    <div className="min-h-screen bg-slate-50 flex" dir="rtl">
      <ToastContainer />

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 right-0 h-screen w-64 bg-slate-900 text-white flex flex-col z-40 transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-slate-700">
          <h2 className="text-lg font-bold">پنل پلتفرم</h2>
          <p className="text-xs text-slate-400 mt-1">DokanLink</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'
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
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-700 space-y-2">
          <div className="px-3 py-2 text-xs text-slate-400">
            <div dir="ltr" className="text-slate-300 font-mono">
              {userPhone}
            </div>
            <div className="mt-1 text-indigo-300">{roleLabel}</div>
          </div>
          <Link
            href="/admin"
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 rounded-md"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M11 17l-5-5m0 0l5-5m-5 5h12"
              />
            </svg>
            پنل فروشگاه
          </Link>
          <button
            onClick={() => void handleLogout()}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-400 hover:bg-slate-800 rounded-md"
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

      <div className="flex-1 min-w-0">
        <div className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-3 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1 text-slate-600"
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
          <h2 className="text-lg font-bold text-slate-900">پنل پلتفرم</h2>
        </div>
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
