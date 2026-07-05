# MVP Execution Plan — SUPERSEDED

> **This document is archived.** The full roadmap is at `docs/ROADMAP-FULL.md`.

**Updated:** 2026-06-25
**Owner:** Engineering
**Planning mode:** execution-ready task breakdown for the next implementation passes

---

## 1. Planning Principles

- Keep MVP scope narrow: seller login, catalog management, public catalog, and launch readiness.
- Deliver in vertical slices that can be tested end-to-end.
- Every implementation task must include backend tests or frontend verification, plus lint/type/build checks for the touched workspace.
- Do not add advanced features until all P0 tasks in this plan are complete.

---

## 2. Current Baseline

### Done or Mostly Done

- Monorepo, backend, frontend, Docker Compose, documentation, and initial CI/security workflow files exist.
- Backend shared infrastructure exists for validation, response envelopes, exception filtering, database access, health endpoints, and Swagger.
- Initial Drizzle schema/migration exists for auth/session, merchants, categories, products, media, and audit tables.
- An initial OTP/session backend slice exists and should be reviewed/hardened before broader feature work.

### Known Gaps

- Frontend test script now runs with a minimal Jest dependency and `--passWithNoTests`; meaningful UI tests are still pending.
- Auth slice still needs production hardening: SMS provider abstraction, audit events, deterministic test seams, and integration/API tests.
- No seller profile endpoint, category API, product API, media flow, public catalog API, or real catalog UI exists yet.
- Deployment path is documented but not validated against a working MVP.

---

## 3. Milestones

| Milestone | Goal | Exit Criteria |
|---|---|---|
| M0 — Quality Gate Repair | Make repository checks reliable before feature acceleration. | `pnpm lint`, `pnpm build`, backend tests, and a defined frontend test strategy pass or are intentionally disabled with documentation. |
| M1 — Auth and Seller Access | Seller can authenticate and access protected profile/session APIs. | OTP request/verify, session lookup, logout, `/me`, auth guard, and auth tests are complete. |
| M2 — Catalog Admin API | Seller can manage categories and products. | Protected category/product CRUD exists with validation and tests. |
| M3 — Publishable Catalog | Seller can publish/archive products and public APIs expose only published content. | Publish/archive rules, public list/detail APIs, and contract tests pass. |
| M4 — Public UI | Visitor can browse a mobile-first catalog. | Frontend renders catalog list/detail and contact CTA from API data or stable fallback fixtures. |
| M5 — Launch Hardening | MVP can be deployed and operated safely. | Media MVP, logging/audit, security hardening, production compose validation, and runbook verification are complete. |

---

## 4. Task Board

### M0 — Quality Gate Repair

| ID | Status | Priority | Task | Scope | Acceptance Criteria |
|---|---|---|---|---|---|
| M0-T1 | Done | P0 | Fix frontend test gate | Add minimal frontend test dependencies/config or replace the script with a documented no-test placeholder until UI tests exist. | `pnpm --filter frontend test` exits successfully and CI no longer fails because `jest` is missing. |
| M0-T2 | Done | P0 | Add root quality command documentation | Document exact local commands for backend/frontend lint, test, type-check, and build. | README or docs list commands that match package scripts and current workspace names. |
| M0-T3 | Todo | P0 | Verify clean migration path | Run migrations from an empty local database and document any required env values. | A clean DB can be created from migrations and verification steps are recorded. |

### M1 — Auth and Seller Access

| ID | Status | Priority | Task | Scope | Acceptance Criteria |
|---|---|---|---|---|---|
| M1-T1 | Done | P0 | Harden OTP request flow | Add SMS provider interface, development/noop provider, safe logging, cooldown policy constants, and test seams for OTP generation/time. | OTP is never returned by API, provider failure maps to a controlled error, and unit tests cover cooldown/provider failure. |
| M1-T2 | Todo | P0 | Harden OTP verify/session flow | Add integration/API tests for valid OTP, invalid OTP, expired OTP, max attempts, token hash storage, and logout invalidation. | Auth happy/failure paths pass against a test database or reliable mocked repository boundary. |
| M1-T3 | Done | P0 | Add seller profile endpoint | Implement `GET /me` using the auth guard. | Authenticated request returns seller identity and session id; anonymous request is unauthorized through the guard; response matches API contract. |
| M1-T4 | Done | P0 | Add auth audit events | Record OTP requested, OTP verified, login failed, session created, and logout without storing secrets. | Audit rows are written for security-relevant auth events and tests verify sensitive data is not persisted. |
| M1-T5 | Todo | P1 | Add rate limiting strategy | Implement request/verify throttling at application or infrastructure level. | Repeated OTP abuse is limited while normal login remains usable. |

