# Changelog

All notable changes to **Tractor Expo (`monthly_Expo`)** are recorded here.

## [0.6.13] — 2026-12-14
### Changed (Customer-Focused Audit Event Details Popup)
- Removed Tractor Owner and technical metadata (`User`, `Role`, `Business`, `Entity ID`, `Trace ID`, `IP Address`) from the **Audit Event Details** popup (`audit-report-view.tsx`) and focused the popup on Date & Time, Action, Outcome, Module, **Affected Customer**, **What Happened**, and recorded changes.
- Updated `BookingController.java` and `PaymentController.java` to include the affected customer's name and `+91` mobile number in every booking, payment, bulk payment, delivery completion, and soft-delete audit entry.

## [0.6.12] — 2026-12-14
### Changed (Remove Verification URL, SHA-256 Hash, Integrity Seal & Notice from PDF & WhatsApp)
- Removed visible `Verification URL`, `SHA-256 Receipt Integrity Hash`, `Integrity Seal`, and `"This receipt is digitally verifiable..."` text blocks from downloaded PDF receipts (`pdf.ts` & `ReceiptService.java`) and removed raw Verification URLs from WhatsApp share messages (`receipts.ts` & `ReceiptService.java`).

## [0.6.11] — 2026-12-14
### Changed (Soft-Delete INACTIVE State, Disabled Action Styling & Newest-First Ordering)
- Added Flyway `V8__soft_delete_status.sql` adding `status` (`'ACTIVE' | 'INACTIVE'`) and `deleted_at` across `customers`, `bookings`, `vehicle_expenses`, `master_load_types`, `master_expense_categories`, and `master_villages`, converting delete operations to soft-delete (`INACTIVE`) so database records are never physically erased.
- Kept **Delete Booking** and **Edit Booking** / **Edit Customer** / **Delete Customer** always visible in Actions, styled disabled/light-grey when blocked:
  - **Edit Booking**: disabled once any payment is recorded (`paid > 0`).
  - **Delete Booking**: enabled for `UNPAID` (`paid == 0`) and **fully `PAID`** (`paid >= totalAmount`); disabled for `PARTIAL` (`0 < paid < totalAmount`).
  - **Edit Customer**: disabled when customer has any payment (`paid > 0`).
- Updated backend queries and frontend lists so newly added records appear **first** across Bookings, Customers, Expenses, and Master Data.

## [0.6.10] — 2026-12-13
### Changed (Payment-Only Receipts & Lock Paid Booking Delete / Customer Edit)
- Enforced that creating a new booking without an advance payment does **not** automatically issue a receipt (`demo-store.tsx` & `BookingController.java`); receipts are minted only when a payment is actually recorded.
- Hid the **Delete** action for partially/fully paid bookings (`paidAmount > 0`) in `/bookings` (`bookings.tsx`; backend `DELETE /api/bookings/{id}` already returns `409 Conflict`).
- Hid **Edit** in `/customers` Actions menu for any customer with `totalPaid > 0` (`customers/index.tsx`) and enforced `409 Conflict` in backend `PUT /api/customers/{id}` (`CustomerController.java`).

## [0.6.9] — 2026-12-13
### Added & Changed (+91 10-Digit Mobile Validation & Rich Backend Audit Details)
- Added reusable `MobileInput` component with locked **`+91`** prefix and strict 10-digit numeric validation (`0-9` only, `maxLength={10}`) across frontend mobile inputs (`login.tsx`, `customers`, `settings`, `super-admin`).
- Populated human-readable action notes across backend `auditService.record(...)` calls (`AuthService`, `CustomerController`, `BookingController`, `PaymentController`, `ExpenseController`, `ReceiptService`, `SuperAdminController`) so the **Audit Event Details** popup shows exact details of every action instead of `CREATE on PAYMENT` / empty changes.

