'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProductGrid from '@/components/ProductGrid';
import FilterBar from '@/components/FilterBar';
import Pagination from '@/components/Pagination';
import SiteIcon from '@/components/SiteIcon';
import CopyButton from '@/components/CopyButton';
import { siteUrl } from '@/lib/site';
import { getProducts, type ProductListResponse } from '@/lib/products';
import type { MerchantPublicProfile } from '@/lib/storefront';
import type { Category } from '@/lib/types';

interface Props {
  merchant: MerchantPublicProfile;
  initial: ProductListResponse | null;
  categories: Category[];
}

export default function StorefrontClient({ merchant, initial, categories }: Props) {
  const [page, setPage] = useState(1);
  const [category, select] = useState<string | null>(null);
  const [query, search] = useState('');
  const [attempt, retry] = useState(0);
  const [list, setList] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(!initial);
  const { address, contactPhone, contactWhatsapp } = merchant.settings ?? {};

  useEffect(() => {
    if (page === 1 && !category && !query && !attempt) {
      setList(initial);
      setLoading(false);
      setFailed(!initial);
      return;
    }
    let current = true;
    setLoading(true);
    setFailed(false);
    void getProducts({
      merchantId: merchant.id,
      page,
      pageSize: 12,
      q: query || undefined,
      categoryId: category || undefined,
    })
      .then((result) => {
        if (current) setList(result);
      })
      .catch(() => {
        if (current) {
          setList(null);
          setFailed(true);
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [merchant.id, page, category, query, attempt, initial]);

  return (
    <main className="dl-container dl-article dl-wide">
      <header className="dl-intro">
        <div className="dl-kicker">ویترین فروشنده</div>
        <h1 className="break-words">{merchant.displayName}</h1>
        {merchant.bio && <p className="whitespace-pre-wrap break-words">{merchant.bio}</p>}
        <div className="flex items-center flex-wrap gap-x-6 text-sm mt-4">
          {address && <span className="break-words">{address}</span>}
          {contactPhone && (
            <a className="dl-textlink" href={'tel:' + contactPhone}>
              تماس <bdi dir="ltr">{contactPhone}</bdi>
            </a>
          )}
          {contactWhatsapp && (
            <a
              className="dl-textlink"
              href={'https://wa.me/' + contactWhatsapp.replace(/\D/g, '')}
              target="_blank"
              rel="noopener noreferrer"
            >
              واتس‌اپ فروشگاه
            </a>
          )}
          <CopyButton
            key={merchant.slug}
            label="کپی لینک ویترین"
            value={siteUrl.origin + '/stores/' + merchant.slug}
          />
        </div>
      </header>
      <FilterBar
        categories={categories}
        selectedCategory={category}
        searchQuery={query}
        onSearchChange={(value) => {
          setPage(1);
          search(value.trim());
        }}
        onCategoryChange={(id) => {
          setPage(1);
          select(id);
        }}
      />
      <h2 aria-live="polite">
        محصولات{' '}
        {list && !loading && !failed ? '(' + list.meta.total.toLocaleString('fa-IR') + ')' : ''}
      </h2>
      {failed ? (
        <div role="alert" className="dl-note">
          محصولات بارگذاری نشدند. <button onClick={() => retry((x) => x + 1)}>تلاش مجدد</button>
        </div>
      ) : loading ? (
        <ProductGrid products={[]} loading />
      ) : !list?.products.length && !category && !query ? (
        <div className="dl-note">هنوز کالایی در این ویترین منتشر نشده است.</div>
      ) : (
        <>
          <ProductGrid products={list?.products || []} />
          <div className="mt-6">
            <Pagination
              currentPage={page}
              totalPages={list?.meta.totalPages || 1}
              onPageChange={setPage}
            />
          </div>
        </>
      )}
      <Link href="/track" className="dl-textlink mt-8">
        <SiteIcon name="orders" />
        پیگیری درخواست سفارش
      </Link>
    </main>
  );
}