### M2 — Catalog Admin API

| ID | Priority | Task | Scope | Acceptance Criteria |
|---|---|---|---|---|
| M2-T1 | P0 | Implement category create/list/update | Protected seller endpoints with slug uniqueness, active filtering, sort order, and validation. | Seller can create/update/list own categories; duplicates and invalid input are rejected. |
| M2-T2 | P0 | Implement product create/list/detail/update | Protected seller endpoints for draft products with category validation and pagination. | Seller can manage own products; invalid category/duplicate slug are rejected; pagination works. |
| M2-T3 | P0 | Enforce ownership boundaries | Ensure every admin/seller query is scoped to current merchant. | Seller cannot read or mutate another merchant's categories/products/media. |
| M2-T4 | P0 | Add catalog admin tests | Unit/integration/API tests for category and product admin flows. | Critical success and failure paths are covered in automated tests. |

### M3 — Publishable Catalog

| ID | Priority | Task | Scope | Acceptance Criteria |
|---|---|---|---|---|
| M3-T1 | P0 | Implement publish/archive transitions | Add product status transition service and endpoints. | Draft can publish only when required fields are present; archived/draft products are hidden publicly. |
| M3-T2 | P0 | Implement public category/product APIs | Public endpoints for active categories, published product list, and published product detail by slug. | Public APIs expose only active/published content and return deterministic pagination/filtering. |
| M3-T3 | P0 | Add API contract tests | Verify response envelope, auth behavior, validation errors, pagination, and public visibility rules. | Contract drift is caught by automated tests. |

### M4 — Public UI

| ID | Priority | Task | Scope | Acceptance Criteria |
|---|---|---|---|---|
| M4-T1 | P0 | Build mobile-first catalog home | Replace scaffold home with catalog-oriented landing/list page. | Visitor can see catalog content, loading/empty/error states, and responsive layout. |
| M4-T2 | P0 | Build product detail page | Product detail route with image area, price text, description, category, and CTA. | Published product detail is viewable on mobile and desktop. |
| M4-T3 | P0 | Add contact/inquiry CTA | Use merchant contact settings for phone/WhatsApp CTA. | Visitor can initiate contact from list/detail without requiring authentication. |
| M4-T4 | P1 | Add frontend verification | Add lightweight component/page tests or documented smoke test flow. | Frontend quality gate is meaningful and repeatable. |

### M5 — Launch Hardening

| ID | Priority | Task | Scope | Acceptance Criteria |
|---|---|---|---|---|
| M5-T1 | P0 | Implement media MVP | Upload/delete product images with MIME/size validation and metadata persistence. | Product media can be managed safely and publish checks respect media requirements. |
| M5-T2 | P0 | Add structured logging and correlation IDs | Request logs, correlation propagation, redaction policy, and error correlation. | Logs are machine-readable and secrets/OTP values are not logged. |
| M5-T3 | P0 | Complete security hardening | Validate DTO coverage, error exposure, session TTL, CORS, headers, and abuse controls. | Security checklist passes for all P0 endpoints. |
| M5-T4 | P0 | Validate production compose path | Build and run production-like backend/frontend/database stack. | Health checks pass, persistence works, and runbook commands are verified. |
| M5-T5 | P1 | Backup/restore rehearsal | Add or verify DB backup and restore steps. | Restore is tested once and documented with retention policy. |

---

## 5. Recommended Next Sprint

1. **M1-T1** — harden OTP request with provider abstraction and test seams.
2. **M1-T2** — add auth integration/API tests before building dependent endpoints.
3. **M1-T3** — add seller profile endpoint to complete the first protected user-facing slice.
4. **M2-T1** — begin category management once auth gates are stable.

---

## 6. Definition of Done for Each Task

- Code or docs are updated in the correct workspace.
- No secrets or `.env` files are committed.
- Existing patterns are followed and the implementation remains MVP-focused.
- Relevant tests are added or updated.
- At minimum, touched workspace lint/test/type-check/build commands are run and recorded in the PR.
- Any skipped quality gate has a documented reason and follow-up task.
