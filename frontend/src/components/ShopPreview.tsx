'use client';
import Link from 'next/link';
import { useState } from 'react';
import { collection } from '@/lib/showcase';
import SiteIcon from './SiteIcon';

export default function ShopPreview() {
  const [selected, setSelected] = useState(0);
  const piece = collection[selected];
  return (
    <section className="dl-preview" aria-label="نگاهی به نمونه ویترین سفال‌خانه">
      <div className="dl-preview-photo">
        <Link href={'/showcase/' + piece.slug} aria-label={'مشاهدهٔ ' + piece.title}>
          <img
            src={piece.media?.[0].url}
            width="960"
            height="960"
            alt={piece.title}
            fetchPriority="high"
          />
        </Link>
        <Link href="/showcase" className="dl-shop-tag">
          <SiteIcon name="store" size={18} />
          سفال‌خانه <span>نمونه ویترین</span>
        </Link>
      </div>
      <div className="dl-preview-dock">
        <div className="dl-thumbs" role="group" aria-label="انتخاب محصول نمونه">
          {collection.map((item, index) => (
            <button
              key={item.slug}
              type="button"
              aria-pressed={index === selected}
              aria-label={item.title}
              onClick={() => setSelected(index)}
            >
              <img width="58" height="58" src={'/showcase/' + item.slug + '-small.webp'} alt="" />
            </button>
          ))}
        </div>
        <Link href={'/showcase/' + piece.slug} className="dl-piece-link">
          <span aria-live="polite">{piece.title}</span>
          <SiteIcon name="arrow" size={18} />
        </Link>
      </div>
    </section>
  );
}
