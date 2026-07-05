'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { createCategory, updateCategory, getAdminCategory } from '@/lib/admin-categories';
import { showToast } from '@/components/Toast';

export default function AdminCategoryFormPage() {
  const router = useRouter();
  const params = useParams();
  const categoryId = params?.id as string | undefined;
  const isEdit = !!categoryId && categoryId !== 'new';

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    name: '',
    slug: '',
    sortOrder: '0',
    isActive: true,
  });

  const loadCategory = useCallback(async () => {
    if (!categoryId) return;
    try {
      const category = await getAdminCategory(categoryId);
      setForm({
        name: category.name,
        slug: category.slug,
        sortOrder: String(category.sortOrder ?? 0),
        isActive: category.isActive ?? true,
      });
    } catch {
      showToast('error', 'خطا در بارگذاری دسته‌بندی');
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    if (isEdit) void loadCategory();
  }, [isEdit, loadCategory]);

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => {
      const updated = { ...prev, [name]: type === 'checkbox' ? checked : value };
      if (name === 'name' && !isEdit) {
        updated.slug = generateSlug(value);
      }
      return updated;
    });
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!form.name.trim()) newErrors.name = 'نام الزامی است';

    if (!form.slug.trim()) newErrors.slug = 'اسلاگ الزامی است';
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug))
      newErrors.slug = 'اسلاگ فقط شامل حروف کوچک انگلیسی، اعداد و خط تیره باشد';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const data = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
      };

      if (isEdit && categoryId) {
        await updateCategory(categoryId, data);
        showToast('success', 'دسته‌بندی با موفقیت ویرایش شد');
      } else {
        await createCategory(data);
        showToast('success', 'دسته‌بندی با موفقیت ایجاد شد');
      }
      router.push('/admin/categories');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در ذخیره‌سازی';
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-gray-500">در حال بارگذاری...</div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto" dir="rtl">
      <div className="mb-6">
        <Link href="/admin/categories" className="text-sm text-blue-600 hover:text-blue-800">
          ← بازگشت به لیست دسته‌بندی‌ها
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">
          {isEdit ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}
        </h1>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        {/* Name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">نام *</label>
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              errors.name ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="مثلاً: لپ تاپ"
          />
          {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
        </div>

        {/* Slug */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">اسلاگ (URL) *</label>
          <input
            type="text"
            name="slug"
            value={form.slug}
            onChange={handleChange}
            dir="ltr"
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              errors.slug ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="laptop"
          />
          {errors.slug && <p className="text-red-500 text-xs mt-1">{errors.slug}</p>}
        </div>

        {/* Sort Order */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">ترتیب نمایش</label>
          <input
            type="number"
            name="sortOrder"
            value={form.sortOrder}
            onChange={handleChange}
            min="0"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Active Status */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            name="isActive"
            checked={form.isActive}
            onChange={handleChange}
            className="h-4 w-4 text-blue-600 rounded"
          />
          <label className="text-sm text-gray-700">فعال</label>
        </div>

        {/* Submit */}
        <div className="flex gap-3 pt-4 border-t">
          <Link
            href="/admin/categories"
            className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
          >
            انصراف
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'در حال ذخیره...' : isEdit ? 'ذخیره تغییرات' : 'ایجاد دسته‌بندی'}
          </button>
        </div>
      </form>
    </div>
  );
}
