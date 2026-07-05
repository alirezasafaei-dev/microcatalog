'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { getAdminCategories, deleteCategory } from '@/lib/admin-categories';
import ConfirmDialog from '@/components/ConfirmDialog';
import { showToast } from '@/components/Toast';
import type { Category } from '@/lib/types';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getAdminCategories({ page, limit: 20 });
      setCategories(result.items || []);
      setTotalPages(result.meta?.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const filtered = categories.filter(
    (cat) => cat.name.includes(search) || cat.slug.includes(search),
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCategory(deleteTarget.id);
      showToast('success', 'دسته‌بندی حذف شد');
      setDeleteTarget(null);
      void loadCategories();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'خطا در حذف');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">دسته‌بندی‌ها</h1>
        <div className="flex items-center gap-3">
          {!loading && categories.length > 0 && (
            <span className="text-sm text-gray-500">{categories.length} دسته‌بندی</span>
          )}
          <Link
            href="/admin/categories/new"
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
          >
            + دسته‌بندی جدید
          </Link>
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

      {/* Search bar */}
      {!loading && categories.length > 0 && (
        <div className="mb-4">
          <input
            type="text"
            placeholder="جستجوی نام یا اسلاگ..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full md:w-80 px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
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
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">
            {search ? 'نتیجه‌ای یافت نشد' : 'دسته‌بندی‌ای یافت نشد'}
          </h3>
          {!search && (
            <Link
              href="/admin/categories/new"
              className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
            >
              + دسته‌بندی جدید
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-right font-medium text-gray-700">نام</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-700">اسلاگ</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-700">محصولات</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-700">ترتیب</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-700">وضعیت</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-700">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((cat) => (
                    <tr key={cat.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-gray-900 font-medium">{cat.name}</td>
                      <td className="px-4 py-3 text-gray-600" dir="ltr">
                        {cat.slug}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {cat.productCount !== undefined ? (
                          <span className="inline-block px-2 py-1 text-xs bg-blue-50 text-blue-700 rounded-full">
                            {cat.productCount}
                          </span>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{cat.sortOrder ?? 0}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-1 text-xs rounded-full ${
                            cat.isActive !== false
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {cat.isActive !== false ? 'فعال' : 'غیرفعال'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          <Link
                            href={`/admin/categories/${cat.id}`}
                            className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                          >
                            ویرایش
                          </Link>
                          <button
                            onClick={() => setDeleteTarget(cat)}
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

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md disabled:opacity-50 hover:bg-gray-50"
              >
                قبلی
              </button>
              <span className="text-sm text-gray-600">
                صفحه {page} از {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md disabled:opacity-50 hover:bg-gray-50"
              >
                بعدی
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="حذف دسته‌بندی"
        message={`آیا از حذف «${deleteTarget?.name}» اطمینان دارید؟`}
        confirmLabel="حذف"
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
