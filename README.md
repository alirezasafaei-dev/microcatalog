<p align="center">
  <img src="./assets/repo-preview.svg" alt="MicroCatalog" width="100%" />
</p>

<h3 align="center">Lightweight Digital Storefront for Iranian Small Sellers</h3>

<p align="center">
  A practical catalog platform that helps small sellers, offline businesses, and social-channel-dependent merchants present products clearly — without the complexity of a full ecommerce stack.
</p>

<p align="center">
  <a href="https://github.com/alirezasafaei-dev/microcatalog/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/language-TypeScript-3178C6.svg" alt="TypeScript" /></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/package%20manager-pnpm-F69220.svg" alt="pnpm" /></a>
  <a href="https://nestjs.com/"><img src="https://img.shields.io/badge/backend-NestJS-E0234E.svg" alt="NestJS" /></a>
  <a href="https://nextjs.org/"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="vertical-align: middle;"><circle cx="12" cy="12" r="12" fill="black"/><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.15 12.67L12.67 12l3.48-2.67v5.34zM8 8h1.5v8H8V8z" fill="white"/></svg> Next.js</a>
  <a href="https://orm.drizzle.team/"><img src="https://img.shields.io/badge/ORM-Drizzle-C5F74F.svg" alt="Drizzle ORM" /></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/database-PostgreSQL-4169E1.svg" alt="PostgreSQL" /></a>
  <a href="https://redis.io/"><img src="https://img.shields.io/badge/cache-Redis-DC382D.svg" alt="Redis" /></a>
</p>

---

## Why MicroCatalog

In constrained markets, many sellers cannot rely on stable access to platforms like Instagram or Telegram. Existing ecommerce solutions are bloated, expensive, or poorly suited for the Iranian online environment.

MicroCatalog fills the gap with:

- **Simple independent catalog presence** — share a reliable link, not a DM
- **Low-friction product management** — get products online fast
- **Mobile-first usability** — works where users actually browse
- **Lightweight footprint** — deploy on modest infrastructure

## Features

- **Product Catalog** — Browse, filter, and search products with clean presentation
- **Product Management** — Seller dashboard for adding, editing, and organizing products
- **Category Organization** — Group products for easy discovery
- **Health Endpoints** — Liveness and readiness checks for production monitoring
- **Docker Compose** — One-command infrastructure: PostgreSQL + Redis + app services
- **API Documentation** — Swagger/OpenAPI for backend endpoints
- **Security Hardened** — Helmet, CORS, rate limiting, input validation
- **Mobile-First UI** — Responsive design built for smartphones

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | [NestJS](https://nestjs.com/) 10 — modular, DI-heavy Node.js framework |
| **Frontend** | [Next.js](https://nextjs.org/) 16 — App Router, React 18, Tailwind CSS |
| **ORM** | [Drizzle ORM](https://orm.drizzle.team/) — type-safe, lightweight PostgreSQL client |
| **Database** | [PostgreSQL](https://www.postgresql.org/) 16 (via `postgres:16-alpine`) |
| **Cache** | [Redis](https://redis.io/) 7 (via `redis:7-alpine`) |
| **Validation** | class-validator + class-transformer (backend), Zod-ready (frontend) |
| **Auth** | JWT-based with bcrypt password hashing |
| **File Storage** | AWS S3-compatible (via `@aws-sdk/client-s3`) |
| **Logging** | Winston structured logging (via nest-winston) |
| **Docs** | Swagger/OpenAPI (`@nestjs/swagger`) |
| **Language** | TypeScript 5.9 — strict mode throughout |
| **Package Manager** | pnpm 9 — fast, disk-efficient monorepo |

## Architecture

```
microcatalog/
├── backend/          # NestJS API — modular monolith
│   ├── src/
│   │   ├── modules/  # Feature modules (auth, product, catalog, ...)
│   │   ├── shared/   # Database, pipes, filters, interceptors
│   │   └── main.ts   # Bootstrap
│   ├── drizzle.config.ts
│   └── Dockerfile
├── frontend/         # Next.js 16 — App Router
│   ├── src/app/      # Route groups + pages
│   ├── src/components/
│   └── Dockerfile
├── docker-compose.yml # PostgreSQL + Redis + backend + frontend
├── ops/              # Deployment scripts
├── docs/             # Architecture, roadmap, environment specs
└── pnpm-workspace.yaml
```

### Data Flow

```
Client (mobile/web)
    ↕ HTTP/JSON
NestJS API (backend:3000)
    ↕ Drizzle ORM
PostgreSQL ─── Redis (cache)
```

## Quick Start

### Prerequisites

- Node.js ≥ 20
- pnpm ≥ 9 (`npm i -g pnpm`)
- Docker & Docker Compose

### Setup

```bash
# 1. Clone & install
git clone https://github.com/alirezasafaei-dev/microcatalog.git
cd microcatalog
pnpm install

# 2. Configure environment
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. Start infrastructure (PostgreSQL + Redis)
docker compose up -d

# 4. Run database migrations
pnpm --filter @microcatalog/backend db:migrate

# 5. Start development servers
pnpm dev:backend   # http://localhost:3000
pnpm dev:frontend  # http://localhost:3001
```

> **One-command full stack:** `docker compose up -d` starts all four services (postgres, redis, backend, frontend).

## Quality Gates

| Check | Command |
|---|---|
| Install | `pnpm install` |
| Lint all | `pnpm lint` |
| Type-check all | `pnpm type-check` |
| Test all | `pnpm test` |
| Build all | `pnpm build` |
| Format check | `pnpm format:check` |
| Backend type-check | `pnpm --filter @microcatalog/backend type-check` |
| Backend lint | `pnpm --filter @microcatalog/backend lint` |
| Backend test | `pnpm --filter @microcatalog/backend test -- --runInBand` |
| Backend build | `pnpm --filter @microcatalog/backend build` |
| Frontend lint | `pnpm --filter frontend lint` |
| Frontend test | `pnpm --filter frontend test` |
| Frontend build | `pnpm --filter frontend build` |

## Scripts

```bash
pnpm dev              # Run both apps in parallel (development)
pnpm build            # Build both apps
pnpm start            # Start built apps in parallel
pnpm test             # Run all workspace tests
pnpm lint             # Lint all workspaces
pnpm format           # Format code with Prettier
pnpm type-check       # TypeScript checking across workspaces
pnpm db:seed          # Seed database with sample data
pnpm clean            # Remove all build artifacts and node_modules
```

## Deployment

```bash
# Standard VPS deployment
pnpm deploy:production

# Smoke test after deploy
pnpm deploy:smoke
```

See [`ops/deploy/`](./ops/deploy/) and [`docs/`](./docs/) for detailed deployment guides.

## Contributing

Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for commit conventions, code review guidelines, and testing requirements. All contributions must pass the quality gates listed above.

**Commit convention:** [Conventional Commits](https://www.conventionalcommits.org/) — `feat(scope): message`, `fix(scope): message`, etc.

## License

[MIT](./LICENSE) © 2026 [Alireza Safaei](https://github.com/alirezasafaei-dev)
