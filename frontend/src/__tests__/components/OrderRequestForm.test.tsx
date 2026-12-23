import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OrderRequestForm } from '@/components/OrderRequestForm';
import { submitPublicOrder } from '@/lib/orders';
import type { Product } from '@/lib/types';

jest.mock('@/lib/orders', () => ({
  submitPublicOrder: jest.fn(),
  OrderApiError: jest.requireActual('@/lib/orders').OrderApiError,
}));

const product = {
  id: 'product-1',
  title: 'کالای آزمایشی',
  slug: 'test-product',
  status: 'published',
  priceAmount: 120000,
  priceCurrency: 'IRR',
  merchantSlug: 'demo-store',
  availabilityStatus: 'in_stock',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
} as unknown as Product;

describe('OrderRequestForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sessionStorage.clear();
  });
  it('does not submit an unavailable product', () => {
    render(
      <OrderRequestForm product={{ ...product, availabilityStatus: 'out_of_stock' } as Product} />,
    );
    expect(screen.getByText('این کالا فعلاً ناموجود است')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ثبت درخواست سفارش' })).not.toBeInTheDocument();
  });

  it('requires loading the new price before accepting another submit', async () => {
    const { OrderApiError } = jest.requireActual('@/lib/orders');
    const submit = jest.mocked(submitPublicOrder);
    submit.mockRejectedValueOnce(new OrderApiError({ code: 'PRICE_CHANGED', message: 'changed' }));
    render(<OrderRequestForm product={product} />);
    fireEvent.change(screen.getByLabelText('شماره تماس'), { target: { value: '۰۹۰۰۰۰۰۰۰۰۱' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت درخواست سفارش' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'مشاهدهٔ قیمت جدید' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'تلاش دوباره با همان درخواست' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('درخواست شما ثبت شد')).not.toBeInTheDocument();
  });

  it('keeps one idempotency key across an uncertain retry and shows no false success', async () => {
    const submit = submitPublicOrder as jest.MockedFunction<typeof submitPublicOrder>;
    submit.mockRejectedValueOnce(new Error('network unreachable')).mockResolvedValueOnce({
      trackingCode: '0123456789abcdef0123456789abcdef',
      status: 'pending',
    });
    const randomUuid = jest
      .spyOn(global.crypto, 'randomUUID')
      .mockReturnValue('aa5c4bc3-bbf2-487d-a3db-b753d68c28d1');

    render(<OrderRequestForm product={product} />);
    fireEvent.change(screen.getByLabelText('شماره تماس'), { target: { value: '09121234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت درخواست سفارش' }));
    await screen.findByText(
      'نتیجهٔ ثبت مشخص نیست. برای بازیابی رسید، همان اطلاعات را دوباره بفرستید.',
    );
    expect(screen.queryByText('درخواست شما ثبت شد')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره با همان درخواست' }));
    await waitFor(() => {
      expect(screen.getByText('درخواست شما ثبت شد')).toBeInTheDocument();
    });
    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit.mock.calls[0][1].idempotencyKey).toBe('aa5c4bc3-bbf2-487d-a3db-b753d68c28d1');
    expect(submit.mock.calls[1][1].idempotencyKey).toBe('aa5c4bc3-bbf2-487d-a3db-b753d68c28d1');
    randomUuid.mockRestore();
  });
});
