/** @jest-environment node */
import sitemap from '../app/sitemap';
import robots from '../app/robots';
import { publicPages, siteUrl } from '../lib/site';

afterEach(() => {
  jest.restoreAllMocks();
});

it('lists each published storefront once, uses scoped links and retains honest dates', async () => {
  const send = jest.spyOn(global, 'fetch');
  const batch = (items: unknown[], totalPages: number) =>
    new Response(JSON.stringify({ data: { items, meta: { totalPages } } }));
  send
    .mockResolvedValueOnce(
      batch(
        [
          { merchantSlug: 'shop-a', slug: 'cup', updatedAt: '2026-07-01T10:00:00Z' },
          { merchantSlug: 'shop-b', slug: 'cup', updatedAt: 'invalid' },
          { slug: 'unscoped' },
          { merchantSlug: '../admin', slug: 'secret' },
        ],
        2,
      ),
    )
    .mockResolvedValueOnce(batch([{ merchantSlug: 'shop-a', slug: 'plate' }], 2));
  const result = await sitemap();
  const urls = result.map((row) => new URL(row.url).pathname);
  expect(send).toHaveBeenCalledTimes(2);
  expect(urls.filter((path) => path === '/stores/shop-a')).toHaveLength(1);
  expect(urls).toEqual(
    expect.arrayContaining([
      '/stores/shop-a/products/cup',
      '/stores/shop-b/products/cup',
      '/stores/shop-a/products/plate',
    ]),
  );
  expect(result.find((row) => row.url.endsWith('/shop-a/products/cup'))?.lastModified).toEqual(
    new Date('2026-07-01T10:00:00Z'),
  );
  expect(
    result.find((row) => row.url.endsWith('/shop-b/products/cup'))?.lastModified,
  ).toBeUndefined();
  expect(
    urls.every((path) => Object.hasOwn(publicPages, path) || path.startsWith('/stores/')),
  ).toBe(true);
  expect(JSON.stringify(result)).not.toMatch(
    /unscoped|secret|\/admin|\/track|\/signup|\/showcase\//,
  );
  expect(robots().sitemap).toBe(new URL('/sitemap.xml', siteUrl).href);
});

it('keeps only truthful static pages if the public catalog is offline', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(new Response(null, { status: 503 }));
  expect(await sitemap()).toEqual(
    Object.keys(publicPages).map((path) => ({ url: new URL(path, siteUrl).href })),
  );
});