## [0.6.8] — 2026-12-13
### Added (Audit Report Details Popup — FR-AUD-05)
- Added clickable **Details** button/cell in `AuditReportView` (`audit-report-view.tsx`) opening a modal popup showing complete audit metadata (timestamp, actor, role, business, action, module, entity ID, trace ID, IP address, outcome, error code) and exact recorded action details / field-level changes (`oldValue` → `newValue`).
- Updated backend `AuditService.java` to return `ipAddress` (via `host(a.ip_address)`) and use the recorded `audit_log_changes` `detail` note as `summary` when available (falling back to `action + " on " + entityType`).

## [0.6.7] — 2026-12-13
### Changed (Include Customer Details & Amount Paid in Receipt QR Code — ADR-030)
- Updated receipt QR code payloads across frontend (`receipts.ts`, `receipt-dialog.tsx`, `verify.$transactionId.tsx`, `pdf.ts`) and backend (`ReceiptService.java`) to encode `Transaction ID`, `Customer`, `Phone`, `Amount Paid`, and `Verify` URL.

## [0.6.6] — 2026-12-13
### Changed (Remove Seeded Default Load Types & Expense Categories — ADR-029)
- Added Flyway `V7__remove_default_master_data.sql` deleting global rows (`WHERE business_id IS NULL`) from `master_load_types` and `master_expense_categories` so Business Owners add all materials, expense categories, and villages manually.
- Updated `demo-store.tsx` in live API mode so `globalLoadTypes` and `defaultExpenseCategories` come solely from PostgreSQL (no hardcoded fallback badges in `/master-data`, New Load Booking, or Add Expense).

## [0.6.5] — 2026-12-13
### Added (Villages Master Data, Customer Village Sync & Login Password Toggle — ADR-028)
- Added Flyway `V6__master_villages.sql` creating the `master_villages` table (`id`, `business_id`, `name`, `is_active`) with case-insensitive unique indexes and PostgreSQL RLS `tenant_isolation_policy` (`20` pure relational tables + `1` sequence).
- Added backend `MasterVillageEntity`, `MasterVillageRepository`, `/api/master-data/villages` CRUD endpoints, and workspace hydration of `customVillages`.
- Added **Villages** management section to Owner `/master-data` synced directly to PostgreSQL, and updated **Customer** module (`/customers`) `Village` field to reflect active Master Data villages.
- Added password show/hide (**view**) toggle button (`Eye` / `EyeOff`) on `/login` password inputs.

## [0.6.4] — 2026-12-12
### Changed (Normalize JSONB to Relational Tables & Remove Dev Dummy Seed — ADR-027)
- Added Flyway `V5__normalize_jsonb_and_remove_demo.sql` replacing `platform_settings.owner_allowed_modules JSONB` and `audit_logs.changes JSONB` with pure relational tables `owner_module_access` and `audit_log_changes` (`19` tables + `1` sequence, zero `JSONB`).
- Removed `backend/src/main/resources/db/seed-dev/V100__demo_tenants.sql` and purged dummy tenant `owner@surada.in` while preserving baseline defaults and `SUPER_ADMIN`.
- Updated `PlatformSettingsEntity`, `TenantGuardService`, `SuperAdminController`, and `AuditService` to read/write purely relational tables.

## [0.6.3] — 2026-12-12
### Changed (Clean Public Verification Page UI & Consistency Fixes — ADR-026)
- Removed the `"Cryptographic Integrity Seal"` (`SHA-256 Hash` + `Signature Seal`) text block beside the QR code and the helper `<CardDescription>` inside the **Verify Downloaded PDF Digital Signature** card on `/verify/$transactionId` (`verify.$transactionId.tsx`), centering the QR + Transaction ID cleanly while preserving PDF tamper verification and authoritative receipt status checks.
- Fixed reactive post-payment receipt handoff (`attachReceiptToPayload`), Capacitor duplicate `DemoStoreProvider` mount (`apk-main.tsx`), strict Super Admin payment receipt lookup (`$businessId.tsx`), full-field PDF integrity checks (`pdf.ts`), real receipt ISO timestamps (`receipts.ts`), stylesheet-aware print `iframe` timing & `@media print` main offset (`receipt-dialog.tsx`, `styles.css`), and OpenAPI/DTO/DB schema alignment (`OpenAPI-Specification.yaml`, `receiptService.ts`, `Database-Design.md`, `Version-History.md`).
- Updated `Functional-Requirements.md` (`FR-RCP-02`), `Acceptance-Criteria.md` (`AC-16`), `07-changelog-and-decisions.md`, and created `ADR-026`.

