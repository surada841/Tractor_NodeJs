# Scope and Objectives

## 1. Business Objectives
1. Eliminate paper/notebook tracking errors for tractor haulage owners managing multi-load material deliveries, partial payments, and bulk customer settlements.
2. Provide instant visibility into **Billed vs. Collected vs. Outstanding Receivables vs. Vehicle Expenses vs. Net Profit** per month and per customer.
3. Guarantee verifiable, tamper-evident customer billing via globally unique immutable **Transaction IDs**, **QR verification**, **signed `.pdf` receipts**, and **WhatsApp sharing**.
4. Give platform operators a single **Super Admin Console** to onboard, monitor, grant role-wide module visibility, manage subscriptions/expiries, activate/deactivate, and audit multiple independent haulage businesses cleanly.
5. Establish a strict **Spec-Gate** documentation discipline before Spring Boot & PostgreSQL implementation so frontend and backend stay 100% aligned across `dev`, `test`, `preprod`, and `prod`.

---

## 2. In-Scope (Release v1.0 — Backend & Production Readiness)
- **Authentication & Onboarding:** Unified registered-email sign-in (`BUSINESS_OWNER` and `SUPER_ADMIN`), Vaartix Free Plan Email OTP for owner self-registration (gated by `platform_settings.allow_self_registration`), Email OTP Forgot Password for both roles, owner Change Password (old password + Email OTP), Super Admin direct owner registration (no OTP), and Super Admin password reset (no old password).
- **Multi-Tenant Isolation:** Strict server-side `business_id` filtering derived exclusively from authenticated JWT claims, plus optional PostgreSQL RLS defense-in-depth.
- **Customer & Ledger Management:** CRUD for customers (`name`, `mobile`, `village`), delete guard if bookings exist, customer summary totals (`total`, `paid`, `remaining`), and customer ledger view.
- **Load Bookings & Payments:** Create/edit/delete bookings (dynamic Master Data materials, `loads`, `pricePerLoad`, `totalAmount`, optional `vehicleInfo`, `deliveryStatus`), optional advance payment on creation, single booking payments, deterministic bulk payment allocation (`UNPAID` before `PARTIAL`, oldest `bookingDate` first), and itemized receipts.
- **Secure Transaction Receipts & Public Verification:** Global sequential IDs `[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]`, unique QR verification tokens, unauthenticated `/verify/$transactionId` page (`VERIFIED` / `MISMATCH DETECTED` / `CANCELLED` / `NOT FOUND`), downloadable digitally signed `.pdf` receipts with SHA-256 canonical hashes, WhatsApp Click-to-Chat / Web Share PDF dispatch directly inside every module's **Receipt** option (`/bookings`, `/dashboard`, `/customers/$customerId`, Payment History, and Bulk Settlements, without a separate `All Receipts` UI module per `ADR-024`), amendment logging, and permanent sequence non-reuse on cancellation.
- **Dynamic Master Data & Vehicle Expenses:** Tenant-customizable Load Types and Expense Categories in `/master-data` merged with seeded platform defaults cleanly feeding `/bookings` and `/expenses`.
- **SaaS Subscriptions & Automatic Expiry:** Razorpay checkout (`1M`/`3M`/`6M`/`1Y` settled to Super Admin's merchant account), 1-month (`30`-day) free trial on owner registration, remaining active days carryover on early renewal, dashboard countdown (`daysRemaining` + `expiresAt`), Super Admin manual plan/expiry overrides, and automated expiry deactivation (`INACTIVE` + `"User deactivated"` login block).
- **Reports & Exports:** Business monthly reports (cash-date collection vs. booking-date billing), standardized UTF-8 BOM CSV exports across operational & admin screens (`/bookings`, `/customers`, `/customers/$customerId`, `/expenses`, `/reports`, `/audit-logs`, `/super-admin/businesses`, `/super-admin/businesses/$businessId`, `/super-admin/audit-logs`, and `/settings` one-click All Data export), and print views.
- **User Auditing & Observability:** Immutable `audit_logs` recording who logged in as which owner/business, compact field-level `old -> new` `changes` JSONB diffs across creates/updates/deletes/status toggles/amendments/cancellations, CSV exports, and correlated `X-Request-Id` / `traceId` logging.
- **Super Admin Governance:** Role-wide `owner_allowed_modules` access control, direct owner onboarding, subscription management, password reset, business activation/deactivation, 6-tab read-only business inspection, cross-tenant Audit Report, and dual-section Platform Settings.
- **Mobile Distribution:** Capacitor Android APK build pipeline (`npm run build:apk`).

---

## 3. Out-of-Scope (Deferred to v2.0+)
- Dedicated Fleet/Tractor entity tables & Driver master tables (beyond optional per-booking `vehicleInfo` text).
- Per-material or per-village default rate cards in `BusinessSettings`.
- Automated server-side WhatsApp Business Cloud API delivery (v1 uses Click-to-Chat `wa.me` + client/Web Share PDF with honest non-delivery-claiming feedback).
- Multi-user staff roles within a single business (e.g., `MANAGER`, `DRIVER`, `ACCOUNTANT`).
- GST / e-Way bill tax calculations and automated multi-tax invoicing.
