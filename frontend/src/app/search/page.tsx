'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getProducts } from '@/lib/products';
import ProductGrid from '@/components/ProductGrid';
import Pagination from '@/components/Pagination';
import type { Product, ApiMeta } from '@/lib/types';

function SearchResults() {
  const searchParams = useSearchParams();
  const q = searchParams.get('q') || '';

  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const loadProducts = useCallback(async () => {
    if (!q) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const result = await getProducts({ page, pageSize: 12, q });
      setProducts(result.products);
      setMeta(result.meta);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    setPage(1);
  }, [q]);

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <nav className="mb-6 text-sm">
          <Link href="/" className="text-blue-600 hover:text-blue-800">
            کاتالوگ
          </Link>
          <span className="mx-2 text-gray-400">/</span>
          <span className="text-gray-600">جستجو</span>
        </nav>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          نتایج جستجو برای &ldquo;{q}&rdquo;
        </h1>
        {meta && <p className="text-sm text-gray-500 mb-6">{meta.total} نتیجه یافت شد</p>}

        {!q && (
          <div className="text-center py-12">
            <p className="text-gray-500">عبارت مورد نظر خود را وارد کنید</p>
          </div>
        )}

        {q && <ProductGrid products={products} loading={loading} />}

        {meta && meta.totalPages > 1 && (
          <div className="mt-8">
            <Pagination
              currentPage={meta.page}
              totalPages={meta.totalPages}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-gray-500">در حال بارگذاری...</div>
        </div>
      }
    >
      <SearchResults />
    </Suspense>
  );
}
