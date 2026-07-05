# MicroCatalog — Full Roadmap

**Updated:** 2026-06-30
**Status:** Active
**Goal:** Standard product catalog site — not an MVP

---

## Current State Audit

### What Exists
| Layer | Status |
|-------|--------|
| Backend API (23 endpoints) | Auth, CRUD, media upload, health — all working |
| Database (11 tables) | Schema complete, migrations applied |
| Public catalog (home + detail) | Renders but empty (no data) |
| Admin dashboard | List-only: no create/edit forms, no media upload UI |
| Product images | SVG placeholder only — no real image support |
| Deployment | PM2 + nginx on VPS — working |

### What's Broken / Missing
| Issue | Severity |
|-------|----------|
| No product create/edit form in admin | Critical |
| No category create/edit form in admin | Critical |
| No real product images (always SVG placeholder) | Critical |
| No media upload UI | Critical |
| Price stored as text string hack | High |
| No server-side auth middleware (client-side only) | High |
| No SEO (no meta tags, no JSON-LD, no sitemap) | High |
| Admin sidebar not responsive on mobile | High |
| No Persian fonts (uses Arial) | Medium |
| No WhatsApp/contact CTA on product detail | Medium |
| No transactions for multi-step operations | Medium |
| No DB-level unique constraints (merchant+slug) | Medium |
| Dead code: `users` table, `mediaUploadSessions` | Low |

---

## Roadmap Phases

### Phase 1 — Admin CRUD (Make It Usable)

**Goal:** Seller can actually create and manage products from the admin panel.

| # | Task | What |
|---|------|------|
| 1.1 | Product create form | Title, slug (auto-generated), summary, description (rich text or markdown), category select, price input. Validation on save. |
| 1.2 | Product edit form | Same fields as create, pre-filled. Save updates. |
| 1.3 | Category create form | Name, slug (auto-generated), description, sort order. |
| 1.4 | Category edit form | Same fields as create, pre-filled. |
| 1.5 | Media upload UI | Drag-and-drop or click-to-upload on product edit page. Image preview, reorder (drag), delete. Shows real images on product cards. |
| 1.6 | ProductCard + ProductDetail real images | Replace SVG placeholder with actual product images from media system. |
| 1.7 | Delete product/category | Confirmation dialog + soft delete or archive. |

**Exit criteria:** Seller can log in → create category → create product with images → publish → see it on public site.

---

### Phase 2 — Price System (Fix the Hack)

**Goal:** Proper numeric price storage with currency support.

| # | Task | What |
|---|------|------|
| 2.1 | Add `price_amount` (bigint) and `price_currency` (varchar) columns to products | Keep `price_text` for display label |
| 2.2 | Migrate existing price_text data | Parse "100000 IRR" → amount=100000, currency=IRR |
| 2.3 | Update product service | Write to new columns, read from new columns |
| 2.4 | Update frontend price display | Format with Persian number formatting + تومان/ریال |
| 2.5 | Price sorting in public API | Sort by price ascending/descending |

**Exit criteria:** Price is numeric, sortable, and properly formatted in Persian.

---

### Phase 3 — SEO & Discovery (Get Found)

**Goal:** Catalog pages are indexable and shareable.

| # | Task | What |
|---|------|------|
| 3.1 | Dynamic meta tags | Title, description, OG image per product/category page |
| 3.2 | JSON-LD structured data | Product schema (name, price, image, availability) for Google rich results |
| 3.3 | Sitemap.xml | Auto-generated from published products and categories |
| 3.4 | robots.txt | Allow public pages, block admin |
| 3.5 | Canonical URLs | Prevent duplicate content |
| 3.6 | Breadcrumbs | Visible on page + in structured data |

**Exit criteria:** Google Search Console shows valid structured data, sitemap submitted.

---

### Phase 4 — Mobile & UX Polish (Look Professional)

**Goal:** Mobile-first, RTL, Persian, professional design.

