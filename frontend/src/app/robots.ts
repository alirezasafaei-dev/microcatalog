import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin', '/platform', '/signup', '/track', '/search', '/support/track'],
    },
    sitemap: new URL('/sitemap.xml', siteUrl).href,
  };
}
