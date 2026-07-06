import { fetchAuthApi } from './api-auth';

export interface TeamMember {
  id: string;
  userId: string;
  phone: string;
  displayName: string | null;
  role: string;
  createdAt: string;
}

export interface TeamInvite {
  id: string;
  phone: string;
  role: string;
  expiresAt: string;
  createdAt: string;
}

export interface TeamUsage {
  teamLimit: number | null;
  memberCount: number;
  pendingInvites: number;
  slotsRemaining: number | null;
}

export interface MerchantDomain {
  id: string;
  hostname: string;
  status: string;
  verificationToken: string;
  verifiedAt: string | null;
  createdAt: string;
}

export async function getTeamUsage(): Promise<TeamUsage> {
  return fetchAuthApi<TeamUsage>('/admin/team/usage');
}

export async function listTeamMembers(): Promise<TeamMember[]> {
  return fetchAuthApi<TeamMember[]>('/admin/team/members');
}

export async function listTeamInvites(): Promise<TeamInvite[]> {
  return fetchAuthApi<TeamInvite[]>('/admin/team/invites');
}

export async function createTeamInvite(
  phone: string,
  role: 'editor' | 'viewer',
): Promise<TeamInvite> {
  return fetchAuthApi<TeamInvite>('/admin/team/invites', {
    method: 'POST',
    body: JSON.stringify({ phone, role }),
  });
}

export async function revokeTeamInvite(id: string): Promise<{ id: string; status: string }> {
  return fetchAuthApi<{ id: string; status: string }>(`/admin/team/invites/${id}`, {
    method: 'DELETE',
  });
}

export async function updateMemberRole(
  id: string,
  role: string,
): Promise<{ id: string; role: string }> {
  return fetchAuthApi<{ id: string; role: string }>(`/admin/team/members/${id}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function removeTeamMember(id: string): Promise<{ id: string; removed: boolean }> {
  return fetchAuthApi<{ id: string; removed: boolean }>(`/admin/team/members/${id}`, {
    method: 'DELETE',
  });
}

export async function listDomains(): Promise<MerchantDomain[]> {
  return fetchAuthApi<MerchantDomain[]>('/admin/team/domains');
}

export async function createDomain(hostname: string): Promise<{
  id: string;
  hostname: string;
  status: string;
  verificationToken: string;
  dnsInstructions: { type: string; host: string; value: string };
}> {
  return fetchAuthApi('/admin/team/domains', {
    method: 'POST',
    body: JSON.stringify({ hostname }),
  });
}

export async function verifyDomain(id: string): Promise<{ id: string; status: string }> {
  return fetchAuthApi(`/admin/team/domains/${id}/verify`, { method: 'POST' });
}

export async function removeDomain(id: string): Promise<{ id: string; removed: boolean }> {
  return fetchAuthApi(`/admin/team/domains/${id}`, { method: 'DELETE' });
}