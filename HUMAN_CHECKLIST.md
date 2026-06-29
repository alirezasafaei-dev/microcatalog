# چک‌لیست کارهای مورد نیاز انسان

**آخرین به‌روزرسانی:** 2026-06-29
**وضعیت پروژه:** MVP قابل build/test/run — 62 تست pass، type-check + lint پاک

---

## 🔴 فوری — قبل از deployment

### 1. اجرای Seed Script
```bash
cd backend && pnpm db:seed
```
- merchant demo با شماره `+989120000001` و OTP `123456` ایجاد می‌کند
- 3 دسته‌بندی + 4 محصول demo ایجاد می‌کند
- **توجه:** تمام جداول را truncate می‌کند (dangerous در production)

### 2. تغییر JWT_SECRET در Production
فایل `backend/.env`:
```
JWT_SECRET=<یک رشته تصادفی قوی حداقل 32 کاراکتر>
```
Generate: `openssl rand -hex 32`

### 3. تغییر DB_PASSWORD در Production
```bash
# PostgreSQL default password را تغییر دهید
# هم در docker-compose و هم در backend/.env
```

### 4. بررسی CORS_ORIGIN
مطمئن شوید `CORS_ORIGIN` در `backend/.env` با آدرس دامنه production مطابقت دارد.

---

## 🟡 کوتاه‌مدت — قبل از راه‌اندازی عمومی

### 5. ساخت PM2 Ecosystem File
یک فایل `ecosystem.config.js` برای مدیریت backend با PM2 بسازید:
```js
module.exports = {
  apps: [{
    name: 'microcatalog-backend',
    script: 'dist/main.js',
    cwd: './backend',
    env: { NODE_ENV: 'production', PORT: 3000 },
    instances: 1,
    autorestart: true,
  }]
};
```

### 6. پیکربندی Nginx Reverse Proxy
فایل `ops/nginx/microcatalog.conf` موجود است — باید:
- SSL/TLS با Let's Encrypt تنظیم شود
- آدرس دامنه جایگزین `localhost` شود
- `proxy_pass` برای `/uploads/` مستقیم به فایل‌ها باشد (نه به backend)

### 7. تنظیم Firewall (UFW)
```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 22/tcp
sudo ufw enable
```

### 8. تنظیم Log Rotation
لاگ‌های backend در `backend/logs/` ذخیره می‌شوند. مطمئن شوید logrotate تنظیم شده.

---

## 🟢 بهبودها — بعد از انتشار اولیه

### 9. تست دستی End-to-End
- [ ] OTP login با شماره جدید
- [ ] ساخت دسته‌بندی
- [ ] ساخت محصول
- [ ] آپلود تصویر
- [ ] انتشار محصول
- [ ] مشاهده در catalog عمومی
- [ ] بایگانی محصول

### 10. تست در مرورگر موبایل
- [ ] Homepage در موبایل (RTL)
- [ ] Product detail در موبایل
- [ ] Admin login در موبایل

### 11. تست عملکرد
- [ ] بررسی پاسخ health endpoint زیر 200ms
- [ ] بررسی لیست محصولات با 100+ آیتم

### 12. پشتیبان‌گیری
- [ ] اسکریپت پشتیبان PostgreSQL بنویسید
- [ ] cron job برای پشتیبان روزانه تنظیم کنید

---

## ⚪ اختیاری — بهبودهای آینده

### 13. CI در GitHub Actions
- [ ] بررسی اینکه CI workflow روی remote اجرا می‌شود
- [ ] اضافه کردن badge به README

### 14. Redis
- [ ] Redis در Docker Compose تعریف شده ولی استفاده نمی‌شود
- [ ] Caching برای product listing در نظر بگیرید

### 15. Search
- [ ] Full-text search برای محصولات ( Currently only title matching)

---

## 📋 اطلاعات مفید

### دسترسی به سرویس‌ها
| سرویس | آدرس | پورت |
|-------|------|------|
| Backend API | http://localhost:3000 | 3000 |
| Frontend | http://localhost:3001 | 3001 |
| PostgreSQL | localhost:5432 | 5432 |
| Swagger | http://localhost:3000/api/v1/docs | 3000 |

### دسترسی Demo
| فیلد | مقدار |
|------|-------|
| Phone | `+989120000001` |
| OTP (dev) | `123456` (فقط بعد از seed) |
| Slug | `demo-store` |

### دستورات مفید
```bash
# اجرای مجدد seed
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
```

---

**نکته:** این فایل را بعد از انجام هر آیتم به‌روزرسانی کنید.
