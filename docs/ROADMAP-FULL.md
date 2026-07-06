# MicroCatalog — Full Roadmap (SaaS)

**Updated:** 2026-07-06
**Status:** Active
**Goal:** تبدیل MicroCatalog به SaaS Freemium برای SMBهای ایرانی
**Revenue model:** پلن رایگان (محدود) + پلن‌های Basic / Pro / Enterprise
**Payment:** زرین‌پال (ریال/تومان) — abstraction layer برای آینده

---

## North-Star Metrics

| Metric | Target |
|--------|--------|
| Activation time | < 10 دقیقه تا storefront منتشر |
| Free-to-paid conversion | 5%+ (پس از ۳۰ روز) |
| MRR growth | ردیابی ماهانه پس از launch |
| Churn (monthly) | < 5% |
| Uptime | 99.5%+ |

---

## Current State Audit (ژوئیه ۲۰۲۶)

> ممیزی بر اساس کد واقعی + [`CODE_REALITY_REPORT.md`](CODE_REALITY_REPORT.md)

### Product Maturity

**وضعیت فعلی:** Multi-merchant catalog MVP — **نه SaaS**

پروژه زیرساخت کاتالوگ چندفروشنده‌ای دارد اما لایه monetization، billing، plan limits و tenant lifecycle برای SaaS واقعی وجود ندارد.

### Layer Status

| Layer | Status | Notes |
|-------|--------|-------|
| Backend API (~23 endpoints) | Done | Auth, CRUD, media, merchant, health |
| Database (11 tables) | Done | Migrations applied |
| Admin CRUD | Done | Product/category create-edit, media upload |
| Public catalog + storefront | Done | `/`, `/products/[slug]`, `/stores/[slug]` |
| Marketplace search | Done | `/search` |
| OTP auth + sessions | Partial | Dev-only OTP log؛ SMS production ندارد |
| RBAC / multi-user | Broken | `AdminGuard` merchant دوم+ را قفل می‌کند |
| Billing / subscriptions | Missing | صفر پیاده‌سازی |
| Plans / usage limits | Missing | فقط در roadmap قدیمی |
| Signup / onboarding UI | Missing | Auto-register در backend؛ UI ندارد |
| Platform admin | Missing | Super-admin dashboard ندارد |
| Deployment | Done | PM2 + nginx on VPS |

### Phase Completion Summary

| Phase | Status | Completion |
|-------|--------|------------|
| Phase 1 — Admin CRUD | **Done** | 100% |
| Phase 2 — Price System | **Partial** | ~60% (DTO/API؛ DB هنوز `price_text`) |
| Phase 3 — SEO | **Partial** | ~70% (sitemap, robots, meta؛ breadcrumbs/JSON-LD ناقص) |
| Phase 4 — Mobile/UX | **Partial** | ~75% (Vazirmatn, Toast؛ sidebar mobile ناقص) |
| Phase 5 — Security | **Partial** | ~50% (middleware؛ CSRF/SMS/session mgmt ناقص) |
| Phase 6 — Catalog Features | **Not started** | 0% |
| Phase 7 — Analytics | **Partial** | ~40% (view_count + dashboard؛ GA/monitoring ناقص) |
| Phase 8 — Multi-Merchant | **Partial** | ~50% (storefront/search؛ RBAC شکسته) |

### Critical Bugs (P0 — قبل از SaaS)

| Issue | Severity | Location |
|-------|----------|----------|
| RBAC: فقط اولین merchant `role=admin` دارد؛ بقیه قفل | Critical | `auth.service.ts`, `admin.guard.ts` |
| `merchant.role` = platform admin است نه store owner | Critical | `merchants.schema.ts` |
| SMS provider برای OTP production وجود ندارد | Critical | `auth.service.ts` |
| `sessions.revoked_at` و `merchant.status=suspended` enforce نمی‌شود | High | `auth.guard.ts` |
| جدول `users` و env `JWT_*` مرده | Medium | `auth.schema.ts`, `.env.example` |
| `UsersModule` mount نشده | Medium | `app.module.ts` |
| Billing/plans/subscriptions | Missing | — |

### SaaS Gap Diagram

```
[موجود]                    [نیاز برای SaaS]
─────────                  ─────────────────
OTP Auth          ──►      Identity + RBAC fix
Catalog CRUD      ──►      Signup + Onboarding
Path storefront   ──►      Freemium Plans
Marketplace       ──►      Usage Limits
                           ZarinPal Billing
                           Platform Admin
```

---

## Completed Phases (Archive)

### Phase 1 — Admin CRUD ✅ Done

