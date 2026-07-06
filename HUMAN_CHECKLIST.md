# چک‌لیست کارهای انسانی — MicroCatalog SaaS

**آخرین به‌روزرسانی:** 2026-07-06  
**وضعیت:** کد و اسکریپت deploy آماده — **منتظر VPS + دامنه شما**

> راهنمای کامل: [`DEPLOY.md`](DEPLOY.md)

---

## وضعیت پروژه (Agent)

| فاز | کد | توضیح |
|-----|-----|-------|
| 9 — RBAC | ✅ | multi-merchant, guards |
| 10 — Onboarding | ✅ | signup, pricing, wizard |
| 11 — Freemium | ✅ | plan limits |
| 12 — ZarinPal | ✅ | billing + MOCK |
| 13 — Platform Admin | ✅ | `/platform` |
| 14 — Growth | ✅ | subdomain, team, domains, S3 layer |
| Deploy scripts | ✅ | `push-and-deploy.sh`, smoke test, bootstrap |

**تست‌ها:** 30/30 contract test پاس (آخرین اجرا لوکال)

---

## بخش A — تهیه زیرساخت (شما — قبل از deploy)

### A.1 خرید VPS
- [ ] Ubuntu 22.04، حداقل 2GB RAM
- [ ] IP ثابت
- [ ] دسترسی SSH (کلید، نه پسورد)

### A.2 خرید دامنه
- [ ] دامنه انتخاب شد (مثلاً `microcatalog.ir`)
- [ ] دسترسی به پنل DNS

### A.3 DNS
- [ ] `A` → `@` → IP سرور
- [ ] `A` → `www` → IP سرور
- [ ] `A` → `*` → IP سرور (subdomain فروشگاه‌ها)

### A.4 اگر سرور مشترک با سایت‌های دیگر است
- [ ] پورت‌های 3020/3022 آزاد هستند
- [ ] nginx فقط site جدید MicroCatalog اضافه می‌شود (سایت‌های دیگر دست نخورند)
- [ ] PostgreSQL دیتابیس جدا: `microcatalog_production`

---

## بخش B — تنظیم لوکال (۵ دقیقه)

```bash
cp .env.production.example .env.production
cp .env.vps.example .env.vps
```

- [ ] `BASE_DOMAIN` در `.env.production`
- [ ] `DB_PASSWORD` قوی
- [ ] `JWT_SECRET` — `openssl rand -hex 32`
- [ ] `VPS_IP` در `.env.vps`
- [ ] SSH key ساخته و روی سرور: `ssh-copy-id -i ~/.ssh/microcatalog_deploy.pub ubuntu@IP`

---

## بخش C — Deploy (یک دستور)

```bash
chmod +x ops/deploy/*.sh
./ops/deploy/push-and-deploy.sh --env production
```

- [ ] bootstrap سرور (یک‌بار): `ops/deploy/bootstrap-vps.sh`
- [ ] deploy موفق
- [ ] smoke test پاس (health + CSS)

---

## بخش D — TLS و Launch

- [ ] `certbot --nginx -d domain -d www.domain -d '*.domain'`
- [ ] `./ops/deploy/smoke-test.sh --domain your-domain.com`
- [ ] تست OTP login
- [ ] تست upgrade ZarinPal (sandbox)
- [ ] SMS provider واقعی (کاوه‌نگار/ملی‌پیامک)

---

## بخش E — SaaS QA

### Merchant
- [ ] signup → onboarding → محصول → فروشگاه عمومی
- [ ] limit پلن Free (محصول ۶م)
- [ ] billing upgrade
- [ ] دعوت تیم

### Platform
- [ ] `/platform` — suspend tenant, MRR

### Subdomain
- [ ] `slug.domain` فروشگاه را باز می‌کند

---

## بخش F — اختیاری / بعد از launch

- [ ] `STORAGE_PROVIDER=s3` + Cloudflare R2
- [ ] backup روزانه PostgreSQL
- [ ] monitoring/alerting
- [ ] قیمت‌گذاری SaaS validate با مشتری

---

## دستورات سریع

```bash
# تست لوکال قبل از deploy
pnpm type-check && cd backend && pnpm test:contract

# deploy
./ops/deploy/push-and-deploy.sh --env production

# rollback روی سرور
./ops/deploy/rollback.sh --env production

# smoke بعد از TLS
./ops/deploy/smoke-test.sh --domain YOUR_DOMAIN
```

---

## Demo (فقط development)

| فیلد | مقدار |
|------|-------|
| Phone | `+989120000001` |
| OTP | `123456` (بعد از `pnpm db:seed`) |
| Platform role | `super_admin` |