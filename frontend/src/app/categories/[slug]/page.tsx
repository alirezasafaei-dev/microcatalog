import { Metadata } from 'next';
import CategoryPageClient from './CategoryPageClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug} | دسته‌بندی محصولات`,
    description: `مشاهده محصولات دسته ${slug}`,
    alternates: {
      canonical: `/categories/${slug}`,
    },
  };
}

export default function CategoryPage() {
  return <CategoryPageClient />;
}