**Completed:** 2026-07

| # | Task | Status |
|---|------|--------|
| 1.1 | Product create form | ✅ |
| 1.2 | Product edit form | ✅ |
| 1.3 | Category create form | ✅ |
| 1.4 | Category edit form | ✅ |
| 1.5 | Media upload UI | ✅ `MediaUploader.tsx` |
| 1.6 | ProductCard + ProductDetail real images | ✅ |
| 1.7 | Delete product/category | ✅ |

**Exit criteria:** ✅ Seller can log in → create category → create product with images → publish → see it on public site.

---

### Phase 2 — Price System ⚠️ Partial

**Goal:** Proper numeric price storage with currency support.

| # | Task | Status |
|---|------|--------|
| 2.1 | Add `price_amount` + `price_currency` columns | ❌ DB هنوز فقط `price_text` |
| 2.2 | Migrate existing price_text data | ❌ |
| 2.3 | Update product service | ⚠️ DTO/API دارد؛ parse از `price_text` |
| 2.4 | Update frontend price display | ✅ Persian formatting |
| 2.5 | Price sorting in public API | ✅ `sort=priceAmount` |

**Remaining:** 2.1, 2.2 — منتقل به Tech Debt (قبل از Phase 12)

---

### Phase 3 — SEO & Discovery ⚠️ Partial

| # | Task | Status |
|---|------|--------|
| 3.1 | Dynamic meta tags | ✅ `generateMetadata` |
| 3.2 | JSON-LD structured data | ⚠️ Partial در product detail |
| 3.3 | Sitemap.xml | ✅ `sitemap.ts` |
| 3.4 | robots.txt | ✅ `robots.ts` |
| 3.5 | Canonical URLs | ⚠️ Partial |
| 3.6 | Breadcrumbs | ❌ |

---

### Phase 4 — Mobile & UX Polish ⚠️ Partial

| # | Task | Status |
|---|------|--------|
| 4.1 | Persian fonts | ✅ Vazirmatn |
| 4.2 | Responsive admin sidebar | ⚠️ Partial |
| 4.3 | Mobile product grid | ✅ |
| 4.4 | Image lazy loading | ✅ |
| 4.5 | Loading skeletons | ✅ |
| 4.6 | Empty states | ✅ |
| 4.7 | Error boundaries | ✅ `error.tsx` |
| 4.8 | Toast notifications | ✅ `Toast.tsx` |
| 4.9 | Confirmation dialogs | ✅ |

---

## Active Phases (Catalog Foundation)

### Phase 5 — Auth & Security Hardening ⚠️ Partial

**Goal:** Production-grade security.

| # | Task | Status |
|---|------|--------|
| 5.1 | Server-side Next.js middleware | ✅ `middleware.ts` |
| 5.2 | Rate limiting per endpoint | ⚠️ Global throttler only |
| 5.3 | CSRF protection | ❌ |
| 5.4 | Input sanitization | ⚠️ Partial |
| 5.5 | HTTPS enforcement | ⚠️ HSTS header؛ nginx TLS pending |
| 5.6 | Session management | ❌ Device tracking, concurrent limits |
| 5.7 | Audit trail in admin | ⚠️ Backend audit exists؛ admin UI ندارد |

**Remaining tasks:** 5.3, 5.5 (production), 5.6, 5.7 — برخی به Phase 9 منتقل می‌شوند

---

### Phase 6 — Product Features (Post-SaaS Launch)

**Priority:** P2 — بعد از Phase 12 (Monetization)

| # | Task | What |
|---|------|------|
| 6.1 | Product variants | Size, color, weight options |
| 6.2 | Inventory tracking | Stock quantity per variant |
| 6.3 | Product tags | Freeform tags for filtering |
| 6.4 | Related products | "You might also like" section |
| 6.5 | Product reviews/ratings | Public reviews with star rating |
| 6.6 | Share buttons | WhatsApp, Telegram, Instagram |
| 6.7 | PDF catalog export | Generate PDF from products |
| 6.8 | Bulk product import | CSV/Excel upload |

---

### Phase 7 — Analytics & Operations ⚠️ Partial

| # | Task | Status |
|---|------|--------|
| 7.1 | View counter | ✅ `view_count` column |
| 7.2 | Admin analytics dashboard | ✅ Stats API + dashboard |
| 7.3 | Google Analytics integration | ❌ |
| 7.4 | Health monitoring | ⚠️ `/health` exists؛ alerting ندارد |
| 7.5 | Database backups | ❌ |
| 7.6 | Log rotation | ❌ |

---

