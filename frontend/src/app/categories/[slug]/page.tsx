import { notFound } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import type { Category } from '@/lib/types';
import { noIndex } from '@/lib/site';
import CategoryPageClient from './CategoryPageClient';

export const metadata = { ...noIndex, title: 'دسته‌بندی محصولات' };
export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  const category = await fetchApi<Category | null>(
    '/public/categories/' + encodeURIComponent(slug),
    { cache: 'no-store' },
  );
  if (!category?.id) notFound();
  return <CategoryPageClient key={category.id} category={category} />;
}
