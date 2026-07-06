'use client';

import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import {
  getTeamUsage,
  listTeamMembers,
  listTeamInvites,
  createTeamInvite,
  revokeTeamInvite,
  removeTeamMember,
  updateMemberRole,
  type TeamMember,
  type TeamInvite,
  type TeamUsage,
} from '@/lib/team';

const ROLE_LABELS: Record<string, string> = {
  owner: 'مالک',
  editor: 'ویرایشگر',
  viewer: 'مشاهده‌گر',
};

export default function TeamSettingsPage() {
  const [usage, setUsage] = useState<TeamUsage | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);

  const load = useCallback(async () => {
    try {
      const [usageData, membersData, invitesData] = await Promise.all([
        getTeamUsage(),
        listTeamMembers(),
        listTeamInvites().catch(() => [] as TeamInvite[]),
      ]);
      setUsage(usageData);
      setMembers(membersData);
      setInvites(invitesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleInvite = async () => {
    if (!phone.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await createTeamInvite(phone.trim(), role);
      setPhone('');
      setSuccess('دعوت‌نامه ارسال شد');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ارسال دعوت');
    } finally {
      setSubmitting(false);
      setTimeout(() => setSuccess(''), 3000);
    }
  };

  const handleRevoke = async (id: string) => {
    await revokeTeamInvite(id);
    await load();
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    await removeTeamMember(removeTarget.id);
    setRemoveTarget(null);
    await load();
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    try {
      await updateMemberRole(memberId, newRole);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تغییر نقش');
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-gray-500">در حال بارگذاری...</div>;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">تیم</h1>
        <p className="mt-1 text-sm text-gray-500">مدیریت اعضا و دعوت‌نامه‌ها</p>
      </div>

      {usage ? (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
          {usage.memberCount.toLocaleString('fa-IR')} عضو
          {usage.pendingInvites > 0
            ? ` + ${usage.pendingInvites.toLocaleString('fa-IR')} دعوت در انتظار`
            : ''}
          {usage.teamLimit !== null
            ? ` — سقف پلن: ${usage.teamLimit.toLocaleString('fa-IR')} نفر`
            : ' — نامحدود'}
        </div>
      ) : null}

      {error ? (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="p-3 bg-green-50 border border-green-200 rounded-md text-sm text-green-700">
          {success}
        </div>
      ) : null}

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-semibold mb-4">دعوت عضو جدید</h2>
        <div className="flex flex-wrap gap-3">
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+98912..."
            dir="ltr"
            className="flex-1 min-w-[200px] rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="editor">ویرایشگر</option>
            <option value="viewer">مشاهده‌گر</option>
          </select>
          <button
            onClick={() => void handleInvite()}
            disabled={submitting || (usage?.slotsRemaining === 0)}
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'در حال ارسال...' : 'ارسال دعوت'}
          </button>
        </div>
        <p className="mt-2 text-xs text-gray-500">
          فرد دعوت‌شده با همان شماره وارد شود تا به تیم اضافه شود.
        </p>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <h2 className="text-lg font-semibold p-4 border-b border-gray-100">اعضای تیم</h2>
        <div className="divide-y divide-gray-100">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="font-medium text-gray-900" dir="ltr">
                  {m.phone}
                </div>
                <div className="text-xs text-gray-500">{ROLE_LABELS[m.role] ?? m.role}</div>
              </div>
              <div className="flex items-center gap-2">
                {m.role !== 'owner' ? (
                  <>
                    <select
                      value={m.role}
                      onChange={(e) => void handleRoleChange(m.id, e.target.value)}
                      className="text-xs border border-gray-300 rounded px-2 py-1"
                    >
                      <option value="editor">ویرایشگر</option>
                      <option value="viewer">مشاهده‌گر</option>
                      <option value="owner">مالک</option>
                    </select>
                    <button
                      onClick={() => setRemoveTarget(m)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      حذف
                    </button>
                  </>
                ) : (
                  <span className="text-xs text-gray-400">مالک</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {invites.length > 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <h2 className="text-lg font-semibold p-4 border-b border-gray-100">دعوت‌های در انتظار</h2>
          <div className="divide-y divide-gray-100">
            {invites.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <div dir="ltr" className="font-medium text-gray-900">
                    {inv.phone}
                  </div>
                  <div className="text-xs text-gray-500">
                    {ROLE_LABELS[inv.role]} — انقضا:{' '}
                    {new Date(inv.expiresAt).toLocaleDateString('fa-IR')}
                  </div>
                </div>
                <button
                  onClick={() => void handleRevoke(inv.id)}
                  className="text-xs text-red-600 hover:underline"
                >
                  لغو
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="حذف عضو"
        message={`آیا «${removeTarget?.phone}» از تیم حذف شود؟`}
        onConfirm={() => void handleRemove()}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}