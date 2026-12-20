'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  getAdminProducts,
  publishProduct,
  archiveProduct,
  deleteProduct,
  bulkAction,
} from '@/lib/admin-products';
import ConfirmDialog from '@/components/ConfirmDialog';
import { showToast } from '@/components/Toast';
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
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getAdminProducts({
        limit: 20,
        page,
        q: searchQuery || undefined,
      });
      setProducts(result.items);
      setTotal(result.meta.total);
      setTotalPages(result.meta.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handlePublish = async (id: string, title: string) => {
    if (!window.confirm(`آیا از انتشار «${title}» اطمینان دارید؟`)) return;
    try {
      await publishProduct(id);
      showToast('success', 'محصول منتشر شد');
      void loadProducts();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'خطا');
    }
  };

  const handleArchive = async (id: string, title: string) => {
    if (!window.confirm(`آیا از بایگانی «${title}» اطمینان دارید؟`)) return;
    try {
      await archiveProduct(id);
      showToast('success', 'محصول بایگانی شد');
      void loadProducts();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'خطا');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProduct(deleteTarget.id);
      showToast('success', 'محصول حذف شد');
      setDeleteTarget(null);
      void loadProducts();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'خطا در حذف');
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === products.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(products.map((p: { id: string }) => p.id)));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleBulkAction = async (action: 'publish' | 'archive' | 'delete') => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    const labels = { publish: 'انتشار', archive: 'بایگانی', delete: 'حذف' };
    if (!window.confirm(`آیا از ${labels[action]} ${ids.length} محصول اطمینان دارید؟`)) return;

    setBulkLoading(true);
    try {
      const result = await bulkAction(ids, action);
      setSelectedIds(new Set());
      showToast('success', `${result.affected} محصول ${labels[action]} شد`);
      if (result.failed > 0) {
        showToast('error', `${result.failed} محصول خطا داشت`);
      }
      void loadProducts();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'خطا');
    } finally {
      setBulkLoading(false);
    }
  };

  const formatPrice = (amount: number) => new Intl.NumberFormat('fa-IR').format(amount);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">محصولات</h1>
        <div className="flex items-center gap-3">
          {!loading && <span className="text-sm text-gray-500">{total} محصول</span>}
          <Link
            href="/admin/products/new"
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
          >
            + محصول جدید
          </Link>
        </div>
      </div>

      {/* Search */}
      <div className="mb-4">
        <div className="relative">
          <input
            type="text"
            placeholder="جستجو در محصولات..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className="w-full px-4 py-2 pr-10 text-sm border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          />
          <svg
            className="absolute right-3 top-2.5 h-4 w-4 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-md flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => setError('')}
            className="text-red-500 hover:text-red-700"
            aria-label="بستن"
          >
            ✕
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-12">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">محصولی یافت نشد</h3>
          <p className="mt-1 text-sm text-gray-500">اولین محصول خود را ایجاد کنید.</p>
          <Link
            href="/admin/products/new"
            className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
          >
            + محصول جدید
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          {/* Bulk Action Bar */}
          {selectedIds.size > 0 && (
            <div className="px-4 py-3 bg-blue-50 border-b border-blue-200 flex items-center gap-3">
              <span className="text-sm text-blue-700">{selectedIds.size} محصول انتخاب شده</span>
              <div className="flex gap-2">
                <button
                  onClick={() => void handleBulkAction('publish')}
                  disabled={bulkLoading}
                  className="text-xs px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                >
                  انتشار همه
                </button>
                <button
                  onClick={() => void handleBulkAction('archive')}
                  disabled={bulkLoading}
                  className="text-xs px-3 py-1 bg-gray-500 text-white rounded hover:bg-gray-600 disabled:opacity-50"
                >
                  بایگانی همه
                </button>
                <button
                  onClick={() => void handleBulkAction('delete')}
                  disabled={bulkLoading}
                  className="text-xs px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                >
                  حذف همه
                </button>
              </div>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="text-xs text-blue-600 hover:text-blue-800 mr-auto"
              >
                لغو انتخاب
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === products.length && products.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-gray-300"
                    />
                  </th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">عنوان</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">دسته‌بندی</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">قیمت</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700 hidden sm:table-cell">
                    بازدید
                  </th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">وضعیت</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-700">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(product.id)}
                        onChange={() => toggleSelect(product.id)}
                        className="rounded border-gray-300"
                      />
                    </td>
                    <td className="px-4 py-3 text-gray-900 font-medium">{product.title}</td>
                    <td className="px-4 py-3 text-gray-600">{product.category?.name ?? '-'}</td>
                    <td className="px-4 py-3 text-gray-900">
                      {product.priceAmount > 0 ? `${formatPrice(product.priceAmount)} ${product.priceCurrency === 'IRR' ? 'ریال' : product.priceCurrency}` : 'قیمت ثبت نشده'}
                    </td>
                    <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">
                      {product.viewCount ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-1 text-xs rounded-full ${statusColors[product.status] ?? 'bg-gray-100 text-gray-600'}`}
                      >
                        {statusLabels[product.status] ?? product.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5 flex-wrap">
                        <Link
                          href={`/admin/products/${product.id}`}
                          className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                        >
                          ویرایش
                        </Link>
                        {product.status === 'draft' && (
                          <button
                            onClick={() => {
                              void handlePublish(product.id, product.title);
                            }}
                            className="text-xs px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                          >
                            انتشار
                          </button>
                        )}
                        {product.status === 'published' && (
                          <button
                            onClick={() => {
                              void handleArchive(product.id, product.title);
                            }}
                            className="text-xs px-2 py-1 bg-gray-500 text-white rounded hover:bg-gray-600"
                          >
                            بایگانی
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteTarget(product)}
                          className="text-xs px-2 py-1 bg-red-50 text-red-600 rounded hover:bg-red-100"
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="حذف محصول"
        message={`آیا از حذف «${deleteTarget?.title}» اطمینان دارید؟ این عمل غیرقابل بازگشت است.`}
        confirmLabel="حذف"
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            قبلی
          </button>
          <span className="text-sm text-gray-600">
            صفحه {page} از {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            بعدی
          </button>
        </div>
      )}
    </div>
  );
}
