'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { getProductBySlug, getProductByStoreAndSlug } from '@/lib/products';
import Breadcrumbs from '@/components/Breadcrumbs';
import OrderRequestForm from '@/components/OrderRequestForm';
import type { Product } from '@/lib/types';

export default function ProductDetailClient() {
  const params = useParams();
  const scoped = typeof params.productSlug === 'string';
  const slug = String(scoped ? params.productSlug : (params.slug ?? ''));
  const merchantSlug = scoped ? String(params.slug) : '';
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    async function loadProduct() {
      setError(null);
      try {
        setLoading(true);
        const productData = merchantSlug
          ? await getProductByStoreAndSlug(merchantSlug, slug)
          : await getProductBySlug(slug);
        if (current) setProduct(productData);
      } catch {
        if (current) setError('محصول یافت نشد');
      } finally {
        if (current) setLoading(false);
      }
    }

    if (slug) {
      void loadProduct();
    }
    return () => {
      current = false;
    };
  }, [merchantSlug, slug]);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('fa-IR').format(amount);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">در حال بارگذاری...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">محصول یافت نشد</h3>
          <p className="mt-1 text-sm text-gray-500">محصولی با این مشخصات موجود نیست.</p>
          <Link
            href="/"
            className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            بازگشت به کاتالوگ
          </Link>
        </div>
      </div>
    );
  }

  const firstImage = product.media?.[0];

  return (
    <main className="min-h-screen bg-gray-50">
      {/* JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.title,
            description: product.summary || product.description || '',
            category: product.category?.name,
            offers:
              product.priceAmount > 0
                ? {
                    '@type': 'Offer',
                    price: product.priceAmount,
                    priceCurrency: product.priceCurrency,
                    availability:
                      product.availabilityStatus === 'in_stock'
                        ? 'https://schema.org/InStock'
                        : 'https://schema.org/OutOfStock',
                  }
                : undefined,
            ...(firstImage && {
              image: firstImage.url,
            }),
          }).replace(/</g, '\\u003c'),
        }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumbs />

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 p-6">
            {/* Image */}
            <div>
              {firstImage ? (
                <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                  <img
                    src={firstImage.url}
                    alt={firstImage.alt || product.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="aspect-square bg-gray-100 rounded-lg flex items-center justify-center">
                  <svg
                    className="w-24 h-24 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
              )}

              {/* Thumbnail gallery */}
              {(product.media?.length || 0) > 1 && (
                <div className="flex gap-2 mt-3 overflow-x-auto">
                  {product.media?.map((img, i) => (
                    <div
                      key={img.id}
                      className="w-16 h-16 rounded-md overflow-hidden border border-gray-200 shrink-0"
                    >
                      <img
                        src={img.url}
                        alt={img.alt || `تصویر ${i + 1}`}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Info */}
            <div>
              {product.category && (
                <p className="text-sm text-blue-600 mb-2">{product.category.name}</p>
              )}
              <h1 className="text-3xl font-bold text-gray-900 mb-4">{product.title}</h1>
              {product.summary && <p className="text-gray-600 mb-6">{product.summary}</p>}

              <div className="mb-6">
                <div className="text-3xl font-bold text-gray-900">
                  {product.priceAmount > 0
                    ? `${formatPrice(product.priceAmount)} ${product.priceCurrency === 'IRR' ? 'ریال' : product.priceCurrency}`
                    : 'قیمت ثبت نشده'}
                </div>
                {product.availabilityStatus === 'in_stock' && (
                  <p className="mt-2 text-sm text-green-700">موجود</p>
                )}
              </div>

              {product.description && (
                <div className="mb-6">
                  <h2 className="text-lg font-medium text-gray-900 mb-2">توضیحات</h2>
                  <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap">
                    {product.description}
                  </p>
                </div>
              )}

              <div className="mt-8 pt-6 border-t border-gray-200 space-y-3">
                {/* Share button */}
                <button
                  onClick={() => {
                    if (navigator.share) {
                      void navigator.share({ title: product.title, url: window.location.href });
                    } else {
                      void navigator.clipboard.writeText(window.location.href);
                      alert('لینک کپی شد!');
                    }
                  }}
                  className="inline-flex items-center justify-center w-full px-6 py-3 bg-gray-100 text-gray-700 font-medium rounded-md hover:bg-gray-200 transition-colors"
                >
                  <svg
                    className="w-5 h-5 ms-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                    />
                  </svg>
                  اشتراک‌گذاری
                </button>

                <OrderRequestForm key={product.id} product={product} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