## [0.6.2] — 2026-12-12
### Changed (Clean Receipt UI, Print CSS Fix & Single-Customer Locked Bulk Pay — ADR-025)
- Cleaned `ReceiptDialog` (`receipt-dialog.tsx`) by removing verbose verification/SHA-256/instruction subtitles, header `RCP-*`/`FINALIZED` pills, and summary `Pending`/`Partial` status badges, and balanced spacing/alignment across the printable receipt layout while preserving the scannable QR code, Transaction ID, signed `.pdf` export, WhatsApp share button, and Verify link.
- Fixed `window.print()` blank sheet bug (`receipt-dialog.tsx` hidden print `iframe` + `styles.css` `@media print` rules).
- Locked customer-scoped **Bulk Pay** (`BulkPaymentDialog` with `defaultCustomerId` from `/customers` and `/customers/$customerId`) so only the clicked customer and their due balance are displayed (never listing other customers), while wiring generated `TransactionReceipt` QR/WhatsApp support onto immediate post-bulk-payment receipts.
- Updated `Functional-Requirements.md`, `Acceptance-Criteria.md`, `02-business-rules-and-state-machines.md`, `07-changelog-and-decisions.md`, `Business-Owner-Manual.md`, and created `ADR-025`.

## [0.6.1] — 2026-12-12
### Changed (Remove Standalone All Receipts Module; Keep QR & WhatsApp Inside All Receipt Actions — ADR-024)
- Removed the standalone **All Receipts** (`/receipts`) module, sidebar navigation entry, and **All Receipts** buttons/menu links from Tractor Owner login (`/bookings`) and `src/routes/_app/receipts.tsx`.
- Preserved Transaction IDs (`[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]`), QR code previews, `.pdf` downloads with SHA-256 verification seal, public verification (`/verify/$transactionId`), and **WhatsApp** sharing directly inside every existing module's **Receipt** action across `/bookings`, `/dashboard`, `/customers/$customerId` (Booking, Payment, and Bulk Settlement receipts), `PaymentHistoryDialog`, and `/super-admin/businesses/$businessId` inspection.
- Updated `Project-Overview.md`, `Scope-and-Objectives.md`, `SRS.md`, `Functional-Requirements.md`, `User-Stories.md`, `Acceptance-Criteria.md`, `Use-Case-Diagrams.md`, `01-product-scope-and-roles.md`, `02-business-rules-and-state-machines.md`, `07-changelog-and-decisions.md`, `Authorization-and-RBAC.md`, `Test-Strategy.md`, `Business-Owner-Manual.md`, `Refund-and-Cancellation-Policy.md`, and `app-routing.test.tsx`.

## [0.6.0] — 2026-12-12
### Added (Secure Transaction Receipts, Unique Transaction IDs, QR Verification, PDF & WhatsApp Sharing — Frontend + Complete Specs, ADR-023)
- Updated `SRS.md`, `Functional-Requirements.md` (`FR-RCP-01`..`FR-RCP-07`), `User-Stories.md`, `Use-Case-Diagrams.md`, `Acceptance-Criteria.md`, `Database-Design.md` (`V3__secure_receipts.sql` with `global_transaction_seq`, `bookings.load_number`, `transaction_receipts`, `receipt_amendments`), `API-Documentation.md`, `OpenAPI-Specification.yaml`, `Authorization-and-RBAC.md`, and `Business-Owner-Manual.md`.
- Implemented frontend-only **Secure Transaction Receipts** in `monthly_Expo`:
  - Automatic unique Transaction ID generation (`[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]`), per-business Load Numbers (`L01`, `L03`, ...), immutable non-reusable sequence & receipt history (`transactionReceipts`, `receiptAmendments`), and `receiptService.ts` API bindings.
  - Real ISO/IEC QR code generation (`src/lib/tractor/qr.ts`), real downloadable binary `.pdf` receipts with embedded QR code & SHA-256 integrity hash (`src/lib/tractor/pdf.ts`), and WhatsApp Click-to-Chat / Web Share API sharing.
  - Extended `/bookings` Actions menu (**View Booking**, **View Receipt**, **Download Receipt PDF**, **Share Receipt on WhatsApp**, **Verify Receipt**, **All Receipts**), added `/receipts` (**All Receipts** history console with 4 summary cards, search/date/load/payment-status filters, sort, pagination, QR codes, immutable amendments/cancellations, CSV & print), and built public `/verify/$transactionId` verification page (`VERIFIED`, `MISMATCH DETECTED`, `NOT FOUND`, `CANCELLED` + PDF integrity check).

