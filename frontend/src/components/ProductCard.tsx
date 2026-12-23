// ProductCard component - Mobile-first responsive product card with real images
'use client';

import Link from 'next/link';
import type { DisplayProduct } from '@/lib/showcase';

interface ProductCardProps {
  product: DisplayProduct;
  showcase?: boolean;
}

export default function ProductCard({ product, showcase }: ProductCardProps) {
  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('fa-IR').format(amount);
  };

  const firstImage = product.media?.[0];
  const productHref = showcase
    ? '/showcase/' + product.slug
    : product.merchantSlug
      ? `/stores/${product.merchantSlug}/products/${product.slug}`
      : `/products/${product.slug}`;

  return (
    <Link
      href={productHref}
      prefetch={false}
      className="dl-product-card group block bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden border border-gray-200"
    >
      <div className="relative aspect-square bg-gray-100 overflow-hidden">
        {firstImage ? (
          <img
            src={firstImage.url}
            alt={firstImage.alt || product.title}
            width="640"
            height="640"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400">
            <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
        )}
      </div>

      <div className="p-4">
        {product.category && <p className="text-xs text-gray-500 mb-1">{product.category.name}</p>}
        <h3 className="text-sm font-medium text-gray-900 mb-2 line-clamp-2 min-h-[2.5rem] break-words">
          {product.title}
        </h3>
        <div className="flex flex-wrap items-center justify-between gap-1">
          <div className="text-lg font-bold text-gray-900">
            {product.priceAmount > 0
              ? `${formatPrice(product.priceAmount)} ${product.priceCurrency === 'IRR' ? 'ریال' : product.priceCurrency}`
              : 'قیمت ثبت نشده'}
          </div>
          {product.availabilityStatus === 'in_stock' && (
            <span className="text-xs text-green-700">موجود</span>
          )}
          {product.availabilityStatus && product.availabilityStatus !== 'in_stock' && (
            <span className="text-xs text-amber-700">ناموجود</span>
          )}
        </div>
      </div>
    </Link>
  );
}
