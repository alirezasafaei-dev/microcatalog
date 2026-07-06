import { fetchAuthApi } from './api-auth';

export interface MerchantProfile {
  id: string;
  phone: string;
  displayName: string;
  slug: string;
  bio?: string;
  membershipRole: string;
  status: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MerchantSettings {
  merchantId: string;
  theme: string;
  contactPhone?: string;
  contactWhatsapp?: string;
  address?: string;
  locationLat?: string;
  locationLng?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfileData {
  displayName?: string;
  slug?: string;
  bio?: string;
}

export interface UpdateSettingsData {
  theme?: string;
  contactPhone?: string;
  contactWhatsapp?: string;
  address?: string;
}

export async function getProfile(): Promise<MerchantProfile> {
  return fetchAuthApi<MerchantProfile>('/admin/merchant/profile');
}

export async function updateProfile(data: UpdateProfileData): Promise<{ updatedAt: string }> {
  return fetchAuthApi<{ updatedAt: string }>('/admin/merchant/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function getSettings(): Promise<MerchantSettings> {
  return fetchAuthApi<MerchantSettings>('/admin/merchant/settings');
}

export async function updateSettings(data: UpdateSettingsData): Promise<{ updatedAt: string }> {
  return fetchAuthApi<{ updatedAt: string }>('/admin/merchant/settings', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}
