import type { Product } from './types';

const pieces = [
  [
    'pitcher',
    'پارچ فیروزه‌ای',
    'پذیرایی',
    6800000,
    'لعاب فیروزه‌ای روی بدنهٔ شیاردار، با دستهٔ حلقه‌ای و دهانهٔ باریک برای سرو نوشیدنی.',
  ],
  [
    'cup',
    'ماگ راه‌راه آبی',
    'نوشیدنی',
    2950000,
    'خطوط آبی روی سفال روشن، با دستهٔ گرد و لبهٔ لعاب‌دار برای چای و قهوه.',
  ],
  [
    'bowl',
    'کاسهٔ عسلی',
    'پذیرایی',
    4300000,
    'کاسه‌ای کم‌عمق با لعاب عسلی و نقش‌های دایره‌ای برای پذیرایی روی میز.',
  ],
  [
    'vase',
    'گلدان خاکی',
    'دکور',
    5250000,
    'فرم گرد و گردن باریک سفالی با نقش‌های روشن، برای یک شاخه گل روی طاقچه.',
  ],
] as const;

// Read-only examples have no UUID, merchant or order endpoint.
export type DisplayProduct = Pick<
  Product,
  | 'id'
  | 'slug'
  | 'title'
  | 'priceAmount'
  | 'priceCurrency'
  | 'category'
  | 'media'
  | 'description'
  | 'availabilityStatus'
  | 'merchantSlug'
>;
export const collection: DisplayProduct[] = pieces.map(
  ([slug, title, name, priceAmount, description]) => ({
    id: slug,
    slug,
    title,
    description,
    priceAmount,
    priceCurrency: 'IRR',
    category: { id: name, name },
    media: [
      { id: slug, type: 'image', url: '/showcase/' + slug + '.webp', alt: title, sortOrder: 0 },
    ],
  }),
);
