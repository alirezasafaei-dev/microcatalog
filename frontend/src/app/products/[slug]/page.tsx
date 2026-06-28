// path: frontend/src/app/products/[slug]/page.tsx
import { Metadata } from 'next';
import ProductDetailClient from './ProductDetailClient';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

interface ProductMeta {
  title?: string;
  summary?: string;
  description?: string;
  media?: { url: string }[];
}

async function getProductMeta(slug: string): Promise<ProductMeta | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/public/products/${slug}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (json.data as ProductMeta) || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductMeta(slug);

  if (!product) {
    return { title: 'محصول یافت نشد | میکروکتالوگ' };
  }

  return {
    title: `${product.title} | میکروکتالوگ`,
    description: product.summary || product.description || `مشاهده محصول ${product.title}`,
    openGraph: {
      title: product.title,
      description: product.summary || undefined,
      images: product.media?.[0]?.url ? [{ url: product.media[0].url }] : [],
    },
  };
}

export default function ProductDetailPage() {
  return <ProductDetailClient />;
}
