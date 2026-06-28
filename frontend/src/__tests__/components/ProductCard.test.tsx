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
  availabilityStatus: 'in_stock' as const,
  category: { id: 'cat-1', name: 'موبایل' },
  createdAt: '2026-01-01T00:00:00Z',
};

describe('ProductCard', () => {
  it('renders product title and price', () => {
    render(<ProductCard product={mockProduct} />);
    expect(screen.getByText('گوشی تست')).toBeInTheDocument();
    expect(screen.getByText('۱۰۰٬۰۰۰٬۰۰۰ IRR')).toBeInTheDocument();
  });

  it('renders category name', () => {
    render(<ProductCard product={mockProduct} />);
    expect(screen.getByText('موبایل')).toBeInTheDocument();
  });

  it('renders availability status', () => {
    render(<ProductCard product={mockProduct} />);
    expect(screen.getByText('موجود')).toBeInTheDocument();
  });

  it('renders out of stock status', () => {
    const outOfStock = { ...mockProduct, availabilityStatus: 'out_of_stock' as const };
    render(<ProductCard product={outOfStock} />);
    expect(screen.getByText('ناموجود')).toBeInTheDocument();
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
});
