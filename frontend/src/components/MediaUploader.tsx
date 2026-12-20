'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  getProductMedia,
  uploadProductMedia,
  deleteProductMedia,
  reorderProductMedia,
  type MediaObject,
} from '@/lib/admin-media';
import { showToast } from './Toast';

interface MediaUploaderProps {
  productId: string;
  onMediaChange?: () => void;
}

export default function MediaUploader({ productId, onMediaChange }: MediaUploaderProps) {
  const [media, setMedia] = useState<MediaObject[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadMedia = useCallback(async () => {
    try {
      const items = await getProductMedia(productId);
      setMedia(items);
    } catch {
      showToast('error', 'خطا در بارگذاری تصاویر');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const handleUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('error', 'فقط فایل‌های تصویری مجاز هستند');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('error', 'حجم فایل نباید بیشتر از ۱۰ مگابایت باشد');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      await uploadProductMedia(productId, file, setUploadProgress);
      showToast('success', 'تصویر با موفقیت آپلود شد');
      await loadMedia();
      onMediaChange?.();
    } catch {
      showToast('error', 'خطا در آپلود تصویر');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleUpload(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleUpload(file);
  };

  const handleDelete = async (mediaId: string) => {
    try {
      await deleteProductMedia(productId, mediaId);
      setMedia((prev: MediaObject[]): MediaObject[] =>
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        prev.filter((m: MediaObject) => m.id !== mediaId),
      );
      showToast('success', 'تصویر حذف شد');
      onMediaChange?.();
    } catch {
      showToast('error', 'خطا در حذف تصویر');
    }
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;
    const newMedia: MediaObject[] = [...media];
    [newMedia[index - 1], newMedia[index]] = [newMedia[index], newMedia[index - 1]];
    setMedia(newMedia);
    try {
      await reorderProductMedia(
        productId,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        newMedia.map((m: MediaObject): string => m.id),
      );
      onMediaChange?.();
    } catch {
      showToast('error', 'خطا در تغییر ترتیب');
      void loadMedia();
    }
  };

  const handleMoveDown = async (index: number) => {
    if (index === media.length - 1) return;
    const newMedia: MediaObject[] = [...media];
    [newMedia[index], newMedia[index + 1]] = [newMedia[index + 1], newMedia[index]];
    setMedia(newMedia);
    try {
      await reorderProductMedia(
        productId,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        newMedia.map((m: MediaObject): string => m.id),
      );
      onMediaChange?.();
    } catch {
      showToast('error', 'خطا در تغییر ترتیب');
      void loadMedia();
    }
  };

  if (loading) {
    return <div className="text-sm text-gray-500">در حال بارگذاری تصاویر...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-gray-700">تصاویر محصول</label>
        <span className="text-xs text-gray-500">{media.length} تصویر</span>
      </div>

      {/* Upload area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
          dragOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        {uploading ? (
          <div>
            <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <span className="text-sm text-gray-600">{uploadProgress}%</span>
          </div>
        ) : (
          <div>
            <svg
              className="mx-auto h-8 w-8 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <p className="mt-2 text-sm text-gray-600">تصویر را اینجا رها کنید یا کلیک کنید</p>
            <p className="text-xs text-gray-400 mt-1">JPEG, PNG, WebP - حداکثر ۱۰ مگابایت</p>
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Media list */}
      {media.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {media.map((item, index) => (
            <div
              key={item.id}
              className="relative group bg-gray-100 rounded-lg overflow-hidden aspect-square"
            >
              <img
                src={item.url}
                alt={`تصویر ${index + 1}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors">
                <div className="absolute top-1 left-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleMoveUp(index);
                    }}
                    disabled={index === 0}
                    className="p-1 bg-white/90 rounded text-xs disabled:opacity-30"
                    title="جابجایی به بالا"
                  >
                    ↑
                  </button>
                  <button type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleMoveDown(index);
                    }}
                    disabled={index === media.length - 1}
                    className="p-1 bg-white/90 rounded text-xs disabled:opacity-30"
                    title="جابجایی به پایین"
                  >
                    ↓
                  </button>
                  <button type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDelete(item.id);
                    }}
                    className="p-1 bg-red-500 text-white rounded text-xs"
                    title="حذف"
                  >
                    ✕
                  </button>
                </div>
                {index === 0 && (
                  <div className="absolute bottom-1 right-1 bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded">
                    اصلی
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
