// path: frontend/src/app/products/[slug]/page.tsx
import { Metadata } from 'next';
import ProductDetailClient from './ProductDetailClient';
import { API_BASE_URL } from '@/lib/api';

interface ProductMeta {
  title?: string;
  summary?: string;
  description?: string;
  priceAmount?: number;
  priceCurrency?: string;
  category?: { name: string };
  media?: Array<{ objectKey: string }>;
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
    return { title: 'محصول یافت نشد' };
  }

  const description = product.summary || product.description || `مشاهده محصول ${product.title}`;
  const imageUrl = product.media?.[0]?.objectKey
    ? `/uploads/${product.media[0].objectKey}`
    : undefined;

  return {
    title: product.title,
    description,
    keywords: [product.title, product.category?.name, 'خرید', 'کاتالوگ'].filter((k): k is string =>
      Boolean(k),
    ),
    openGraph: {
      title: product.title,
      description,
      type: 'website',
      ...(imageUrl && { images: [{ url: imageUrl, width: 800, height: 800 }] }),
    },
    twitter: {
      card: 'summary_large_image',
      title: product.title,
      description,
      ...(imageUrl && { images: [imageUrl] }),
    },
    alternates: {
      canonical: `/products/${slug}`,
    },
  };
}

export default function ProductDetailPage() {
  return <ProductDetailClient />;
}
