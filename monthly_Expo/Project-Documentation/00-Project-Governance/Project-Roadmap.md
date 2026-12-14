# Project Roadmap

## Phase 1 — Frontend Foundation & Complete Local Demo Workspace *(Completed)*
- [x] Visual design system (`shadcn/ui`, Tailwind CSS v4, Recharts) and typed domain models (`src/lib/tractor/types.ts`).
- [x] Unified email Login, Vaartix OTP simulation, Forgot Password for both roles, and role-protected shells (`AppShell` & `SuperAdminShell`).
- [x] Customer ledgers, load bookings, single/bulk FIFO payments, Master Data (Load Types & Expense Categories), vehicle expenses, monthly reports, and Subscription checkout + countdown + auto-expiry sweep.
- [x] Secure Transaction Receipts: global `[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]` generator, pure-TS QR matrix, binary `.pdf` receipt + SHA-256 tamper check, WhatsApp share helper inside existing Receipt actions across modules, and public `/verify/$transactionId` route (`ADR-024`: no standalone `/receipts` UI module).
- [x] Streamlined Super Admin Console (`/super-admin/dashboard`, `/businesses`, `/businesses/$businessId`, `/audit-logs`, `/settings`) and Capacitor APK build (`dist-apk/`).
- [x] Vitest verification (`9` test files, `43+` tests covering finance, receipts, module access, expiry, unified login, support card, audit reports, master data, and routing).

## Phase 2 — Specification Freeze & Architecture Governance *(Current Phase — Final Audit)*
- [x] Consolidate full documentation under `Project-Documentation/` and enable `AGENTS.md` Spec-Gate.
- [x] Complete project-wide documentation & frontend readiness audit and align API client service definitions (`monthly_Expo/src/lib/api/`).
- [ ] Confirm open architectural decisions in `07-changelog-and-decisions.md` (Section 2 Open Decisions #1–#9) before backend coding starts.

## Phase 3 — Java 25 + Spring Boot 4.1.x + PostgreSQL 17 Backend Build *(Not Started — Awaiting Separate Approval)*
- [ ] Replace empty 0-byte skeleton files in `backend/` with real Maven multi-profile Spring Boot `4.1.3` / `4.2.0` project, Java `25` LTS toolchain, and Docker Compose `postgres:17-alpine`.
- [ ] Implement Flyway `V1__init.sql`, `V2__seed_platform_defaults.sql`, and `V3__secure_receipts.sql` migrations with Hibernate `ddl-auto: validate`.
- [ ] Implement Spring Security stateless JWT auth, Vaartix email OTP integration, Razorpay order/webhook HMAC verification, `TenantContext` + PostgreSQL RLS enforcement, and PKCS#7 receipt signing.
- [ ] Implement Business Owner, Super Admin, Secure Receipts, and Public Verify REST controllers + `@Transactional` bulk allocation & sequence engines.
- [ ] Build Testcontainers PostgreSQL 17 integration tests and REST API contract tests.

## Phase 4 — Frontend Live-API Wiring, Staging & Production Rollout *(Pending Backend)*
- [ ] Switch `demo-store.tsx` / data hooks to live `src/lib/api/*` services via env flag (`VITE_DATA_MODE=api`).
- [ ] Deploy to `preprod` (staging) and execute full functional, security, and performance QA suites.
- [ ] Execute `prod` cutover checklist, TLS/backup verification, and v1.0.0 release tag.