### Phase 8 — Multi-Merchant & Scaling ⚠️ Partial

| # | Task | Status |
|---|------|--------|
| 8.1 | Merchant registration flow | ⚠️ Backend auto-register؛ UI signup ندارد |
| 8.2 | Merchant dashboard | ✅ Per-merchant stats |
| 8.3 | Subdomain per merchant | ❌ → Phase 14 |
| 8.4 | Merchant plan/limits | ❌ → Phase 11 |
| 8.5 | Search across merchants | ✅ `/search` |
| 8.6 | CDN for images | ❌ → Phase 14 |

---

## SaaS Phases (New — Primary Focus)

### Phase 9 — SaaS Identity & RBAC ✅ Done (2026-07-06)

**Goal:** مدل هویت و دسترسی صحیح برای multi-tenant SaaS.

**Prerequisite for:** همه فازهای SaaS

| # | Task | Status |
|---|------|--------|
| 9.1 | Separate platform vs merchant roles | ✅ `users.platform_role` + `merchant_members.role` |
| 9.2 | `merchant_members` table | ✅ |
| 9.3 | Activate dead `users` table | ✅ Phone-based identity |
| 9.4 | New guards | ✅ `MerchantMemberGuard`, `PlatformAdminGuard` |
| 9.5 | Enforce suspension + revoked sessions | ✅ |
| 9.6 | SMS provider integration | ⚠️ Abstraction layer (`SmsService`); Kavenegar adapter در فاز بعد |
| 9.7 | Data migration | ✅ `0004_saas_identity_rbac.sql` |

**Key files:**
- `backend/src/modules/auth/guards/admin.guard.ts` — replace
- `backend/src/modules/auth/auth.service.ts` — role assignment fix
- `backend/src/shared/database/schema/merchants.schema.ts` — refactor roles

**Exit criteria:** Merchant دوم و بعدی بدون باگ به admin panel دسترسی دارد.

---

### Phase 10 — Signup, Onboarding & Marketing ✅ Done (2026-07-06)

**Goal:** Funnel کاربر جدید از landing تا storefront منتشر.

| # | Task | Status |
|---|------|--------|
| 10.1 | `/signup` page + landing CTA | ✅ Footer updated |
| 10.2 | Post-login onboarding wizard | ✅ `/admin/onboarding` |
| 10.3 | Login `?redirect=` support | ✅ |
| 10.4 | Public `/pricing` page | ✅ |
| 10.5 | Structured settings | ⚠️ `/admin/settings/billing` — team/plan split later |

**Key files:**
- `frontend/src/app/admin/login/page.tsx`
- `frontend/src/app/about/page.tsx`
- New: `frontend/src/app/signup/page.tsx`, `frontend/src/app/pricing/page.tsx`

**Exit criteria:** کاربر جدید در < 10 دقیقه storefront منتشر می‌کند.

---

### Phase 11 — Freemium Plans & Usage Limits ✅ Done (2026-07-06)

**Goal:** محدودیت‌های پلن رایگان + upgrade path.

| # | Task | Status |
|---|------|--------|
| 11.1 | Schema: `plans`, `merchant_subscriptions`, `invoices` | ✅ `0005_billing_and_onboarding.sql` |
| 11.2 | Seed plans | ✅ free, basic, pro |
| 11.3 | Product limit enforcement | ✅ `BillingService.assertCanCreateProduct` |
| 11.4 | Usage UI | ✅ `/admin/settings/billing` |
| 11.5 | Grace period + downgrade | ⚠️ Subscription expiry cron — later |

**Exit criteria:** ایجاد محصول ششم در پلن Free مسدود + پیام upgrade.

---

### Phase 12 — Billing با زرین‌پال ✅ Done (2026-07-06)

**Goal:** Monetization — upgrade از Free به پولی.

> Payment layer adapted from `auditsystems` + `persiantoolbox/shared/packages/payments` in `/home/dev13/my-project/sites/live`

| # | Task | Status |
|---|------|--------|
| 12.1 | `BillingModule` + `PaymentService` | ✅ ZarinPal + MOCK |
| 12.2 | `POST /admin/billing/checkout` | ✅ |
| 12.3 | `GET /billing/callback` verify | ✅ |
| 12.4 | Schema: `invoices` | ✅ |
| 12.5 | Billing UI | ✅ upgrade + invoice history |
| 12.6 | Env vars | ✅ `backend/.env.example` |

**Exit criteria:** Upgrade از Free به Basic با پرداخت موفق (sandbox → production).

---

### Phase 13 — Platform Admin 🟡 P1

