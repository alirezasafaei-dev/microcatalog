import { render, screen } from '@testing-library/react';
import ProductGrid from '@/components/ProductGrid';

const mockProduct = {
  id: '1',
  slug: 'test',
  title: 'Test Product',
  summary: '',
  description: '',
  status: 'published' as const,
  priceAmount: 1000,
  priceCurrency: 'IRR',
  availabilityStatus: 'in_stock' as const,
  createdAt: '2026-01-01T00:00:00Z',
};

describe('ProductGrid', () => {
  it('renders products', () => {
    render(<ProductGrid products={[mockProduct]} />);
    expect(screen.getByText('Test Product')).toBeInTheDocument();
  });

  it('shows loading skeleton when loading', () => {
    const { container } = render(<ProductGrid products={[]} loading={true} />);
    const skeletons = container.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBe(8);
  });

  it('shows empty state when no products', () => {
    render(<ProductGrid products={[]} />);
    expect(screen.getByText('محصولی یافت نشد')).toBeInTheDocument();
  });
});
