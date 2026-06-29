'use client';

import { useEffect, useState } from 'react';
import { getAdminProducts, publishProduct, archiveProduct } from '@/lib/admin-products';
import type { Product } from '@/lib/types';

const statusLabels: Record<string, string> = {
  draft: 'پیش‌نویس',
  published: 'منتشر شده',
  archived: 'بایگانی شده',
};

const statusColors: Record<string, string> = {
  draft: 'bg-yellow-100 text-yellow-800',
  published: 'bg-green-100 text-green-800',
  archived: 'bg-gray-100 text-gray-600',
};

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProducts = async () => {
    setLoading(true);
    try {
      const result = await getAdminProducts({ limit: 50 });
      setProducts(result.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const handlePublish = async (id: string, title: string) => {
    if (!window.confirm(`آیا از انتشار «${title}» اطمینان دارید؟`)) return;
    try {
      await publishProduct(id);
      void loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا');
    }
  };

  const handleArchive = async (id: string, title: string) => {
    if (!window.confirm(`آیا از بایگانی «${title}» اطمینان دارید؟`)) return;
    try {
      await archiveProduct(id);
      void loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا');
    }
  };

  const formatPrice = (amount: number) => new Intl.NumberFormat('fa-IR').format(amount);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">محصولات</h1>
        {!loading && products.length > 0 && (
          <span className="text-sm text-gray-500">{products.length} محصول</span>
        )}
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-md flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-red-500 hover:text-red-700" aria-label="بستن">✕</button>
        </div>
      )}

      {loading ? (
        <div className="text-gray-500">در حال بارگذاری...</div>
      ) : products.length === 0 ? (
        <div className="text-gray-500">هیچ محصولی یافت نشد</div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">عنوان</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">دسته‌بندی</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">قیمت</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">وضعیت</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-900">{product.title}</td>
                    <td className="px-4 py-3 text-gray-600">{product.category?.name ?? '-'}</td>
                    <td className="px-4 py-3 text-gray-900">{formatPrice(product.priceAmount)} {product.priceCurrency}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-1 text-xs rounded-full ${statusColors[product.status] ?? 'bg-gray-100 text-gray-600'}`}>
                        {statusLabels[product.status] ?? product.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {product.status === 'draft' && (
                          <button
                            onClick={() => { void handlePublish(product.id, product.title); }}
                            className="text-xs px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                          >
                            انتشار
                          </button>
                        )}
                        {product.status === 'published' && (
                          <button
                            onClick={() => { void handleArchive(product.id, product.title); }}
                            className="text-xs px-2 py-1 bg-gray-500 text-white rounded hover:bg-gray-600"
                          >
                            بایگانی
                          </button>
                        )}
                      </div>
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
