'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Pagination from '@/components/Pagination';
import ConfirmDialog from '@/components/ConfirmDialog';
import {
  listMerchants,
  getMerchantDetail,
  updateMerchantStatus,
  impersonateMerchant,
  formatToman,
  type MerchantListItem,
  type MerchantDetail,
} from '@/lib/platform';
import { setSessionToken } from '@/lib/auth';
import { useRouter } from 'next/navigation';

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  active: { label: 'فعال', className: 'bg-green-100 text-green-700' },
  suspended: { label: 'معلق', className: 'bg-amber-100 text-amber-700' },
};

export default function PlatformMerchantsPage() {
  const router = useRouter();
  const [items, setItems] = useState<MerchantListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [planFilter, setPlanFilter] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<MerchantDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    type: 'suspend' | 'activate' | 'impersonate';
    merchantId: string;
    name: string;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchMerchants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listMerchants({
        page,
        limit: 20,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        planCode: planFilter || undefined,
      });
      setItems(res.items);
      setTotalPages(res.meta.totalPages);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, planFilter]);

  useEffect(() => {
    void fetchMerchants();
  }, [fetchMerchants]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, planFilter]);

  const openDetail = async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    try {
      const data = await getMerchantDetail(id);
      setDetail(data);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setSelectedId(null);
    setDetail(null);
  };

  const handleStatusChange = async () => {
    if (!confirmAction) return;
    setActionLoading(true);
    try {
      const newStatus = confirmAction.type === 'suspend' ? 'suspended' : 'active';
      await updateMerchantStatus(confirmAction.merchantId, newStatus);
      setToast(confirmAction.type === 'suspend' ? 'فروشگاه معلق شد' : 'فروشگاه فعال شد');
      setConfirmAction(null);
      await fetchMerchants();
      if (selectedId === confirmAction.merchantId) {
        await openDetail(confirmAction.merchantId);
      }
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'خطا در انجام عملیات');
    } finally {
      setActionLoading(false);
      setTimeout(() => setToast(''), 3000);
    }
  };

  const handleImpersonate = async () => {
    if (!confirmAction || confirmAction.type !== 'impersonate') return;
    setActionLoading(true);
    try {
      const result = await impersonateMerchant(confirmAction.merchantId);
      setSessionToken(result.token, result.expiresAt);
      setConfirmAction(null);
      router.push('/admin');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'خطا در ورود به حساب');
      setConfirmAction(null);
    } finally {
      setActionLoading(false);
      setTimeout(() => setToast(''), 3000);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">مدیریت فروشگاه‌ها</h1>
        <p className="mt-1 text-sm text-slate-500">لیست tenantها، تعلیق/فعال‌سازی و impersonation</p>
      </div>

      {toast ? (
        <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-md text-sm text-indigo-800">
          {toast}
        </div>
      ) : null}

      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو نام، slug یا تلفن..."
            className="flex-1 min-w-[200px] rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">همه وضعیت‌ها</option>
            <option value="active">فعال</option>
            <option value="suspended">معلق</option>
          </select>
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">همه پلن‌ها</option>
            <option value="free">رایگان</option>
            <option value="basic">پایه</option>
            <option value="pro">حرفه‌ای</option>
            <option value="enterprise">سازمانی</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-slate-500">در حال بارگذاری...</div>
        ) : items.length === 0 ? (
          <div className="py-20 text-center text-slate-500">فروشگاهی یافت نشد</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-3 text-right font-semibold text-slate-700">فروشگاه</th>
                  <th className="px-4 py-3 text-right font-semibold text-slate-700">پلن</th>
                  <th className="px-4 py-3 text-right font-semibold text-slate-700">محصولات</th>
                  <th className="px-4 py-3 text-right font-semibold text-slate-700">وضعیت</th>
                  <th className="px-4 py-3 text-right font-semibold text-slate-700">تاریخ</th>
                  <th className="px-4 py-3 text-right font-semibold text-slate-700">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {items.map((m) => {
                  const statusInfo = STATUS_LABELS[m.status] ?? {
                    label: m.status,
                    className: 'bg-slate-100 text-slate-600',
                  };
                  return (
                    <tr key={m.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <button
                          onClick={() => void openDetail(m.id)}
                          className="text-right hover:text-indigo-600"
                        >
                          <div className="font-medium text-slate-900">{m.displayName}</div>
                          <div className="text-xs text-slate-500" dir="ltr">
                            /stores/{m.slug}
                          </div>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-slate-700">{m.planName}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {m.productCount.toLocaleString('fa-IR')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusInfo.className}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {new Date(m.createdAt).toLocaleDateString('fa-IR')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {m.status === 'active' ? (
                            <button
                              onClick={() =>
                                setConfirmAction({
                                  type: 'suspend',
                                  merchantId: m.id,
                                  name: m.displayName,
                                })
                              }
                              className="text-xs px-2 py-1 rounded border border-amber-300 text-amber-700 hover:bg-amber-50"
                            >
                              تعلیق
                            </button>
                          ) : (
                            <button
                              onClick={() =>
                                setConfirmAction({
                                  type: 'activate',
                                  merchantId: m.id,
                                  name: m.displayName,
                                })
                              }
                              className="text-xs px-2 py-1 rounded border border-green-300 text-green-700 hover:bg-green-50"
                            >
                              فعال‌سازی
                            </button>
                          )}
                          <button
                            onClick={() =>
                              setConfirmAction({
                                type: 'impersonate',
                                merchantId: m.id,
                                name: m.displayName,
                              })
                            }
                            className="text-xs px-2 py-1 rounded border border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                          >
                            ورود به حساب
                          </button>
                          <Link
                            href={`/stores/${m.slug}`}
                            target="_blank"
                            className="text-xs px-2 py-1 rounded border border-slate-300 text-slate-600 hover:bg-slate-50"
                          >
                            فروشگاه
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      {selectedId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={closeDetail} />
          <div className="relative bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">جزئیات فروشگاه</h2>
              <button onClick={closeDetail} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>
            {detailLoading ? (
              <p className="text-sm text-slate-500">در حال بارگذاری...</p>
            ) : detail ? (
              <div className="space-y-4 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{detail.merchant.displayName}</div>
                  <div className="text-slate-500" dir="ltr">
                    {detail.merchant.phone}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 rounded-md p-3">
                    <div className="text-xs text-slate-500">وضعیت</div>
                    <div className="font-medium">{detail.merchant.status}</div>
                  </div>
                  <div className="bg-slate-50 rounded-md p-3">
                    <div className="text-xs text-slate-500">محصولات</div>
                    <div className="font-medium">{detail.stats.productCount}</div>
                  </div>
                </div>
                {detail.subscription ? (
                  <div className="bg-indigo-50 rounded-md p-3">
                    <div className="text-xs text-indigo-600">اشتراک فعال</div>
                    <div className="font-medium text-indigo-900">
                      {detail.subscription.planName} —{' '}
                      {formatToman(detail.subscription.priceMonthlyToman)}
                    </div>
                  </div>
                ) : (
                  <div className="text-slate-500">پلن رایگان</div>
                )}
                {detail.invoices.length > 0 ? (
                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-2">آخرین فاکتورها</div>
                    {detail.invoices.slice(0, 3).map((inv) => (
                      <div key={inv.id} className="flex justify-between py-1 text-xs">
                        <span>{inv.planCode}</span>
                        <span>{formatToman(inv.amountToman)}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-red-600">خطا در بارگذاری جزئیات</p>
            )}
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmAction?.type === 'suspend'}
        title="تعلیق فروشگاه"
        message={`آیا از تعلیق «${confirmAction?.name}» اطمینان دارید؟ دسترسی به پنل و API قطع می‌شود.`}
        confirmLabel={actionLoading ? 'در حال انجام...' : 'تعلیق'}
        variant="warning"
        onConfirm={() => void handleStatusChange()}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={confirmAction?.type === 'activate'}
        title="فعال‌سازی فروشگاه"
        message={`آیا «${confirmAction?.name}» دوباره فعال شود؟`}
        confirmLabel={actionLoading ? 'در حال انجام...' : 'فعال‌سازی'}
        variant="info"
        onConfirm={() => void handleStatusChange()}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={confirmAction?.type === 'impersonate'}
        title="ورود به حساب فروشگاه"
        message={`با حساب مالک «${confirmAction?.name}» وارد پنل فروشگاه می‌شوید. این عمل در گزارش audit ثبت می‌شود.`}
        confirmLabel={actionLoading ? 'در حال انجام...' : 'ورود'}
        variant="info"
        onConfirm={() => void handleImpersonate()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}