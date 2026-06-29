# گزارش ممیزی کامل پروژه MicroCatalog

**تاریخ:** 2026-06-29
**بازبین:** ممیزی خودکار کد + دستی

---

## خلاصه اجرایی

### وضعیت کلی: 🟢 قابل اعتماد برای MVP

پروژه یک monorepo با NestJS backend و Next.js frontend است که روی PostgreSQL اجرا می‌شود. در وضعیت فعلی:

- **Backend:** Auth, Category, Product, Media, Merchant APIs تکمیل شده
- **Frontend:** Public catalog (home + detail) + Admin UI (login, dashboard, products, categories, profile)
- **Tests:** 62 تست (35 backend + 27 frontend) — همه pass
- **Type-check:** هر دو پاکت clean
- **Lint:** 0 errors (8 warnings در seed.ts — قابل قبول)

---

## باگ‌های رفع شده در این جلسه

| # | باگ | فایل | شدت | توضیح |
|---|-----|------|------|-------|
| 1 | OTP از `Math.random()` استفاده می‌کرد | `auth.service.ts` | 🔴 بحرانی | با `crypto.randomInt` جایگزین شد |
| 2 | Category slug duplicate check خودش را مستثنی نمی‌کرد | `category.service.ts` | 🔴 بحرانی | `sql\`id != ${id}\`` اضافه شد |
| 3 | `products.summary` در schema نبود | `catalog.schema.ts` | 🔴 بحرانی | ستون `summary` اضافه شد |
| 4 | `summary` در insert/save نبود | `product.service.ts` | 🔴 بحرانی | به insert و select اضافه شد |
| 5 | `@Min(2)` روی string field | `update-product.dto.ts` | 🟡 متوسط | با `@MinLength(2)` جایگزین شد |
| 6 | Seed script نقش admin نداشت | `seed.ts` | 🟡 متوسط | `role: 'admin'` اضافه شد |
| 7 | Seed script بدون guard در production اجرا می‌شد | `seed.ts` | 🟡 متوسط | `NODE_ENV === 'production'` check اضافه شد |
| 8 | `fetchApi` روی non-JSON response کرش می‌کرد | `api.ts`, `api-auth.ts` | 🔴 بحرانی | `text()` + `JSON.parse()` با try-catch |
| 9 | Auth token expiry چک نمی‌شد | `auth.ts` | 🟡 متوسط | `expiresAt` ذخیره و چک می‌شود |
| 10 | `API_BASE_URL` در 3 فایل تکرار شده بود | `api.ts` | 🟡 متوسط | یک‌جا export شد |
| 11 | محصول با `<a>` link به جای `<Link>` | `ProductDetailClient.tsx` | 🟡 متوسط | با `Link` از next/link جایگزین شد |
| 12 | Product detail دوبار fetch می‌شد | `page.tsx` | 🟡 متوسط | API_BASE_URL از `api.ts` import شد |
| 13 | Homepage خطای loading را نشان نمی‌داد | `page.tsx` | 🟡 متوسط | `loadError` state + retry اضافه شد |
| 14 | Admin dashboard خطاها را مخفی می‌کرد | `admin/page.tsx` | 🟡 متوسط | error state اضافه شد |
| 15 | Admin products بدون confirmation بود | `admin/products/page.tsx` | 🟡 متوسط | `window.confirm` اضافه شد |
| 16 | جدول‌ها responsive نبودند | products, categories | 🟡 متوسط | `overflow-x-auto` wrapper اضافه شد |
| 17 | `tsbuildinfo` در git tracked بود | `.gitignore` | 🟡 متوسط | `*.tsbuildinfo` اضافه شد + `git rm --cached` |
| 18 | Root package name اشتباه بود | `package.json` | 🟢 کم | `microcatalog` جایگزین `modular-monolith` |
| 19 | `lint:fix` script اشتباه بود | `package.json` | 🟡 متوسط | `pnpm -r lint:fix` جایگزین شد |
| 20 | Unused deps در frontend | `package.json` | 🟢 کم | `axios`, `clsx`, `tailwind-merge` حذف شدند |
| 21 | `availabilityStatus`/`attributes`/`seo` در DTO بود ولی save نمی‌شد | `update-product.dto.ts` | 🟡 متوسط | از DTO حذف شد |

---

## وضعیت کیفیت

### تست‌ها
```
Backend:  35/35 pass ✅
Frontend: 27/27 pass ✅
```