**Goal:** عملیات SaaS برای تیم پشتیبانی/مدیریت.

| # | Task | What |
|---|------|------|
| 13.1 | `/platform` dashboard | جدا از `/admin` merchant |
| 13.2 | Tenant management | لیست، suspend/activate، impersonation |
| 13.3 | Revenue dashboard | MRR, churn, active subscriptions |
| 13.4 | Audit log viewer | UI برای `audit_events` |

**Exit criteria:** Platform admin می‌تواند tenant را suspend کند و MRR را ببیند.

---

### Phase 14 — Growth & Infrastructure 🟡 P1

**Goal:** Scale و differentiation برای پلن‌های بالاتر.

| # | Task | What |
|---|------|------|
| 14.1 | Subdomain routing | `{slug}.microcatalog.ir` via middleware |
| 14.2 | CDN/object storage | R2/MinIO production برای media |
| 14.3 | Team invites | Email/SMS invite flow |
| 14.4 | Custom domain | Pro+ merchants — own domain mapping |

**Exit criteria:** Storefront روی subdomain کار می‌کند؛ media از CDN serve می‌شود.

---

## SaaS Pricing Draft

> قیمت‌ها پیش‌نویس — قبل از launch validate شوند.

| Plan | Monthly (تومان) | Products | Storage | Team | Features |
|------|-----------------|----------|---------|------|----------|
| **Free** | ۰ | ۵ | ۵۰ MB | ۱ | Basic storefront, WhatsApp CTA |
| **Basic** | ~۱۹۹,۰۰۰ | ۵۰ | ۵۰۰ MB | ۲ | Custom theme, analytics |
| **Pro** | ~۴۹۹,۰۰۰ | Unlimited | ۵ GB | ۵ | Subdomain, team invites, priority support |
| **Enterprise** | تماس | Custom | Custom | Unlimited | Custom domain, SLA, dedicated support |

---

## Target SaaS Schema

```
users
  └── merchant_members (user_id, merchant_id, role: owner|editor|viewer)
        └── merchants
              ├── merchant_subscriptions (plan_id, status, expires_at)
              ├── products
              └── sessions

plans
  └── plan_features (limits JSON)

payments (zarinpal_ref, amount, status)
invoices
platform_users (role: super_admin|support)
```

---

## Execution Order

```
[URGENT] Phase 9 (RBAC fix)
    ↓
Phase 10 (Onboarding)  ‖  Phase 2-debt (price DB columns)
    ↓
Phase 11 (Freemium Plans/Limits)
    ↓
Phase 12 (ZarinPal Billing)  ← Monetization milestone
    ↓
Phase 13 (Platform Admin)  ‖  Phase 14 (Growth)
    ↓
Phase 5 remaining (CSRF, session mgmt)
Phase 3 remaining (breadcrumbs, JSON-LD)
Phase 6 (Catalog extras) — optional
```

**Current focus:** Phase 13 (Platform Admin) — Phases 10–12 core implemented (2026-07-06)

---

## Definition of Done

### Per-Phase (existing)

- [ ] All tasks in phase completed
- [ ] Backend tests passing
- [ ] Frontend lint/typecheck clean
- [ ] No hardcoded secrets
- [ ] Deployed to VPS and verified
- [ ] No regressions in existing features

### SaaS Launch Checklist

- [ ] RBAC: merchant دوم+ به admin دسترسی دارد
- [ ] SMS OTP در production کار می‌کند
- [ ] Freemium: Free plan با limits enforce شده
- [ ] Billing: حداقل یک پرداخت موفق ZarinPal sandbox
- [ ] Onboarding: activation < 10 دقیقه
- [ ] `/pricing` page live
- [ ] `docs/13-env-spec.md` بروز با billing + SMS vars
- [ ] Platform admin می‌تواند tenant suspend کند

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| زرین‌پال merchant approval | Sandbox dev؛ live mode قبل از public launch |
| SMS cost/abuse | Rate limiting موجود + provider budget |
| RBAC breaking change | Migration script + auth test suite |
| Pricing validation | A/B test یا survey قبل از lock |
| Scope creep (Phase 6) | Defer تا پس از monetization |

---

## Related Documents

- [`01-product-charter.md`](01-product-charter.md) — Product vision
- [`00-executive-summary.md`](00-executive-summary.md) — Executive overview
- [`05-database-design.md`](05-database-design.md) — Schema (needs SaaS tables update)
- [`13-env-spec.md`](13-env-spec.md) — Environment variables
- [`CODE_REALITY_REPORT.md`](CODE_REALITY_REPORT.md) — Code audit baseline