import { getCategories } from '@/lib/categories';

const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
});

function mockJsonResponse(body: unknown) {
  const text = JSON.stringify(body);
  return {
    ok: true,
    status: 200,
    text: () => Promise.resolve(text),
    json: () => Promise.resolve(body),
  };
}

describe('getCategories', () => {
  it('returns categories array from API', async () => {
    const categories = [
      { id: '1', name: 'موبایل', slug: 'mobile' },
      { id: '2', name: 'لپ‌تاپ', slug: 'laptop' },
    ];

    mockFetch.mockResolvedValueOnce(
      mockJsonResponse({ success: true, data: categories, meta: {} }),
    );

    const result = await getCategories();
    expect(result.categories).toHaveLength(2);
    expect(result.categories[0].name).toBe('موبایل');
  });

  it('passes query parameters', async () => {
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse({ success: true, data: [], meta: {} }),
    );

    await getCategories({ page: 1, pageSize: 50, sort: 'sortOrder:asc' });
    const url = mockFetch.mock.calls[0][0];
    expect(url).toContain('page=1');
    expect(url).toContain('limit=50');
    expect(url).toContain('sort=sortOrder%3Aasc');
  });

  it('returns empty array when no categories', async () => {
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse({ success: true, data: [], meta: {} }),
    );

    const result = await getCategories();
    expect(result.categories).toEqual([]);
  });
});