## [0.5.14] — 2026-12-12
### Added & Changed (Separate Super Admin Support vs. Razorpay/OTP Settings & Owner Support Contact — ADR-022)
- Split `/super-admin/settings` (`super-admin/settings.tsx`) into two independently saved cards/buttons:
  - **Platform & Support Details** (`Platform Name`, `Support Email`, `Support Mobile`, `Allow New Business Registration`) with its own **Save Platform & Support Details** button.
  - **Super Admin Razorpay Merchant & Vaartix Email OTP** (`Razorpay Key ID`, `Razorpay Account Name`, `Vaartix` sender email, `1M`/`3M`/`6M`/`1Y` plan pricing) with its own **Save Razorpay & OTP Settings** button.
- Surfaced saved `platformName`, `supportEmail`, and `supportPhone` to Tractor Owners in **Platform Support & Help** cards on `/subscription` (`subscription.tsx`) and `/settings` (`_app/settings.tsx`) plus a public support contact strip on `/login` (`login.tsx`) (`GET /api/platform/support`).

## [0.5.13] — 2026-12-12
### Added & Changed (Subscription Start Date & Remaining-Days Carryover — ADR-021)
- Ensured every free trial activates on the exact registration completion date (`startsAt = today`, `expiresAt = today + 30 days` in `verifyDemoOtp` & `createOwnerBySuperAdmin`) and every paid/upgraded subscription activates immediately from the **subscribed date** (`startsAt = today`).
- Added remaining-days carryover when subscribing before current plan expiry (`purchaseSubscription` and `adminChangeSubscriptionPlan`): if `current.status === "ACTIVE"` and `current.expiresAt >= today`, `expiresAt = today + newPlan.durationDays + remainingDays`.
- Updated `/subscription` (`subscription.tsx`) banner and Razorpay Checkout preview to display **remaining days** (`daysLeft`) and carryover breakdown (`+remainingDays left`).

## [0.5.12] — 2026-12-12
### Changed (Email-Only Login Text & Compact Demo Accounts Under Login — ADR-020)
- Updated `/login` subtitle and Login form labels/placeholders from `Registered Email or Mobile` to **`Registered Email`** (`Sign in with registered email.`), removing `"or mobile"` wording on the Login & Registration header while keeping `Mobile Number` on Registration.
- Added a compact **Demo Accounts** quick-login strip right beneath the Login card when the Login tab is active (no `Demo Mode` labels).

## [0.5.11] — 2026-12-12
### Changed (Remove Cross-Owner Switcher, 1-Click Demo Logins & Demo Mode Labels — ADR-019)
- Removed **Switch Business Workspace** (multi-owner quick switching) from Business Owner `AppShell` (`app-shell.tsx`); the account menu now shows only **Business Settings** (when enabled) and **Sign out**.
- Removed the **Demo Accounts (1-Click)** login bar from `/login` (`login.tsx`) so logins use standard Email/Mobile + Password authentication.
- Removed **Demo Mode** badges/text from `/login` (Login & Registration sections) and from the Owner sidebar badge in `AppShell`.

## [0.5.10] — 2026-12-12
### Changed (Super Admin Businesses Table & Settings Cleanup — ADR-018)
- Removed **Reset Platform Demo Data** card (`Reset All Platform Data`) from `/super-admin/settings`.
- Removed `Customers`, `Bookings`, `Total Income`, and `Total Expenses` columns/metrics from the `/super-admin/businesses` directory table, mobile cards, and its CSV export (detailed financial breakdown remains available via **Actions -> View Business**).

