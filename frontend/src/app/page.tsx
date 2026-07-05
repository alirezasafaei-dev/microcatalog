// path: frontend/src/app/page.tsx
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { getProducts } from '@/lib/products';
import { getCategories } from '@/lib/categories';
import type { Product, Category } from '@/lib/types';
import ProductGrid from '@/components/ProductGrid';
import FilterBar from '@/components/FilterBar';
import Pagination from '@/components/Pagination';

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const pageSize = 12;

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setLoadError(null);

        // Load categories
        const categoriesData = await getCategories();
        setCategories(categoriesData.categories);

        // Load products
        const productsData = await getProducts({
          page: currentPage,
          pageSize,
          categoryId: selectedCategory || undefined,
          q: searchQuery || undefined,
        });

        setProducts(productsData.products);
        setTotalPages(productsData.meta.totalPages);
        setTotal(productsData.meta.total);
      } catch (error) {
        console.error('Failed to load data:', error);
        setLoadError('خطا در بارگذاری اطلاعات. لطفاً دوباره تلاش کنید.');
      } finally {
        setLoading(false);
      }
    }

    void loadData();
  }, [currentPage, selectedCategory, searchQuery, retryCount]);

  const handleCategoryChange = (categoryId: string | null) => {
    setSelectedCategory(categoryId);
    setCurrentPage(1);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">کاتالوگ محصولات</h1>
            <div className="text-sm text-gray-500">{total > 0 && `${total} محصول`}</div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Category Cards */}
        {categories.length > 0 && !searchQuery && !selectedCategory && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">دسته‌بندی‌ها</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  className="block p-4 bg-white rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-sm transition-all"
                >
                  <h3 className="font-medium text-gray-900 text-sm">{cat.name}</h3>
                  {cat.productCount !== undefined && (
                    <p className="text-xs text-gray-500 mt-1">{cat.productCount} محصول</p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <FilterBar
          categories={categories}
          selectedCategory={selectedCategory}
          onCategoryChange={handleCategoryChange}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
        />

        {/* Error State */}
        {loadError && !loading && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md text-center">
            <p className="text-red-700 text-sm mb-2">{loadError}</p>
            <button
              onClick={() => setRetryCount((c) => c + 1)}
              className="text-sm text-blue-600 hover:text-blue-800 underline"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {/* Products Grid */}
        <div className="mt-8">
          <ProductGrid products={products} loading={loading} />
        </div>

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="mt-8 flex justify-center">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </div>
    </main>
  );
}
