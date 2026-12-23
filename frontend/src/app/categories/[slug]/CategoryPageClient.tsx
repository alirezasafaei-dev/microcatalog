'use client';
import type { Category } from '@/lib/types';
import CatalogResults from '@/components/CatalogResults';
export default function CategoryPageClient({ category }: { category: Category }) {
  return (
    <main className="dl-container dl-article dl-wide">
      <h1 className="text-2xl font-bold mb-6">{category.name}</h1>
      <CatalogResults categoryId={category.id} />
    </main>
  );
}
