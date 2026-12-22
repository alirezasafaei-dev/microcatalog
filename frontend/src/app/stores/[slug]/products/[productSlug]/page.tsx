import { notFound } from 'next/navigation';
import { productMetadata, publishedProduct } from '../../../../../lib/product-page';
import ProductDetailClient from '@/app/products/[slug]/ProductDetailClient';

type Props = { params: Promise<{ slug: string; productSlug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug, productSlug } = await params;
  return productMetadata(productSlug, slug);
}
export default async function StoreProductPage({ params }: Props) {
  const { slug, productSlug } = await params;
  const product = await publishedProduct(productSlug, slug);
  if (!product) notFound();
  return <ProductDetailClient key={product.id} initial={product} />;
}
