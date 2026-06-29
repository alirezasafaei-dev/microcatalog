'use client';

import { useEffect, useState } from 'react';
import { getAdminProducts } from '@/lib/admin-products';
import { getAdminCategories } from '@/lib/admin-categories';

export default function AdminDashboardPage() {
  const [productCount, setProductCount] = useState(0);
  const [categoryCount, setCategoryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const [products, categories] = await Promise.all([
          getAdminProducts({ limit: 1 }),
          getAdminCategories(),
        ]);
        setProductCount(products.meta?.total ?? products.items.length);
        setCategoryCount(Array.isArray(categories) ? categories.length : 0);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  if (loading) {
    return <div className="text-gray-500">در حال بارگذاری...</div>;
  }

  if (error) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-6">داشبورد</h1>
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">{error}</div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">داشبورد</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="text-sm text-gray-500 mb-1">محصولات</div>
          <div className="text-3xl font-bold text-gray-900">{productCount}</div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="text-sm text-gray-500 mb-1">دسته‌بندی‌ها</div>
          <div className="text-3xl font-bold text-gray-900">{categoryCount}</div>
        </div>
      </div>
    </div>
  );
}