### Type-check
```
Backend:  clean ✅
Frontend: clean ✅
```

### Lint
```
Backend:  0 errors, 8 warnings (seed.ts console.log) ✅
Frontend: 0 errors ✅
```

### Build
```
Backend:  nest build → dist/main.js ✅
```

---

## مشکلات باقیمانده (نیاز به اقدام انسانی)

### 🔴 بحرانی — قبل از production

1. **JWT_SECRET تغییر کند** — مقدار فعلی `dev-secret-change-in-production` است
2. **Nginx TLS تنظیم شود** — فایل `ops/nginx/microcatalog.conf` فقط HTTP دارد
3. **PM2 ecosystem file ساخته شود** — برای اجرای backend در production
4. **Database password تغییر کند** — مقدار فعلی `postgres` است

### 🟡 متوسط — قبل از انتشار عمومی

5. **Transactions برای multi-step operations** — verifyOtp، product publish/archive، media upload/delete
6. **Missing unique constraints** — `(merchantId, slug)` برای products و categories در سطح DB
7. **`mediaUploadSessions` table** — dead code، یا document کنید یا حذف کنید
8. **`users` table** — dead code، برای auth استفاده نمی‌شود
9. **Persian font** — `globals.css` فونت فارسی ندارد (Arial)
10. **Admin sidebar responsive** — در موبایل مشکل دارد
11. **`@tailwindcss/typography`** — `prose` class بدون effect است
12. **Product media در ProductCard** — همیشه placeholder نشان می‌دهد
13. **Create/Edit product form** — در admin وجود ندارد
14. **Create/Edit category form** — در admin وجود ندارد

### 🟢 کم — بهبودهای آینده

15. **JSON-LD structured data** — برای SEO
16. **Middleware احراز هویت** — سمت سرور Next.js
17. **Redis caching** — در docker-compose تعریف شده ولی استفاده نمی‌شود
18. **Audit logging** — در media service وجود ندارد
19. **Missing DB-level unique constraints** — composite indexes
20. **Pagination inconsistency** — category و product meta شکل متفاوتی دارند

---

## آمار پروژه

| حوزه | تعداد فایل | وضعیت |
|------|-----------|-------|
| Backend modules | 6 (auth, merchant, category, product, media, health) | ✅ |
| Frontend pages | 8 (home, products/[slug], admin/*) | ✅ |
| Components | 4 (FilterBar, ProductGrid, ProductCard, Pagination) | ✅ |
| Lib utilities | 6 (api, api-auth, auth, products, categories, admin-*) | ✅ |
| Schema tables | 8 (merchants, sessions, otp, categories, products, media, audit, users) | ✅ |
| API endpoints | 23 | ✅ |
| Backend tests | 35 | ✅ |
| Frontend tests | 27 | ✅ |
| Documentation | 25 files | ✅ |

---

## فایل‌های تغییر یافته در این جلسه

### Backend
| فایل | تغییر |
|------|-------|
| `auth.service.ts` | `crypto.randomInt` برای OTP |
| `category.service.ts` | slug self-exclusion + sql import |
| `product.service.ts` | summary در insert و select |
| `dto/update-product.dto.ts` | `@MinLength(2)` + حذف unused validators |
| `seed.ts` | `role: 'admin'` + production guard |
| `schema/catalog.schema.ts` | اضافه کردن `summary` column |

### Frontend
| فایل | تغییر |
|------|-------|
| `lib/api.ts` | non-JSON crash fix + export `API_BASE_URL` |
| `lib/api-auth.ts` | non-JSON crash fix + import از api.ts |
| `lib/auth.ts` | token expiry check + cleanup |
| `app/page.tsx` | error state + retry |
| `app/products/[slug]/page.tsx` | import API_BASE_URL |
| `app/products/[slug]/ProductDetailClient.tsx` | Link + slug type safety |
| `app/admin/page.tsx` | error state |
| `app/admin/products/page.tsx` | responsive table + confirmation |
| `app/admin/categories/page.tsx` | responsive table |
| `__tests__/api.test.ts` | mock text() method |
| `__tests__/products.test.ts` | mock text() method |
| `__tests__/categories.test.ts` | mock text() method |
| `package.json` | حذف axios, clsx, tailwind-merge |

### Infrastructure
| فایل | تغییر |
|------|-------|
| `.gitignore` | اضافه `*.tsbuildinfo` |
| Root `package.json` | نام + lint:fix script |
| `tsconfig.tsbuildinfo` | حذف از git tracking |
