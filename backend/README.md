# MicroCatalog Backend

NestJS REST API foundation for MicroCatalog, backed by PostgreSQL and Drizzle ORM.

## Current State

Implemented baseline:

- NestJS application bootstrap with global API prefix `api/v1`
- Swagger at `/api/v1/docs`
- global validation pipe, response envelope, and exception filters
- PostgreSQL `DatabaseService` using Drizzle
- MVP database schema baseline and initial migration
- health endpoints:
  - `GET /api/v1/health/live`
  - `GET /api/v1/health/ready`
- unit tests for health, database service wiring, response transformation, auth guard, OTP request hardening, and seller profile response shape

Implemented auth/session MVP endpoints:

- `POST /api/v1/auth/otp/request`
- `POST /api/v1/auth/otp/verify`
- `GET /api/v1/auth/session`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me`

Not implemented yet:

- production SMS provider integration beyond the noop provider abstraction
- category/product/media controllers and services
- public catalog APIs
- Redis-backed behavior

## Tech Stack

- NestJS 10
- TypeScript 5
- PostgreSQL 16
- Drizzle ORM / Drizzle Kit
- Jest
- Swagger/OpenAPI
- Helmet, CORS, compression

## Commands

Run from the repository root:

```bash
pnpm --filter @microcatalog/backend dev
pnpm --filter @microcatalog/backend build
pnpm --filter @microcatalog/backend lint
pnpm --filter @microcatalog/backend type-check
pnpm --filter @microcatalog/backend test
```

Database commands:

```bash
pnpm --filter @microcatalog/backend db:generate
pnpm --filter @microcatalog/backend db:migrate
pnpm --filter @microcatalog/backend db:studio
```

## Database

Schema source:

- `src/shared/database/schema/index.ts`

Initial migration:

- `src/shared/database/migrations/0000_wakeful_nightshade.sql`

The current schema baseline includes:

- users
- merchants and merchant settings
- OTP challenges and sessions
- categories
- products and product status history
- media upload sessions, media objects, and product media
- audit events

For local Docker PostgreSQL, port `5432` may already be occupied. In that case:

```bash
DB_PORT=55432 docker compose up -d postgres
DB_HOST=localhost DB_PORT=55432 DB_USER=postgres DB_PASSWORD=postgres DB_NAME=app_db DB_SSL=false pnpm --filter @microcatalog/backend db:migrate
```

## Environment

See `backend/.env.example`.

Important variables:

- `PORT`
- `API_PREFIX`
- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `DATABASE_URL`
- `DB_SSL`
- `CORS_ORIGIN`
- `JWT_SECRET`

## Health

Liveness:

```http
GET /api/v1/health/live
```

Readiness:

```http
GET /api/v1/health/ready
```

Readiness checks database connectivity and returns `503` when dependencies are unavailable.

## Auth Implementation Notes

The current auth MVP uses OTP-based login and bearer sessions. OTP delivery goes through an injectable `SmsProvider`; local development uses `NoopSmsProvider`, which masks phone numbers in logs and never logs OTP codes. The OTP generator and clock are injectable so cooldown, expiry, and provider-failure behavior can be tested deterministically.
