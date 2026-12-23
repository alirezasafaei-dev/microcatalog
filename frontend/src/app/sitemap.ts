import type { MetadataRoute } from 'next';
import { API_BASE_URL } from '@/lib/api';
import { publicPages, siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

type PublicItem = { slug: string; merchantSlug?: string; updatedAt?: string };
const segment = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const links = new Map<string, MetadataRoute.Sitemap[number]>();
  const add = (path: string, modified?: string) => {
    const url = new URL(path, siteUrl).href;
    const date = modified ? new Date(modified) : undefined;
    links.set(url, {
      url,
      ...(date && Number.isFinite(date.getTime()) ? { lastModified: date } : {}),
    });
  };
  Object.keys(publicPages).forEach((path) => add(path));

  // Only the published catalog can contribute tenant URLs. Do not list empty or private shops.
  try {
    for (let page = 1; page <= 100; page++) {
      const result = await fetch(API_BASE_URL + '/public/products?limit=100&page=' + page, {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(4500),
      });
      if (!result.ok) break;
      const response = (await result.json()) as {
        data?: { items: PublicItem[]; meta?: { totalPages: number } };
      };
      const items = response.data?.items;
      if (!Array.isArray(items) || !items.length) break;
      for (const item of items) {
        if (
          !item.merchantSlug ||
          !segment.test(item.merchantSlug) ||
          !item.slug ||
          !segment.test(item.slug)
        )
          continue;
        const path = '/stores/' + item.merchantSlug;
        add(path);
        add(path + '/products/' + item.slug, item.updatedAt);
      }
      if (page >= (response.data?.meta?.totalPages ?? 1)) break;
    }
  } catch {
    // The verified static pages remain available during an API interruption.
    console.warn('Sitemap catalog currently unavailable');
  }
  return [...links.values()];
}
