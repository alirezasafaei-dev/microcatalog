import { fetchAuthApi } from './api-auth';
import { API_BASE_URL } from './api';
import { getToken } from './auth';

export interface MediaObject {
  id: string;
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  status: string;
  createdAt: string;
}

export async function getProductMedia(productId: string): Promise<MediaObject[]> {
  return fetchAuthApi<MediaObject[]>(`/admin/products/${productId}/media`);
}

export async function uploadProductMedia(
  productId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<MediaObject> {
  const token = getToken();
  const url = `${API_BASE_URL}/admin/products/${productId}/media`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.withCredentials = true;

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    });

    xhr.addEventListener('load', () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data.success) {
          resolve(data.data as MediaObject);
        } else {
          reject(new Error(data?.error?.message || 'Upload failed'));
        }
      } catch {
        reject(new Error(`Upload failed: ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => reject(new Error('Network error during upload')));

    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

export async function reorderProductMedia(
  productId: string,
  mediaIds: string[],
): Promise<void> {
  return fetchAuthApi<void>(`/admin/products/${productId}/media/order`, {
    method: 'PATCH',
    body: JSON.stringify({ mediaIds }),
  });
}

export async function deleteProductMedia(
  productId: string,
  mediaId: string,
): Promise<void> {
  return fetchAuthApi<void>(`/admin/products/${productId}/media/${mediaId}`, {
    method: 'DELETE',
  });
}

export function getMediaUrl(objectKey: string): string {
  return `/uploads/${objectKey}`;
}
