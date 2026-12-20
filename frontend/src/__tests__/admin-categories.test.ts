import { getAdminCategories } from '@/lib/admin-categories';
import { fetchAuthApi } from '@/lib/api-auth';

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

it('honours the category pageSize and maps the envelope data and pagination to product forms', async () => {
  const items = [{ id: 'one', name: 'ظروف', slug: 'ceramics' }];
  const meta = { page: 2, pageSize: 20, total: 21, totalPages: 2 };
  global.fetch = jest.fn().mockResolvedValue({
    status: 200,
    ok: true,
    text: () => Promise.resolve(JSON.stringify({ success: true, data: items, meta })),
  });
  const result = await getAdminCategories({ page: 2, limit: 20 });
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/admin/categories?page=2&pageSize=20'),
    expect.anything(),
  );
  expect(result).toEqual({ items, meta });
});

it('does not silently repeat a merchant mutation after a gateway failure', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValue({ status: 502, ok: false, text: () => Promise.resolve('') });
  await expect(fetchAuthApi('/admin/orders/example', { method: 'PATCH' })).rejects.toThrow();
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
