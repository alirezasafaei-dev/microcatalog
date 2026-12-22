'use client';
import { useEffect, useState } from 'react';
import { getProducts, type ProductListResponse } from '@/lib/products';
import ProductGrid from './ProductGrid';
import Pagination from './Pagination';

export default function CatalogResults({
  query,
  categoryId,
}: {
  query?: string;
  categoryId?: string;
}) {
  const [results, setResults] = useState<ProductListResponse | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState(false);
  const [count, retry] = useState(0);
  useEffect(() => {
    let current = true;
    setError(false);
    setResults(null);
    void getProducts({ q: query, page, pageSize: 12, categoryId })
      .then((data) => {
        if (current) setResults(data);
      })
      .catch(() => {
        if (current) setError(true);
      });
    return () => {
      current = false;
    };
  }, [query, categoryId, page, count]);
  if (error)
    return (
      <p className="dl-note" role="alert">
        دریافت نتیجه ممکن نشد. <button onClick={() => retry((x) => x + 1)}>تلاش مجدد</button>
      </p>
    );
  return (
    <>
      <ProductGrid products={results?.products || []} loading={!results} />
      {results && (
        <Pagination
          currentPage={page}
          totalPages={results.meta.totalPages}
          onPageChange={setPage}
        />
      )}
    </>
  );
}