## [0.5.9] — 2026-12-12
### Added & Changed (1-Month Free Registration Access & Dashboard Subscription Countdown — ADR-017)
- Extended newly registered Tractor Owner automatic free trial from 14 days to **1 Month (`30` days)** (`planCode: "1M"`, `planLabel: "1 Month Free Trial"`, `amountInr: 0`, `expiresAt: today + 30 days`) for self-registration (`registerDemoAccount`) and set **1 Month Free Trial (`₹0`)** as the default initial access option when Super Admin directly registers an owner (`createOwnerBySuperAdmin`), with automatic deactivation (`INACTIVE` / `"User deactivated"`) upon expiry (`expiresAt < today`).
- Added a **Subscription Plan Countdown** card on the Tractor Owner **Dashboard** (`/_app/dashboard`) showing **days remaining** to use the plan, **Last Plan Date (`expiresAt`)**, and a quick link to `/subscription` (when enabled by Role Module Access).
- Updated `Database-Design.md` (`business_subscriptions.amount_inr CHECK (amount_inr >= 0)`), `API-Documentation.md`, `OpenAPI-Specification.yaml`, `Functional-Requirements.md`, and User Manuals.

## [0.5.8] — 2026-12-12
### Changed (Role-Wide Module Access, Locked Settings Profile & Super Admin Identity — ADR-016)
- Changed Tractor Owner **Module Access** from per-business rows to a single **Tractor Owner role-wide** setting (`platform_settings.owner_allowed_modules`), placing the **Module Access** button beside **Register Tractor Owner** on `/super-admin/businesses` and removing `Module Access` / `Modules` column from individual business rows.
- Removed `Demo Accounts & Session` and `Reset Demo Data` cards from Business Owner `/settings`, and locked registered business profile fields (`Business Name`, `Owner Name`, `Email`, `Address`) so only **Business Mobile** can be edited after registration.
- Fixed the Super Admin identity to name **`Surada Ganesh`** and email **`suradaganesh841@gmail.com`**.

## [0.5.7] — 2026-12-12
### Added & Changed (Audit Report Modules & Super Admin Analytics/Reports Removal — ADR-015)
- Removed **Business Analytics** (`/super-admin/analytics`) and **Global Reports** (`/super-admin/reports`) from Super Admin navigation, routes, and dashboard quick link.
- Added live chronological **Audit Report** recording in `demo-store.tsx` capturing logins (`LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGIN_BLOCKED_INACTIVE`, `DEMO_ACCOUNT_SWITCHED`, `LOGOUT`) and all CRUD operations (`CREATE`, `UPDATE`, `COMPLETE_DELIVERY`, `DELETE`, plan/module overrides) with exact timestamps (`occurredAt`), actor, target business/owner, and field diffs (`changes`).
- Built `/audit-logs` (**Audit Report** for Tractor Owners, respecting `allowedModules`) and `/super-admin/audit-logs` (**Audit Report** for Super Admin with Tractor Owner / Business filter dropdown, search, action/entity filters, and CSV export) plus `auditService.ts`.

## [0.5.6] — 2026-12-12
### Changed (Businesses Consolidation & Owner Module Access Control — ADR-014)
- Removed standalone `/super-admin/users` and `/super-admin/subscriptions` modules from Super Admin navigation and routes.
- Moved **Register Tractor Owner**, **Run Expiry Check**, **Reset Password**, and **Manage Subscription** (`1M`/`3M`/`6M`/`1Y` Change Plan, Extend Time, History) directly into `/super-admin/businesses` and its row **Actions** dropdown.
- Added per-business **Module Access** (`allowedModules`: Hide All Modules or toggle individual Owner modules) in `/super-admin/businesses` **Actions**, enforcing sidebar visibility and route access inside the Tractor Owner workspace (`AppShell`).

