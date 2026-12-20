import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ProductDetailClient from '@/app/products/[slug]/ProductDetailClient';
import MediaUploader from '@/components/MediaUploader';
import AuthForm from '@/components/AuthForm';
import { getProductByStoreAndSlug } from '@/lib/products';
import { getProductMedia } from '@/lib/admin-media';
import { requestOtp, verifyOtp } from '@/lib/auth';

jest.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'shop-b', productSlug: 'cup' }),
  usePathname: () => '/stores/shop-b/products/cup',
}));
jest.mock('@/lib/products', () => ({
  getProductByStoreAndSlug: jest.fn(),
  getProductBySlug: jest.fn(),
}));
jest.mock('@/lib/admin-media', () => ({ getProductMedia: jest.fn() }));
jest.mock('@/lib/auth', () => ({ verifyOtp: jest.fn(), requestOtp: jest.fn() }));

it('loads the scoped product with one price unit and escapes merchant text in structured data', async () => {
  const title = 'لیوان </script> نمونه';
  (getProductByStoreAndSlug as jest.Mock).mockResolvedValue({
    id: 'cup-id',
    merchantSlug: 'shop-b',
    slug: 'cup',
    title,
    priceAmount: 89000,
    priceCurrency: 'IRR',
    availabilityStatus: 'out_of_stock',
    status: 'published',
  });
  const { container } = render(<ProductDetailClient />);
  expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  expect(getProductByStoreAndSlug).toHaveBeenCalledWith('shop-b', 'cup');
  expect(screen.getByText('۸۹٬۰۰۰ ریال')).toBeInTheDocument();
  const data = container.querySelector('script[type="application/ld+json"]')?.textContent ?? '';
  expect(data).not.toContain('</script>');
  expect(JSON.parse(data).offers.availability).toBe('https://schema.org/OutOfStock');
  expect(screen.queryByRole('button', { name: 'ثبت درخواست سفارش' })).toBeNull();
});

it('previews the URL returned by the authenticated image endpoint', async () => {
  (getProductMedia as jest.Mock).mockResolvedValue([
    { id: 'img', url: '/uploads/isolated/item.png' },
  ]);
  const { container } = render(<MediaUploader productId="cup-id" />);
  await waitFor(() => {
    expect(container.querySelector('img')).toHaveAttribute('src', '/uploads/isolated/item.png');
  });
});

it('allows an invited member to use an already issued code without requesting an SMS', async () => {
  const onSuccess = jest.fn();
  (verifyOtp as jest.Mock).mockResolvedValue({});
  render(<AuthForm title="ورود" onSuccess={onSuccess} />);
  expect(screen.queryByRole('button', { name: 'ارسال کد تأیید' })).toBeNull();
  const phone = screen.getByLabelText('شماره موبایل');
  fireEvent.change(phone, { target: { value: '۰۹۰۰۰۰۰۰۰۰۱' } });
  fireEvent.click(screen.getByRole('button', { name: 'کد ورود دارم' }));
  const code = screen.getByLabelText('کد تأیید');
  fireEvent.change(code, { target: { value: '۳۲۱۴۵۶' } });
  fireEvent.click(screen.getByRole('button', { name: 'تأیید و ادامه' }));
  await waitFor(() => {
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
  expect(verifyOtp).toHaveBeenCalledWith('۰۹۰۰۰۰۰۰۰۰۱', '۳۲۱۴۵۶');
  expect(requestOtp).not.toHaveBeenCalled();
});