| # | Task | What |
|---|------|------|
| 4.1 | Persian fonts | Add Vazirmatn or IRANSans web font |
| 4.2 | Responsive admin sidebar | Collapsible on mobile, bottom nav or hamburger |
| 4.3 | Mobile product grid | Optimal card size, touch-friendly interactions |
| 4.4 | Image lazy loading | Native lazy loading for product images |
| 4.5 | Loading skeletons | Better skeleton states for all pages |
| 4.6 | Empty states | Helpful messages when no products/categories exist |
| 4.7 | Error boundaries | Graceful error handling for API failures |
| 4.8 | Toast notifications | Success/error feedback for admin actions |
| 4.9 | Confirmation dialogs | Before delete/archive/publish actions |

**Exit criteria:** Site looks professional on mobile, all text is Persian, no layout breaks.

---

### Phase 5 — Auth & Security Hardening (Lock It Down)

**Goal:** Production-grade security.

| # | Task | What |
|---|------|------|
| 5.1 | Server-side Next.js middleware | Protect /admin/* routes server-side, not just client-side |
| 5.2 | Rate limiting per endpoint | Stricter limits on OTP, looser on read APIs |
| 5.3 | CSRF protection | Token-based CSRF for state-changing operations |
| 5.4 | Input sanitization | XSS prevention on all user-generated content |
| 5.5 | HTTPS enforcement | Redirect HTTP → HTTPS, HSTS headers |
| 5.6 | Session management | Device tracking, concurrent session limits |
| 5.7 | Audit trail in admin | View who did what and when |

**Exit criteria:** OWASP top 10 checklist passes, HTTPS enforced.

---

### Phase 6 — Product Features (Standard Catalog)

**Goal:** Features expected in a standard product catalog.

| # | Task | What |
|---|------|------|
| 6.1 | Product variants | Size, color, weight options per product |
| 6.2 | Inventory tracking | Stock quantity per variant |
| 6.3 | Product tags | Freeform tags for better filtering |
| 6.4 | Related products | "You might also like" section |
| 6.5 | Product reviews/ratings | Public reviews with star rating |
| 6.6 | Share buttons | WhatsApp, Telegram, Instagram share |
| 6.7 | PDF catalog export | Generate PDF catalog from products |
| 6.8 | Bulk product import | CSV/Excel upload for multiple products |

**Exit criteria:** Catalog has features comparable to standard e-commerce catalog pages.

---

### Phase 7 — Analytics & Operations (Know Your Business)

**Goal:** Visibility into catalog performance.

| # | Task | What |
|---|------|------|
| 7.1 | View counter | Track product page views |
| 7.2 | Admin analytics dashboard | Views, popular products, category distribution |
| 7.3 | Google Analytics integration | Optional GA4 tracking |
| 7.4 | Health monitoring | Uptime monitoring, alert on failure |
| 7.5 | Database backups | Automated daily backups with retention |
| 7.6 | Log rotation | Prevent disk fill from PM2 logs |

**Exit criteria:** Seller can see which products are popular, system is monitored.

---

### Phase 8 — Multi-Merchant & Scaling (Grow)

**Goal:** Support multiple sellers.

| # | Task | What |
|---|------|------|
| 8.1 | Merchant registration flow | Public signup (not just first-user-gets-admin) |
| 8.2 | Merchant dashboard | Per-merchant analytics and settings |
| 8.3 | Subdomain per merchant | `{merchant}.alirezasafeidev.ir` |
| 8.4 | Merchant plan/limits | Product limits, storage limits per plan |
| 8.5 | Search across merchants | Global search or marketplace view |
| 8.6 | CDN for images | Offload media to S3/Cloudflare R2 |

**Exit criteria:** Multiple sellers can independently manage their catalogs.

---

## Execution Order

```
Phase 1 (Admin CRUD)     ← START HERE
Phase 2 (Price System)   ← Can run parallel with Phase 1
Phase 3 (SEO)            ← After Phase 1
Phase 4 (Mobile/UX)      ← After Phase 1
Phase 5 (Security)       ← After Phase 3
Phase 6 (Features)       ← After Phase 4
Phase 7 (Analytics)      ← After Phase 5
Phase 8 (Multi-Merchant) ← After Phase 6
```

---

## Definition of Done

Every phase must pass before moving to the next:
- [ ] All tasks in phase completed
- [ ] Backend tests passing
- [ ] Frontend lint/typecheck clean
- [ ] No hardcoded secrets
- [ ] Deployed to VPS and verified
- [ ] No regressions in existing features
