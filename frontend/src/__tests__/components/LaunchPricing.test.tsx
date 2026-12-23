import { render, screen } from '@testing-library/react';
import PricingPage from '@/app/pricing/page';
import { getPublicPlans } from '@/lib/billing';

jest.mock('@/lib/billing', () => ({ getPublicPlans: jest.fn() }));

test('launch pricing displays free access, capacity, and the real expiry from the API', async () => {
  (getPublicPlans as jest.Mock).mockResolvedValue([
    {
      code: 'launch',
      name: 'دورهٔ آغاز فعالیت',
      priceMonthlyToman: 0,
      productLimit: 20,
      storageLimitMb: 50,
      description: 'رایگان',
      formattedPrice: 'رایگان',
      launchEndsAt: '2027-01-23T00:00:00.000Z',
    },
  ]);
  render(await PricingPage());
  expect(screen.getByText(/تا ۲۰ محصول/)).toBeInTheDocument();
  expect(screen.getByText(/پایان دوره/)).toBeInTheDocument();
  expect(screen.queryByText(/تومان در ماه/)).not.toBeInTheDocument();
});
