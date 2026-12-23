'use client';

import { useState, useEffect, useCallback } from 'react';
import { priceInput, productSlug } from '@/lib/catalog-input';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { createProduct, updateProduct, getAdminProduct } from '@/lib/admin-products';
import { getAdminCategories } from '@/lib/admin-categories';
import MediaUploader from '@/components/MediaUploader';
import { showToast } from '@/components/Toast';
import type { Category } from '@/lib/types';

export default function AdminProductFormPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params?.id as string | undefined;
  const isEdit = !!productId && productId !== 'new';

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    title: '',
    slug: '',
    summary: '',
    description: '',
    categoryId: '',
    priceAmount: '',
    priceCurrency: 'IRR',
    availabilityStatus: 'in_stock',
  });

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    try {
      const product = await getAdminProduct(productId);
      setForm({
        title: product.title,
        slug: product.slug,
        summary: product.summary || '',
        description: product.description || '',
        categoryId: product.categoryId || '',
        priceAmount: String(product.priceAmount || ''),
        priceCurrency: product.priceCurrency || 'IRR',
        availabilityStatus: product.availabilityStatus || 'in_stock',
      });
    } catch {
      showToast('error', 'خطا در بارگذاری محصول');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    async function init() {
      try {
        const result = await getAdminCategories({ limit: 100 });
        setCategories(result.items || []);
      } catch {
        // ignore
      }
      if (isEdit) {
        await loadProduct();
      }
    }
    void init();
  }, [isEdit, loadProduct]);

  const [customSlug, setCustomSlug] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name } = e.target;
    if (name === 'slug') setCustomSlug(true);
    const value = name === 'priceAmount' ? priceInput(e.target.value) : e.target.value;
    setForm((prev) => {
      const updated = { ...prev, [name]: value };
      if (!customSlug && name === 'title' && !isEdit) {
        updated.slug = productSlug(value);
      }
      return updated;
    });
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!form.title.trim()) newErrors.title = 'عنوان الزامی است';
    else if (form.title.length < 2) newErrors.title = 'عنوان باید حداقل ۲ کاراکتر باشد';

    if (!form.slug.trim()) newErrors.slug = 'شناسهٔ لینک الزامی است';
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug))
      newErrors.slug = 'شناسهٔ لینک فقط شامل حروف کوچک انگلیسی، اعداد و خط تیره باشد';

    if (!/^[1-9]\d{0,14}$/.test(form.priceAmount)) newErrors.priceAmount = 'قیمت معتبر وارد کنید';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const data = {
        title: form.title.trim(),
        slug: form.slug.trim(),
        summary: form.summary.trim() || undefined,
        description: form.description.trim() || undefined,
        categoryId: form.categoryId || undefined,
        priceAmount: Number(form.priceAmount),
        priceCurrency: form.priceCurrency,
        availabilityStatus: form.availabilityStatus,
      };

      if (isEdit && productId) {
        await updateProduct(productId, data);
        showToast('success', 'محصول با موفقیت ویرایش شد');
      } else {
        await createProduct(data);
        showToast('success', 'محصول با موفقیت ایجاد شد');
      }
      router.push('/admin/products');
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
    <div className="max-w-3xl mx-auto" dir="rtl">
      <div className="mb-6">
        <Link href="/admin/products" className="text-sm text-blue-600 hover:text-blue-800">
          ← بازگشت به لیست محصولات
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">
          {isEdit ? 'ویرایش محصول' : 'محصول جدید'}
        </h1>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        {/* Title */}
        <div>
          <label htmlFor="product-title" className="block text-sm font-medium text-gray-700 mb-1">
            عنوان *
          </label>
          <input
            id="product-title"
            type="text"
            name="title"
            value={form.title}
            onChange={handleChange}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              errors.title ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="پارچ فیروزه‌ای"
          />
          {errors.title && <p className="text-red-500 text-xs mt-1">{errors.title}</p>}
        </div>

        <div>
          <label
            htmlFor="product-availabilityStatus"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            وضعیت موجودی
          </label>
          <select
            id="product-availabilityStatus"
            name="availabilityStatus"
            value={form.availabilityStatus}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          >
            <option value="in_stock">موجود</option>
            <option value="out_of_stock">ناموجود</option>
            <option value="preorder">پیش‌سفارش</option>
          </select>
        </div>

        {/* Slug */}
        <div>
          <label htmlFor="product-slug" className="block text-sm font-medium text-gray-700 mb-1">
            شناسهٔ لینک محصول *
          </label>
          <input
            id="product-slug"
            type="text"
            name="slug"
            value={form.slug}
            onChange={handleChange}
            dir="ltr"
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              errors.slug ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="blue-cup"
            maxLength={180}
          />
          <p className="text-xs text-gray-600 mt-1">
            با حروف کوچک انگلیسی، اعداد و خط تیره بنویسید. تغییر این شناسه، لینک قبلی را از دسترس
            خارج می‌کند.
          </p>
          {errors.slug && <p className="text-red-500 text-xs mt-1">{errors.slug}</p>}
        </div>

        {/* Category */}
        <div>
          <label
            htmlFor="product-categoryId"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            دسته‌بندی
          </label>
          <select
            id="product-categoryId"
            name="categoryId"
            value={form.categoryId}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">بدون دسته‌بندی</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* Price */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="product-priceAmount"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              قیمت (ریال) *
            </label>
            <input
              id="product-priceAmount"
              type="text"
              inputMode="numeric"
              name="priceAmount"
              value={form.priceAmount}
              onChange={handleChange}
              maxLength={15}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.priceAmount ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="0"
            />
            {errors.priceAmount && (
              <p className="text-red-500 text-xs mt-1">{errors.priceAmount}</p>
            )}
          </div>
          <div>
            <label
              htmlFor="product-priceCurrency"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              واحد پول
            </label>
            <input
              id="product-priceCurrency"
              type="text"
              name="priceCurrency"
              value={form.priceCurrency}
              onChange={handleChange}
              disabled
              className="w-full px-3 py-2 border border-gray-200 bg-gray-50 rounded-md text-gray-500"
            />
          </div>
        </div>

        {/* Summary */}
        <div>
          <label htmlFor="product-summary" className="block text-sm font-medium text-gray-700 mb-1">
            خلاصه
          </label>
          <textarea
            id="product-summary"
            name="summary"
            value={form.summary}
            onChange={handleChange}
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="توضیح کوتاه درباره محصول"
          />
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="product-description"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            توضیحات کامل
          </label>
          <textarea
            id="product-description"
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={5}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="توضیحات کامل محصول..."
          />
        </div>

        {/* Media Uploader (only in edit mode) */}
        {isEdit && productId && (
          <div className="border-t pt-6">
            <MediaUploader productId={productId} />
          </div>
        )}

        {/* Submit */}
        <div className="flex gap-3 pt-4 border-t">
          <Link
            href="/admin/products"
            className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
          >
            انصراف
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'در حال ذخیره...' : isEdit ? 'ذخیره تغییرات' : 'ایجاد محصول'}
          </button>
        </div>
      </form>
    </div>
  );
}
