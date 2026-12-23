import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AdminOrdersPage from '@/app/admin/orders/page';
import { downloadAdminOrders, getAdminOrders, updateAdminOrderStatus } from '@/lib/orders';

jest.mock('@/lib/orders', () => ({
  getAdminOrders: jest.fn(),
  updateAdminOrderStatus: jest.fn(),
  downloadAdminOrders: jest.fn(),
}));

describe('AdminOrdersPage', () => {
  it('distinguishes a failed list from an empty shop and supports a manual retry', async () => {
    (getAdminOrders as jest.Mock)
      .mockRejectedValueOnce(new Error('gateway'))
      .mockResolvedValueOnce({ items: [], meta: { page: 1, totalPages: 0 } });
    render(<AdminOrdersPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('بارگذاری درخواست‌ها ناموفق بود');
    expect(screen.queryByText('درخواستی ثبت نشده است.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }));
    expect(await screen.findByText('درخواستی ثبت نشده است.')).toBeInTheDocument();
  });

  it.each([
    ['PDF', 'pdf'],
    ['اکسل', 'xlsx'],
    ['CSV', 'csv'],
  ])('downloads all orders as %s and prevents repeat clicks', async (label, format) => {
    (getAdminOrders as jest.Mock).mockResolvedValueOnce({ items: [], meta: { totalPages: 0 } });
    (downloadAdminOrders as jest.Mock).mockResolvedValueOnce(undefined);
    render(<AdminOrdersPage />);
    await screen.findByText('درخواستی ثبت نشده است.');
    fireEvent.click(screen.getByRole('button', { name: 'دریافت ' + label }));
    expect(screen.getByRole('button', { name: 'در حال ساخت…' })).toBeDisabled();
    expect(downloadAdminOrders).toHaveBeenLastCalledWith(format);
    expect(await screen.findByText(/پوشهٔ دانلودها/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'دریافت ' + label })).toBeEnabled();
  });

  it('keeps orders visible after a failed download', async () => {
    (getAdminOrders as jest.Mock).mockResolvedValueOnce({ items: [], meta: { totalPages: 0 } });
    (downloadAdminOrders as jest.Mock).mockRejectedValueOnce(new Error('تلاش دوباره'));
    render(<AdminOrdersPage />);
    await screen.findByText('درخواستی ثبت نشده است.');
    fireEvent.click(screen.getByRole('button', { name: 'دریافت اکسل' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('تلاش دوباره');
    expect(screen.getByRole('button', { name: 'دریافت PDF' })).toBeEnabled();
    expect(screen.getByText('درخواستی ثبت نشده است.')).toBeInTheDocument();
  });

  it('refreshes a decision after an uncertain response and never offers to decide it twice', async () => {
    const row = {
      id: 'order-b',
      productTitle: 'آزمایشی',
      createdAt: '2026-01-01T00:00:00.000Z',
      quantity: 1,
      priceAmount: 20,
      contactPhone: '',
      status: 'pending',
    };
    (getAdminOrders as jest.Mock)
      .mockResolvedValueOnce({ items: [row], meta: { totalPages: 1 } })
      .mockResolvedValueOnce({ items: [{ ...row, status: 'confirmed' }], meta: { totalPages: 1 } });
    (updateAdminOrderStatus as jest.Mock).mockRejectedValueOnce(new Error('lost response'));
    render(<AdminOrdersPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'تأیید' }));
    expect(await screen.findByText('تأیید شده')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'رد' })).toBeNull();
  });

  it('shows only the current merchant orders and transitions a pending request', async () => {
    (getAdminOrders as jest.Mock).mockResolvedValue({
      items: [
        {
          id: 'order-a',
          productTitle: 'محصول اول',
          quantity: 2,
          priceAmount: 120000,
          priceCurrency: 'IRR',
          contactPhone: '+989121234567',
          status: 'pending',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
    (updateAdminOrderStatus as jest.Mock).mockResolvedValue({ id: 'order-a', status: 'confirmed' });
    render(<AdminOrdersPage />);
    const title = await screen.findByText('محصول اول');
    expect(title.textContent).toBe('محصول اول');
    expect(title.closest('td')?.querySelector('time')).toHaveAttribute(
      'datetime',
      '2026-01-01T00:00:00.000Z',
    );
    fireEvent.click(screen.getByRole('button', { name: 'تأیید' }));
    await waitFor(() => {
      expect(updateAdminOrderStatus).toHaveBeenCalledWith('order-a', 'confirmed');
    });
  });
});