## [0.5.5] — 2026-12-12
### Changed (Super Admin Forgot Password OTP & User Management Cleanup — ADR-013)
- Enabled **Vaartix Email OTP Forgot Password** recovery for `SUPER_ADMIN` accounts in addition to `BUSINESS_OWNER` accounts on `/login`.
- Removed the `Owner Status` column/badge, `Owner Status` filter, `Activate`/`Deactivate` buttons, and `"Protected"` text from `/super-admin/users` (and removed `activateUser`/`deactivateUser` endpoints from `superAdminService.ts`).

## [0.5.4] — 2026-12-12
### Added & Changed (Dynamic Expense Categories Master Data — ADR-012)
- Expanded Business Owner `/master-data` module to manage custom **Expense Categories** (Add, Activate/Deactivate, Delete) alongside **Load Types (Materials)**.
- Wired active custom Expense Categories directly to the **Add Expense** / **Edit Expense** `Category` selector and Category filter in `/expenses`, with custom label/badge formatting across charts and ledgers.
- Updated `Database-Design.md` (`master_expense_categories`, widened `vehicle_expenses.type` to `VARCHAR(48)`) and `OpenAPI-Specification.yaml`.

## [0.5.3] — 2026-12-12
### Changed (Unified Login & Registration — ADR-011)
- Replaced the 3-tab `/login` screen (`Owner` | `Super Admin` | `Register`) with two clean tabs (**Login** and **Registration**).
- Unified authentication into `POST /api/auth/login` so both Super Admins and Business Owners sign in on the same **Login** form and automatically route based on their assigned `role`.
- Removed `authService.superAdminLogin` and `/api/auth/super-admin/login`.

## [0.5.2] — 2026-12-12
### Added & Changed (Super Admin Subscription Tracking & Automatic Expiry Deactivation — ADR-010)
- Added dedicated Super Admin **Subscriptions** console (`/super-admin/subscriptions`) displaying which owner/business subscribed to which plan (`1M`/`3M`/`6M`/`1Y`), amount paid, Razorpay/Admin reference, expiry countdown, and live account status + CSV export.
- Implemented automatic subscription expiry enforcement (`syncExpiredSubscriptions`): expired plans (`expiresAt < today`) automatically transition subscription to `EXPIRED` and both `business.status` and `owner.status` to `INACTIVE` (live UI timer + boot + login/session check -> `"User deactivated"`).
- Added manual Super Admin actions to **Change Plan** (`1M`/`3M`/`6M`/`1Y` with optional custom date) and **Extend / Adjust Deactivation Time** (`+days` or exact `expiresAt` date), automatically reactivating (`ACTIVE`) or deactivating (`INACTIVE`) the owner & business.

## [0.5.1] — 2026-12-12
### Changed (Dedicated Owner Master Data Module & Super Admin Cleanup — ADR-009)
- Moved Load Types Master Data out of Business Owner `/settings` into its own dedicated Business Owner module at `/master-data` (sidebar item **Master Data**).
- Ordered active custom business Load Types cleanly at the top of the **New Load Booking** `Material` selector and `/bookings` material filter so newly added materials reflect immediately.
- Removed the `/super-admin/master-data` route, Super Admin navigation entry, and `/api/super-admin/master-data/load-types` endpoints so Master Data is owned strictly by each Tractor Owner (alongside read-only system-seeded defaults).

## [0.5.0] — 2026-12-12
### Added & Changed (Master Data, Vaartix Email OTP, Razorpay Subscriptions, Full CSV, Android APK)
- Added dynamic Master Data (`master_load_types`) + `/super-admin/master-data` and owner Load Type customization.
- Standardized deactivated owner/business login error message to `"User deactivated"`.
- Added Email-or-Mobile login, **Vaartix Free Plan** email OTP flows (self-registration, Forgot Password, Change Password verification), and Super Admin direct Tractor Owner registration (no email OTP).
- Added SaaS Subscription model (`1M`, `3M`, `6M`, `1Y`) with Razorpay Checkout settling to Super Admin's Razorpay merchant account (`/_app/subscription` + `/super-admin/settings`).
- Added one-click "Download All My Data (CSV)" export via shared safe `src/lib/tractor/csv.ts` across operational screens.
- Added Capacitor Android `.apk` configuration (`capacitor.config.ts`) and `Android-APK-Build-Guide.md`.

