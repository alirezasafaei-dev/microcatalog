'use client';
import { useState } from 'react';
import { collection } from '../../lib/showcase';
import ProductGrid from '@/components/ProductGrid';
import SiteIcon from '@/components/SiteIcon';

function normalize(text: string) {
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s|\u200c|[\u064b-\u065f]/gu, '');
}

export default function ShowcaseGrid() {
  const [query, search] = useState('');
  const [filter, select] = useState('');
  const categories = [...new Set(collection.map((p) => p.category?.name || ''))];
  const pieces = collection.filter(
    (p) =>
      (!filter || filter === p.category?.name) &&
      normalize(p.title + ' ' + p.category?.name + ' ' + p.description).includes(normalize(query)),
  );
  return (
    <>
      <div className="dl-filter">
        <div className="dl-tabs" role="group" aria-label="دسته‌بندی سفال‌ها">
          {['', ...categories].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter === name}
              onClick={() => select(name)}
            >
              {name || 'همه'}
            </button>
          ))}
        </div>
        <label className="dl-search">
          <SiteIcon name="search" size={19} />
          <input
            aria-label="جست‌وجوی کالا"
            placeholder="جست‌وجوی کالا"
            type="search"
            maxLength={70}
            value={query}
            onChange={(event) => search(event.target.value)}
          />
        </label>
      </div>
      <span className="sr-only" role="status">
        {pieces.length.toLocaleString('fa-IR')} کالا
      </span>
      {pieces.length ? (
        <ProductGrid products={pieces} showcase />
      ) : (
        <div className="dl-note">
          کالایی با این مشخصات پیدا نشد.{' '}
          <button
            onClick={() => {
              search('');
              select('');
            }}
          >
            نمایش همهٔ کالاها
          </button>
        </div>
      )}
    </>
  );
}
