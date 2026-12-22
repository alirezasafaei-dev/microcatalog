'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

const ROUTE_LABELS: Record<string, string> = {
  '': 'خانه',
  categories: 'دسته‌بندی‌ها',
  products: 'محصولات',
  stores: 'فروشگاه‌ها',
  about: 'درباره ما',
  search: 'جستجو',
  admin: 'مدیریت',
  new: 'جدید',
};

export default function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length === 0) return null;

  const items: BreadcrumbItem[] = [{ label: 'خانه', href: '/' }];

  segments.forEach((segment, i) => {
    if ((segments[0] === 'categories' || segments[0] === 'products') && i === 0) return;
    if (segments[0] === 'stores' && (i === 0 || (i === 2 && segment === 'products'))) return;
    const href = '/' + segments.slice(0, i + 1).join('/');
    const isLast = i === segments.length - 1;
    let label = ROUTE_LABELS[segment] || segment;
    try {
      label = decodeURIComponent(label);
    } catch {
      label = 'صفحه';
    }

    if (isLast) {
      items.push({ label });
    } else {
      items.push({ label, href });
    }
  });

  return (
    <nav aria-label="مسیر صفحه" className="mb-4">
      <ol className="flex items-center gap-1 text-sm text-gray-500 flex-wrap break-all">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span className="text-gray-300">/</span>}
            {item.href ? (
              <Link href={item.href} className="hover:text-blue-600 transition-colors">
                {item.label}
              </Link>
            ) : (
              <span className="text-gray-900 font-medium">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
