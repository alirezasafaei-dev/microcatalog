'use client';
import { useState, useEffect } from 'react';
import type { Category } from '@/lib/types';
import SiteIcon from './SiteIcon';

interface FilterBarProps {
  categories: Category[];
  selectedCategory: string | null;
  searchQuery: string;
  onCategoryChange: (id: string | null) => void;
  onSearchChange: (query: string) => void;
}

export default function FilterBar({
  categories,
  selectedCategory,
  searchQuery,
  onCategoryChange,
  onSearchChange,
}: FilterBarProps) {
  const [value, setValue] = useState(searchQuery);
  useEffect(() => setValue(searchQuery), [searchQuery]);

  return (
    <div className="dl-filter">
      <form
        className="dl-search"
        onSubmit={(event) => {
          event.preventDefault();
          onSearchChange(value);
        }}
      >
        <input
          type="search"
          maxLength={100}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="جست‌وجو در ویترین"
          placeholder="نام کالا"
        />
        <button className="px-3 py-3" type="submit" aria-label="جست‌وجو">
          <SiteIcon name="search" />
        </button>
      </form>
      {categories.length > 0 && (
        <select
          aria-label="دسته‌بندی محصولات"
          className="max-w-full rounded-xl border border-gray-300 p-3"
          value={selectedCategory || ''}
          onChange={(event) => onCategoryChange(event.target.value || null)}
        >
          <option value="">همهٔ دسته‌بندی‌ها</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      )}
      {(selectedCategory || searchQuery || value) && (
        <button
          className="dl-textlink"
          onClick={() => {
            setValue('');
            onSearchChange('');
            onCategoryChange(null);
          }}
        >
          پاک کردن فیلترها
        </button>
      )}
    </div>
  );
}
