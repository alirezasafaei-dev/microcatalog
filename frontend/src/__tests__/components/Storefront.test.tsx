import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import StorefrontClient from '@/app/stores/[slug]/StorefrontClient';
import { getProducts } from '@/lib/products';
import { collection } from '@/lib/showcase';

jest.mock('@/lib/products', () => ({ getProducts: jest.fn() }));
const fetchProducts = jest.mocked(getProducts);
const merchant = {
  id: 'synthetic-store-id',
  slug: 'shop-a',
  displayName: 'سفال',
  createdAt: '2026-01-01',
};
const product = {
  ...collection[0],
  merchantSlug: merchant.slug,
  status: 'published' as const,
  createdAt: '',
  updatedAt: '',
};
const initial = { products: [product], meta: { page: 1, pageSize: 12, total: 1, totalPages: 1 } };

it('distinguishes a failed request from an empty shop, retries in scope and filters by category ID', async () => {
  fetchProducts.mockResolvedValue(initial);
  render(
    <StorefrontClient
      merchant={merchant}
      initial={null}
      categories={[{ id: 'category-id', slug: 'table', name: 'میز', isActive: true, sortOrder: 1 }]}
    />,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('بارگذاری نشدند');
  expect(screen.queryByText(/هنوز کالایی/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'تلاش مجدد' }));
  expect(await screen.findByRole('link', { name: /پارچ فیروزه‌ای/ })).toHaveAttribute(
    'href',
    '/stores/shop-a/products/pitcher',
  );
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'category-id' } });
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'سفال' } });
  fireEvent.click(screen.getByRole('button', { name: 'جست‌وجو' }));
  await waitFor(() => {
    expect(fetchProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({
        merchantId: merchant.id,
        categoryId: 'category-id',
        q: 'سفال',
        page: 1,
      }),
    );
  });
  expect(fetchProducts.mock.calls.every(([params]) => params?.merchantId === merchant.id)).toBe(
    true,
  );
});
