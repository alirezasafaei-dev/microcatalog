'use client';

import { useEffect, useState } from 'react';
import { getAdminCategories } from '@/lib/admin-categories';
import type { Category } from '@/lib/types';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const result = await getAdminCategories();
        setCategories(Array.isArray(result) ? result : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">دسته‌بندی‌ها</h1>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-md">{error}</div>
      )}

      {loading ? (
        <div className="text-gray-500">در حال بارگذاری...</div>
      ) : categories.length === 0 ? (
        <div className="text-gray-500">هیچ دسته‌بندی‌ای یافت نشد</div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-right font-medium text-gray-700">نام</th>
                <th className="px-4 py-3 text-right font-medium text-gray-700">اسلاگ</th>
                <th className="px-4 py-3 text-right font-medium text-gray-700">ترتیب</th>
                <th className="px-4 py-3 text-right font-medium text-gray-700">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-900">{cat.name}</td>
                  <td className="px-4 py-3 text-gray-600" dir="ltr">{cat.slug}</td>
                  <td className="px-4 py-3 text-gray-600">{cat.sortOrder ?? 0}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-1 text-xs rounded-full ${
                      cat.isActive !== false ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {cat.isActive !== false ? 'فعال' : 'غیرفعال'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}
