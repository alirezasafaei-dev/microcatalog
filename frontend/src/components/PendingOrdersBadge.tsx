'use client';

import { useEffect, useState } from 'react';
import { getPendingOrderCount } from '@/lib/orders';

export default function PendingOrdersBadge() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let disposed = false;
    let inFlight = false;
    async function load() {
      if (disposed || inFlight || document.visibilityState === 'hidden') return;
      inFlight = true;
      try {
        const next = await getPendingOrderCount();
        if (!disposed) setCount(next);
      } catch {
        if (!disposed) setCount(null);
      } finally {
        inFlight = false;
      }
    }
    function refresh() {
      void load();
    }
    refresh();
    const timer = window.setInterval(refresh, 45000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('dokanlink:orders-updated', refresh);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('dokanlink:orders-updated', refresh);
    };
  }, []);
  if (count === null || count === 0) return null;
  return (
    <span
      role="status"
      aria-label={count.toLocaleString('fa-IR') + ' درخواست در انتظار بررسی'}
      className="rounded-full bg-red-700 text-white text-xs px-2 py-1 font-bold"
    >
      {count.toLocaleString('fa-IR')}
    </span>
  );
}
