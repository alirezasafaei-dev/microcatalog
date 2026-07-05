import { MetadataRoute } from 'next';
import { API_BASE_URL } from '@/lib/api';

interface SitemapProduct {
  slug: string;
  updatedAt: string;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001';

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
  ];

  try {
    const res = await fetch(`${API_BASE_URL}/public/products?limit=1000`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const json = await res.json();
      const products: SitemapProduct[] = json.data?.items || [];
      const productPages: MetadataRoute.Sitemap = products.map((p) => ({
        url: `${baseUrl}/products/${p.slug}`,
        lastModified: new Date(p.updatedAt),
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      }));
      staticPages.push(...productPages);
    }
  } catch {
    // fallback to static only
  }

  return staticPages;
}
