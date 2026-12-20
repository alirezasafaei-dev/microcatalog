import { render, screen } from '@testing-library/react';
import ProductCard from '@/components/ProductCard';

const mockProduct = {
  id: '1',
  slug: 'test-phone',
  title: 'گوشی تست',
  summary: 'یک گوشی تستی',
  description: 'توضیحات کامل',
  status: 'published' as const,
  priceAmount: 100000000,
  priceCurrency: 'IRR',
  category: { id: 'cat-1', name: 'موبایل' },
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('ProductCard', () => {
  it('renders product title and price', () => {
    render(<ProductCard product={mockProduct} />);
    expect(screen.getByText('گوشی تست')).toBeInTheDocument();
    expect(screen.getByText('۱۰۰٬۰۰۰٬۰۰۰ ریال')).toBeInTheDocument();
  });

  it('labels stock and treats an unreadable legacy price as unavailable', () => {
    render(
      <ProductCard product={{ ...mockProduct, availabilityStatus: 'in_stock', priceAmount: 0 }} />,
    );
    expect(screen.getByText('موجود')).toBeInTheDocument();
    expect(screen.getByText('قیمت ثبت نشده')).toBeInTheDocument();
    expect(screen.queryByText('۰ ریال')).toBeNull();
  });

  it('renders category name', () => {
    render(<ProductCard product={mockProduct} />);
    expect(screen.getByText('موبایل')).toBeInTheDocument();
  });

  it('links to product detail page', () => {
    render(<ProductCard product={mockProduct} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/products/test-phone');
  });

  it('shows placeholder when no thumbnail', () => {
    const { container } = render(<ProductCard product={mockProduct} />);
    const placeholders = container.querySelectorAll('svg');
    expect(placeholders.length).toBeGreaterThan(0);
  });

  it('keeps the storefront URL available for an out-of-stock item', () => {
    render(
      <ProductCard
        product={{ ...mockProduct, merchantSlug: 'shop-b', availabilityStatus: 'out_of_stock' }}
      />,
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/stores/shop-b/products/test-phone');
    expect(screen.getByText('ناموجود')).toBeInTheDocument();
  });
});
