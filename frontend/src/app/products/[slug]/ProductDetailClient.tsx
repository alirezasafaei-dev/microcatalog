'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { getProductBySlug } from '@/lib/products';
import type { Product } from '@/lib/types';
import ImageGallery from '@/components/ImageGallery';

export default function ProductDetailClient() {
  const params = useParams();
  const slug = params.slug as string;
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadProduct() {
      try {
        setLoading(true);
        const productData = await getProductBySlug(slug);
        setProduct(productData);
      } catch (err) {
        setError('محصول یافت نشد');
        console.error('Failed to load product:', err);
      } finally {
        setLoading(false);
      }
    }

    if (slug) {
      void loadProduct();
    }
  }, [slug]);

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
          <a
            href="/"
            className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            بازگشت به کاتالوگ
          </a>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <nav className="mb-8 text-sm">
          <a href="/" className="text-blue-600 hover:text-blue-800">
            کاتالوگ
          </a>
          <span className="mx-2 text-gray-400">/</span>
          <span className="text-gray-600">{product.title}</span>
        </nav>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 p-6">
            <div>
              {product.media && product.media.length > 0 ? (
                <ImageGallery media={product.media} title={product.title} />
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
            </div>

            <div>
              {product.category && (
                <p className="text-sm text-blue-600 mb-2">{product.category.name}</p>
              )}

              <h1 className="text-3xl font-bold text-gray-900 mb-4">{product.title}</h1>

              {product.summary && <p className="text-gray-600 mb-6">{product.summary}</p>}

              <div className="mb-6">
                <div className="text-3xl font-bold text-gray-900">
                  {formatPrice(product.priceAmount)} {product.priceCurrency}
                </div>
              </div>

              {product.description && (
                <div className="mb-6">
                  <h2 className="text-lg font-medium text-gray-900 mb-2">توضیحات</h2>
                  <div className="prose prose-sm text-gray-600">{product.description}</div>
                </div>
              )}

              {product.attributes && product.attributes.length > 0 && (
                <div className="mb-6">
                  <h2 className="text-lg font-medium text-gray-900 mb-2">ویژگی‌ها</h2>
                  <dl className="grid grid-cols-1 gap-2">
                    {product.attributes.map((attr) => (
                      <div key={attr.key} className="flex">
                        <dt className="w-1/3 text-gray-500">{attr.label}:</dt>
                        <dd className="w-2/3 text-gray-900">{attr.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <div className="mt-8 pt-6 border-t border-gray-200">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`سلام، در مورد محصول ${product.title} سوال دارم`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center w-full px-6 py-3 bg-green-600 text-white font-medium rounded-md hover:bg-green-700 transition-colors"
                >
                  <svg className="w-5 h-5 ml-2" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  تماس با واتساپ
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
