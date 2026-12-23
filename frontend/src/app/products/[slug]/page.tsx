import { notFound } from 'next/navigation';
import { productMetadata, publishedProduct } from '../../../lib/product-page';
import ProductDetailClient from './ProductDetailClient';

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  return productMetadata((await params).slug);
}
export default async function ProductDetailPage({ params }: Props) {
  const product = await publishedProduct((await params).slug);
  if (!product) notFound();
  return <ProductDetailClient key={product.id} initial={product} />;
}