## [0.4.0] — 2026-12-10
### Changed (SaaS Multi-Tenant DB Storage Optimization — ADR-007)
- Eliminated duplicate `payment_allocations` table (projecting `BulkPayment.allocations` from `payments.bulk_payment_id`).
- Removed derived `payments.source` column, redundant `created_at`/`updated_at` columns on transaction tables, and redundant `businesses.created_at` / `registration_verifications` timestamps.
- Slimmed `audit_logs` from 24 columns to 13 (`trace_id UUID`, `ip_address INET`, single compact `changes JSONB` delta column; dropped duplicated names, `summary`, `event_category`, `session_id`, and HTTP access columns).
- Replaced low-selectivity indexes with partial indexes (`uq_payments_bulk_booking`, `idx_payments_bulk`, `idx_audit_logs_entity`) and updated `ER-Diagram.png` + `Database-Dictionary.xlsx`.

## [0.3.0] — 2026-12-10
### Added (CSV Exports, Audit Trail & Full-Stack Observability Specs)
- Documented standardized **Export CSV** coverage across all operational & admin views (`/bookings`, `/customers`, `/customers/$customerId`, `/expenses`, `/reports`, `/audit-logs`, `/super-admin/businesses`, `/super-admin/businesses/$businessId` tabs, `/super-admin/users`, `/super-admin/reports`, `/super-admin/audit-logs`) via shared `src/lib/tractor/csv.ts` (UTF-8 BOM + RFC-4180 + formula-injection guard).
- Added immutable PostgreSQL `audit_logs` table, `AuditService` (`REQUIRES_NEW` durability for failed/denied events, redacted `old_values`/`new_values` JSONB diffs, login & owner-switch tracking), and `/audit-logs` + `/super-admin/audit-logs` APIs & screens.
- Added end-to-end logging spec (`X-Request-Id` / `traceId` correlation, `src/lib/error-capture.ts`, `POST /api/client-logs`, and Spring Boot 4 structured logging + SLF4J MDC) across `01`–`09` and `ADR-006`.

## [0.2.1] — 2026-12-10
### Added & Fixed (Documentation Audit Closure)
- Completed all endpoints and schemas in `05-API-Documentation/OpenAPI-Specification.yaml`.
- Added `08-Deployment-and-Operations/Initial-Bootstrap-and-Seeding.md` (secure `SUPER_ADMIN` bootstrap & `.env.example` templates).
- Added booking `totalAmount >= paidAmount` edit guard and CSV export/formula-escaping spec to `02-Engineering-Specification-Pack/02-business-rules-and-state-machines.md`.
- Updated `04-Database-Documentation/Database-Dictionary.xlsx` to include 100% of `V1__init.sql` columns (`created_at`, `updated_at`, `notes`, `registration_verifications`, `payment_allocations.business_id`).
- Added `01-Requirements/Use-Case-Diagrams/Use-Case-Diagrams.png`, corrected `.html` receipt download reference in `Business-Owner-Manual.md`, and synced `monthly_Expo/roadmap.md`.

## [0.2.0] — 2026-12-10
### Added
- Created complete `Project-Documentation/` hierarchy (`00-Project-Governance/` through `11-Releases-and-Version-Control/`) analyzing the React/TanStack frontend and defining the compatible **Java 25 LTS + Spring Boot 4.1.3/4.2.0 + PostgreSQL 17.x + Flyway** backend architecture across `dev`, `test`, `preprod`, and `prod`.
- Added root Spec-Gate rule (`AGENTS.md`) requiring documentation verification and confirmation before implementing undocumented features.

### Changed
- Removed `Business Status` column/badge from Super Admin User Management (`monthly_Expo/src/routes/super-admin/users.tsx`), keeping Owner Status and Assigned Business link.

## [0.1.0] — 2026-12-05
### Added
- Initial TanStack Start + React 19 frontend (`monthly_Expo`) with Business Owner portal, Super Admin console, deterministic bulk payment allocation (`finance.ts`), receipt dialog, CSV exports, and Vitest test suite (`21` tests).
