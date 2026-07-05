'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { getProducts } from '@/lib/products';
import ProductGrid from '@/components/ProductGrid';
import Pagination from '@/components/Pagination';
import Breadcrumbs from '@/components/Breadcrumbs';
import type { Product, ApiMeta } from '@/lib/types';

export default function CategoryPageClient() {
  const params = useParams();
  const slug = typeof params.slug === 'string' ? params.slug : '';

  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const loadProducts = useCallback(async () => {
    if (!slug) return;
    try {
      setLoading(true);
      const result = await getProducts({ page, pageSize: 12, categoryId: slug });
      setProducts(result.products);
      setMeta(result.meta);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [slug, page]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumbs />

        <h1 className="text-2xl font-bold text-gray-900 mb-6">{slug}</h1>

        <ProductGrid products={products} loading={loading} />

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
