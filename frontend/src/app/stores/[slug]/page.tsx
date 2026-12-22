import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMerchantPublicProfile } from '../../../lib/storefront';
import { ApiError, fetchApi } from '../../../lib/api';
import { getProducts } from '../../../lib/products';
import type { Category } from '../../../lib/types';
import { publicMetadata, noIndex } from '../../../lib/site';
import StorefrontClient from './StorefrontClient';

interface Props {
  params: Promise<{ slug: string }>;
}

async function profile(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  try {
    return await getMerchantPublicProfile(slug);
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const merchant = await profile(slug);
  if (!merchant) return noIndex;
  return publicMetadata(
    '/stores/' + merchant.slug,
    merchant.displayName,
    merchant.bio || 'محصولات و درخواست سفارش از ' + merchant.displayName + ' در دکان‌لینک',
  );
}

export default async function StorePage({ params }: Props) {
  const { slug } = await params;
  const merchant = await profile(slug);
  if (!merchant) notFound();
  const [initial, categories] = await Promise.all([
    getProducts({ merchantId: merchant.id, page: 1, pageSize: 12 }).catch(() => null),
    fetchApi<Category[]>('/public/categories?merchantSlug=' + encodeURIComponent(merchant.slug), {
      cache: 'no-store',
    }).catch(() => []),
  ]);
  return (
    <StorefrontClient
      key={merchant.id}
      merchant={merchant}
      initial={initial}
      categories={categories}
    />
  );
}
