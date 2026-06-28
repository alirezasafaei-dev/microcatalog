// ProductCard component - Mobile-first responsive product card
'use client';

import Link from 'next/link';
import Image from 'next/image';
import type { Product } from '@/lib/types';

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('fa-IR').format(amount);
  };

  const availabilityLabel = {
    in_stock: 'موجود',
    out_of_stock: 'ناموجود',
    preorder: 'پیش‌سفارش',
  }[product.availabilityStatus];

  const availabilityColor = {
    in_stock: 'text-green-600',
    out_of_stock: 'text-red-600',
    preorder: 'text-yellow-600',
  }[product.availabilityStatus];

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group block bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden border border-gray-200"
    >
      {/* Product Image */}
      <div className="relative aspect-square bg-gray-100 overflow-hidden">
        {product.thumbnail ? (
          <Image
            src={product.thumbnail.url}
            alt={product.thumbnail.alt || product.title}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-200"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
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

      {/* Product Info */}
      <div className="p-4">
        {/* Category */}
        {product.category && <p className="text-xs text-gray-500 mb-1">{product.category.name}</p>}

        {/* Title */}
        <h3 className="text-sm font-medium text-gray-900 mb-2 line-clamp-2 min-h-[2.5rem]">
          {product.title}
        </h3>

        {/* Price */}
        <div className="flex items-center justify-between mb-2">
          <div className="text-lg font-bold text-gray-900">
            {formatPrice(product.priceAmount)} {product.priceCurrency}
          </div>
        </div>

        {/* Availability Status */}
        <div className={`text-xs font-medium ${availabilityColor}`}>{availabilityLabel}</div>
      </div>
    </Link>
  );
}
