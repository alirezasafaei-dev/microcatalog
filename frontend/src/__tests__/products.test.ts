import { getProducts, getProductBySlug } from '@/lib/products';

const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
});

function mockJsonResponse(body: unknown, options?: { ok?: boolean }) {
  const text = JSON.stringify(body);
  return {
    ok: options?.ok ?? true,
    status: 200,
    text: () => Promise.resolve(text),
    json: () => Promise.resolve(body),
  };
}

describe('getProducts', () => {
  it('returns products and meta from API', async () => {
    const apiResponse = {
      success: true,
      data: {
        items: [
          { id: '1', title: 'Product 1', slug: 'product-1', status: 'published' },
          { id: '2', title: 'Product 2', slug: 'product-2', status: 'published' },
        ],
        meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
      },
      meta: {},
    };

    mockFetch.mockResolvedValueOnce(mockJsonResponse(apiResponse));

    const result = await getProducts({ page: 1, pageSize: 10 });
    expect(result.products).toHaveLength(2);
    expect(result.meta.total).toBe(2);
    expect(result.meta.page).toBe(1);
  });

  it('passes query parameters correctly', async () => {
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse({
        success: true,
        data: { items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } },
        meta: {},
      }),
    );

    await getProducts({ page: 2, pageSize: 20, categoryId: 'cat-1', q: 'phone' });
    const url = mockFetch.mock.calls[0][0];
    expect(url).toContain('page=2');
    expect(url).toContain('limit=20');
    expect(url).toContain('categoryId=cat-1');
    expect(url).toContain('q=phone');
  });

  it('handles sort parameter', async () => {
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse({
        success: true,
        data: { items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } },
        meta: {},
      }),
    );

    await getProducts({ sort: 'priceAmount:asc' });
    const url = mockFetch.mock.calls[0][0];
    expect(url).toContain('sort=priceAmount');
    expect(url).toContain('order=asc');
  });
});

describe('getProductBySlug', () => {
  it('returns a single product', async () => {
    const product = { id: '1', title: 'Test', slug: 'test-phone', status: 'published' };

    mockFetch.mockResolvedValueOnce(
      mockJsonResponse({ success: true, data: product, meta: {} }),
    );

    const result = await getProductBySlug('test-phone');
    expect(result.slug).toBe('test-phone');
    expect(result.title).toBe('Test');
  });
});
