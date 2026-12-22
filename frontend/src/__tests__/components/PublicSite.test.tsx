import { fireEvent, render, screen, within } from '@testing-library/react';
import HomePage from '@/app/page';
import SiteFrame from '@/components/SiteFrame';
import Footer from '@/components/Footer';
import ShowcaseGrid from '@/app/showcase/ShowcaseGrid';
import SampleProduct from '@/app/showcase/[slug]/page';
import { collection } from '@/lib/showcase';
import { pageMetadata, publicPages, siteUrl } from '@/lib/site';
import { productSlug, priceInput } from '@/lib/catalog-input';

jest.mock('next/navigation', () => ({ usePathname: () => '/' }));

it('links to all public information and permits keyboard dismissal of the mobile menu', () => {
  render(
    <SiteFrame footer={<Footer />}>
      <HomePage />
    </SiteFrame>,
  );
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  const routes = new Set(screen.getAllByRole('link').map((a) => a.getAttribute('href')));
  for (const path of Object.keys(publicPages)) expect(routes.has(path)).toBe(true);
  expect(routes).not.toContain('/signup');
  expect(screen.getByText(/ورود فروشندگان دعوتی است/)).toBeInTheDocument();
  const button = screen.getByRole('button', { name: 'باز کردن فهرست' });
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(button).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'ماگ راه‌راه آبی' }));
  expect(screen.getByRole('link', { name: 'مشاهدهٔ ماگ راه‌راه آبی' })).toHaveAttribute(
    'href',
    '/showcase/cup',
  );
});

it('has distinct branded metadata and a canonical for every public page', () => {
  const titles = new Set();
  for (const path of Object.keys(publicPages) as (keyof typeof publicPages)[]) {
    const meta = pageMetadata(path);
    expect(String(meta.alternates?.canonical)).toBe(new URL(path, siteUrl).href);
    expect(String(meta.openGraph?.url)).toBe(new URL(path, siteUrl).href);
    expect(
      typeof meta.title === 'object' &&
        meta.title &&
        'absolute' in meta.title &&
        meta.title.absolute,
    ).toContain('دکان‌لینک');
    titles.add(JSON.stringify(meta.title));
  }
  expect(titles.size).toBe(Object.keys(publicPages).length);
});

it('filters the read-only collection by category or Arabic keyboard text and clears a missed search', () => {
  render(<ShowcaseGrid />);
  expect(screen.getAllByRole('link')).toHaveLength(collection.length);
  fireEvent.click(screen.getByRole('button', { name: 'پذیرایی' }));
  expect(screen.getAllByRole('link')).toHaveLength(2);
  const q = screen.getByRole('searchbox');
  fireEvent.change(q, { target: { value: 'كاسه' } });
  expect(screen.getByRole('link')).toHaveAttribute('href', '/showcase/bowl');
  fireEvent.change(q, { target: { value: 'لیوان' } });
  fireEvent.click(screen.getByRole('button', { name: 'نمایش همهٔ کالاها' }));
  expect(q).toHaveValue('');
  expect(screen.getAllByRole('link')).toHaveLength(collection.length);
});

it('cannot send a request or claim that a sample product is available', async () => {
  for (const item of collection) {
    const view = render(await SampleProduct({ params: Promise.resolve({ slug: item.slug }) }));
    const page = within(view.container);
    expect(page.getByRole('heading', { level: 1 })).toHaveTextContent(item.title);
    expect(page.queryByRole('button')).toBeNull();
    expect(page.queryByRole('textbox')).toBeNull();
    expect(
      view.container.querySelector('[itemtype],script[type="application/ld+json"]'),
    ).toBeNull();
    expect(page.getByText(/سفارشی برای فروشنده ثبت نمی‌شود/)).toBeInTheDocument();
    view.unmount();
  }
});

it('normalizes Persian and Arabic amounts without dropping decimal points or signs', () => {
  expect(priceInput('۱۲۳٬٤٥٦')).toBe('123456');
  expect(priceInput('۱.۵')).toBe('1.5');
  expect(priceInput('-۱۰')).toBe('-10');
  expect(productSlug(' Blue Cup / 12 ')).toBe('blue-cup-12');
  expect(productSlug('نام فارسی')).toBe('');
});
