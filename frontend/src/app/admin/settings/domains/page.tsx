'use client';

import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import {
  listDomains,
  createDomain,
  verifyDomain,
  removeDomain,
  type MerchantDomain,
} from '@/lib/team';

export default function DomainsSettingsPage() {
  const [domains, setDomains] = useState<MerchantDomain[]>([]);
  const [hostname, setHostname] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [dnsInfo, setDnsInfo] = useState<{
    host: string;
    value: string;
  } | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listDomains();
      setDomains(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    if (!hostname.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await createDomain(hostname.trim().toLowerCase());
      setHostname('');
      setDnsInfo({
        host: result.dnsInstructions.host,
        value: result.dnsInstructions.value,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت دامنه');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id: string) => {
    try {
      await verifyDomain(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تأیید دامنه');
    }
  };

  const handleRemove = async () => {
    if (!removeId) return;
    await removeDomain(removeId);
    setRemoveId(null);
    await load();
  };

  if (loading) {
    return <div className="py-20 text-center text-gray-500">در حال بارگذاری...</div>;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">دامنه اختصاصی</h1>
        <p className="mt-1 text-sm text-gray-500">پلن حرفه‌ای — اتصال دامنه خودتان به فروشگاه</p>
      </div>

      {error ? (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {dnsInfo ? (
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 text-sm">
          <p className="font-semibold text-indigo-900 mb-2">رکورد DNS مورد نیاز:</p>
          <div className="font-mono text-xs bg-white rounded p-3 space-y-1" dir="ltr">
            <div>Host: {dnsInfo.host}</div>
            <div>Value: {dnsInfo.value}</div>
          </div>
          <p className="mt-2 text-indigo-700 text-xs">
            پس از افزودن رکورد TXT، روی «تأیید DNS» کلیک کنید.
          </p>
        </div>
      ) : null}

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-semibold mb-4">افزودن دامنه</h2>
        <div className="flex gap-3">
          <input
            type="text"
            value={hostname}
            onChange={(e) => setHostname(e.target.value)}
            placeholder="shop.example.com"
            dir="ltr"
            className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
          <button
            onClick={() => void handleCreate()}
            disabled={submitting}
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? '...' : 'ثبت'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <h2 className="text-lg font-semibold p-4 border-b">دامنه‌های ثبت‌شده</h2>
        {domains.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">دامنه‌ای ثبت نشده</p>
        ) : (
          <div className="divide-y">
            {domains.map((d) => (
              <div key={d.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <div className="font-medium" dir="ltr">
                    {d.hostname}
                  </div>
                  <div className="text-xs text-gray-500">وضعیت: {d.status}</div>
                </div>
                <div className="flex gap-2">
                  {d.status === 'pending' ? (
                    <button
                      onClick={() => void handleVerify(d.id)}
                      className="text-xs px-2 py-1 border border-green-300 text-green-700 rounded"
                    >
                      تأیید DNS
                    </button>
                  ) : null}
                  <button
                    onClick={() => setRemoveId(d.id)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(removeId)}
        title="حذف دامنه"
        message="آیا این دامنه حذف شود؟"
        onConfirm={() => void handleRemove()}
        onCancel={() => setRemoveId(null)}
      />
    </div>
  );
}