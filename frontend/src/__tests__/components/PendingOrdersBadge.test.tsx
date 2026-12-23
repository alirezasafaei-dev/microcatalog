import { render, screen, waitFor } from '@testing-library/react';
import PendingOrdersBadge from '@/components/PendingOrdersBadge';
import { getPendingOrderCount } from '@/lib/orders';

jest.mock('@/lib/orders', () => ({ getPendingOrderCount: jest.fn() }));

it('updates pending order count immediately after a seller decision', async () => {
  (getPendingOrderCount as jest.Mock).mockResolvedValueOnce(2).mockResolvedValueOnce(0);
  render(<PendingOrdersBadge />);
  expect(await screen.findByText('۲')).toBeInTheDocument();
  window.dispatchEvent(new Event('dokanlink:orders-updated'));
  await waitFor(() => {
    expect(screen.queryByText('۲')).not.toBeInTheDocument();
  });
});
