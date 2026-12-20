import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Footer from '@/components/Footer';
import TrackOrderPage from '@/app/track/page';
import { getPublicOrderStatus } from '@/lib/orders';

jest.mock('@/lib/orders', () => ({ getPublicOrderStatus: jest.fn() }));

describe('TrackOrderPage', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('tracks an entered code and shows only the public status', async () => {
    (getPublicOrderStatus as jest.Mock).mockResolvedValue({ status: 'confirmed' });
    render(<TrackOrderPage />);
    fireEvent.change(screen.getByLabelText('کد پیگیری'), {
      target: { value: '0123456789abcdef0123456789abcdef' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'پیگیری' }));
    await waitFor(() => {
      expect(screen.getByText('تأیید شده')).toBeInTheDocument();
    });
    expect(screen.queryByText('شماره تماس')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('کد پیگیری'), { target: { value: 'another' } });
    expect(screen.queryByText('تأیید شده')).not.toBeInTheDocument();
  });

  it('lets a returning shopper find the status form without a receipt link', () => {
    render(<Footer />);
    expect(screen.getByRole('link', { name: 'پیگیری درخواست' })).toHaveAttribute('href', '/track');
    expect(screen.queryByRole('link', { name: 'شروع رایگان' })).toBeNull();
  });
});
