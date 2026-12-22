import { ApiError } from './api';
import { getProductBySlug, getProductByStoreAndSlug } from './products';
import { publicMetadata, noIndex } from './site';

export async function publishedProduct(slug: string, merchant?: string) {
  const valid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (!valid.test(slug) || (merchant !== undefined && !valid.test(merchant))) return null;
  try {
    return await (merchant ? getProductByStoreAndSlug(merchant, slug) : getProductBySlug(slug));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
}
export async function productMetadata(slug: string, merchant?: string) {
  const product = await publishedProduct(slug, merchant);
  if (!product?.merchantSlug) return noIndex;
  return publicMetadata(
    '/stores/' + product.merchantSlug + '/products/' + product.slug,
    product.title,
    (product.summary || product.description || 'معرفی و درخواست سفارش ' + product.title).slice(
      0,
      200,
    ),
    product.media?.[0]?.url,
  );
}
