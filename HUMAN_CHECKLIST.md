# چک‌لیست کارهای مورد نیاز انسان

**آخرین به‌روزرسانی:** 2026-06-29
**وضعیت:** MVP قابل build/test/run — 62 تست pass، quality gates پاک

---

## 🔴 فوری — قبل از deployment

### 1. تغییر JWT_SECRET
```bash
cd backend
# مقدار فعلی: dev-secret-change-in-production
# مقدار جدید:
openssl rand -hex 32
# سپس در backend/.env قرار دهید
```

### 2. تغییر DB_PASSWORD
```bash
# در backend/.env و docker-compose.yml
# مقدار فعلی: postgres (قابل قبول فقط برای dev)
```

### 3. ساخت PM2 Ecosystem File
یک فایل `ecosystem.config.js` در root بسازید:
```js
module.exports = {
  apps: [{
    name: 'microcatalog-backend',
    script: 'dist/main.js',
    cwd: './backend',
    env: {
      NODE_ENV: 'production',
      PORT: 3000,
    },
    instances: 1,
    autorestart: true,
    max_memory_restart: '256M',
  }]
};
```

### 4. پیکربندی Nginx با TLS
- فایل `ops/nginx/microcatalog.conf` موجود است اما TLS ندارد
- Let's Encrypt نصب و پیکربندی کنید
- HTTP → HTTPS redirect اضافه کنید
- `server_tokens off` اضافه کنید

### 5. تنظیم Firewall
```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 22/tcp
sudo ufw enable
```

---

## 🟡 قبل از انتشار عمومی

### 6. تست دستی End-to-End
- [ ] OTP login با شماره جدید
- [ ] ساخت دسته‌بندی
- [ ] ساخت محصول
- [ ] آپلود تصویر
- [ ] انتشار محصول
- [ ] مشاهده در catalog عمومی
- [ ] بایگانی محصول
- [ ] ویرایش پروفایل
- [ ] ویرایش تنظیمات

### 7. تست در مرورگر موبایل
- [ ] Homepage در موبایل (RTL)
- [ ] Product detail در موبایل
- [ ] Admin login در موبایل
- [ ] Admin sidebar در موبایل (نیاز به responsive دارد)

### 8. Seed Script اجرا شود
```bash
cd backend && pnpm db:seed
# demo merchant: +989120000001, OTP: 123456
```

### 9. Log Rotation
```bash
# backend/logs/ directory
# logrotate config برای daily rotation
```

---

## 🟢 بهبودهای آینده

### 10. Database Transactions
multi-step operations نیاز به transaction دارند:
- [ ] verifyOtp (merchant create + settings + session)
- [ ] product publish/archive (update + history)
- [ ] media upload/delete (multiple table inserts)

### 11. DB-level Unique Constraints
- [ ] products: unique on (merchant_id, slug)
- [ ] categories: unique on (merchant_id, slug)
- [ ] product_media: unique on (product_id, media_id)

### 12. فونت فارسی
globals.css از Arial استفاده می‌کند — فونت Vazirmatn یا IRANSansX اضافه کنید.

### 13. Admin CRUD Forms
- [ ] Create/Edit product form
- [ ] Create/Edit category form

### 14. Product Media در کارت
ProductCard همیشه placeholder نشان می‌دهد — تصویر واقعی اضافه کنید.

### 15. Redis Caching
در docker-compose تعریف شده ولی استفاده نمی‌شود — caching برای product listing.

### 16. پشتیبان‌گیری
- [ ] اسکریپت پشتیبان PostgreSQL
- [ ] cron job برای پشتیبان روزانه

---

## 📋 دستورات مفید

```bash
# اجرای seed
cd backend && pnpm db:seed

# rebuild backend
cd backend && rm -rf dist && npx nest build

# اجرای تست‌ها
pnpm --filter backend test
pnpm --filter frontend test

# type-check
pnpm --filter backend type-check
pnpm --filter frontend type-check

# lint
pnpm --filter backend lint
pnpm --filter frontend lint

# اجرا
cd backend && node dist/main.js
pnpm dev:frontend
```

---

## 📊 دسترسی‌ها

| سرویس | آدرس | پورت |
|-------|------|------|
| Backend API | http://localhost:3000 | 3000 |
| Frontend | http://localhost:3001 | 3001 |
| PostgreSQL | localhost:5432 | 5432 |
| Swagger | http://localhost:3000/api/v1/docs | 3000 |

### Demo Credentials
| فیلد | مقدار |
|------|-------|
| Phone | `+989120000001` |
| OTP (dev) | `123456` (فقط بعد از seed) |
| Slug | `demo-store` |
