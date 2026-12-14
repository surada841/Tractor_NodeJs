# 01 — Product Scope and Roles

This specification freezes **who** uses Tractor Expo (`monthly_Expo`), **every active route**, and **v1 vs. v2 boundaries**.

---

## 1. User Roles (`DemoRole`)

| Role | Scope | Permissions |
| :--- | :--- | :--- |
| **`BUSINESS_OWNER`** | Single `businessId` | Full CRUD on tenant's `customers`, `bookings`, `payments`, `bulkPayments`, `transactionReceipts` (immutable receipts + amendments/cancellation), `expenses`, `master_load_types` / `master_expense_categories`, `BusinessSettings` (mobile editable; profile locked), subscriptions, monthly reports/CSV, and own password (old password + OTP). Accessible modules are governed globally by `ownerAllowedModules`. |
| **`SUPER_ADMIN`** | Global (`businessId = null`) | Platform KPIs (`/super-admin/dashboard`), business directory & 6-tab read-only drilldown (`/super-admin/businesses/$businessId` with per-tab/report CSV), direct Tractor Owner registration (no OTP), role-wide `Module Access`, business activate/deactivate, manual subscription plan/expiry overrides, owner password reset (no old password), cross-tenant Audit Report + CSV, `PlatformSettings` (Support & Razorpay/Vaartix), and own password. *(No cross-tenant `/analytics`, `/reports`, `/users`, `/subscriptions`, or `/master-data` modules.)* |

> **UI Decision (ADR-014 / ADR-016):** Role-wide **Module Access** sits beside **Register Tractor Owner** on `/super-admin/businesses` (configuring visibility for the entire `BUSINESS_OWNER` role globally, not per individual business); row **Actions** cover **View Business**, **Manage Subscription**, **Reset Password**, and **Activate/Deactivate Business**.

---

## 2. Complete Frontend Route Inventory (`monthly_Expo/src/routes/`)

- **Public:**
  - `/login` (Unified registered-email **Login** for Business Owners & Super Admins with automatic role-based redirect + compact Demo Accounts strip under Login, **Registration** with email OTP when `allowSelfRegistration` is enabled, Forgot Password via Email OTP for both roles, and public **Platform Support** contact footer showing `platformName`, `supportEmail`, and `supportPhone`)
  - `/verify/$transactionId` (Public unauthenticated QR Receipt Verification portal validating `?token=...`, displaying authoritative server transaction details, `VERIFIED` / `MISMATCH DETECTED` / `CANCELLED` / `NOT FOUND` banners, payment confirmation badge, and uploaded `.pdf` digital seal verification)
- **Business Owner (`/_app/*`):**
  - `/` & `/dashboard` — Subscription Plan Countdown & Last Date card (**days remaining** + **plan end date / `expiresAt`**), KPIs, 6-month income vs. expense chart, expense breakdown, recent bookings & expenses, quick actions
  - `/bookings` — Filtered load bookings table/cards, booking CRUD using dynamic Master Data load types + optional `vehicleInfo`, advance payment, mark delivered, payment history, bulk settlement, extended Actions menu (`View Booking`, `View Receipt`, `Download Receipt PDF`, `Share Receipt on WhatsApp`, `Verify Receipt`), CSV export
  - `/customers` — Customer directory, outstanding-only filter, customer CRUD, bulk settlement trigger, CSV export
  - `/customers/$customerId` — Individual customer financial summary, booking ledger, bulk settlement history, CSV export
  - `/expenses` — Vehicle expense ledger (seeded defaults + custom Expense Categories), type & month filters, CSV export
  - `/reports` — Monthly financial report (`YYYY-MM`), CSV export, print view
  - `/master-data` — Dedicated Master Data module where Business Owners add, activate/deactivate, and delete custom Load Types (Materials) and custom Expense Categories (synced immediately to **New Load Booking -> Material** and **Add Expense -> Category** selectors & filters) alongside read-only seeded defaults
  - `/subscription` — Subscription plan selection (`1 Month`, `3 Months`, `6 Months`, `1 Year`) + Razorpay checkout to Super Admin merchant account + payment history + **Platform Support Contact** card (`platformName`, `supportEmail`, `supportPhone`) for issues or manual renewal
  - `/settings` — Read-only Business Profile details (`businessName`, `ownerName`, `email`, `address`) with editable **Business Mobile**, **Platform Support & Help** card (`platformName`, `supportEmail`, `supportPhone`), Change Password (old password + Vaartix Email OTP), and **One-Click Download All Data (CSV)** (no demo switcher/reset cards)
  - `/audit-logs` — **Audit Report**: tenant activity & audit history (who logged in, login timestamp, creates/edits/deletes with old->new diffs, CSV exports) + CSV export
- **Super Admin (`/super-admin/*`):**
  - `/super-admin/dashboard` — Platform KPIs, registration growth, 6-month series, expense pie
  - `/super-admin/businesses` — Multi-filter business directory (Business Name, Owner, Mobile, Email, Subscription plan & expiry, Status), **Register Tractor Owner**, **Module Access** (right of Register Tractor Owner, role-wide for all Tractor Owners), **Run Expiry Check**, + **Actions** dropdown (**View Business**, **Manage Subscription**, **Reset Password**, **Activate/Deactivate Business**) + CSV export
  - `/super-admin/businesses/$businessId` — 6-tab read-only inspection (`overview`, `customers`, `bookings`, `payments`, `expenses`, `reports`) + per-tab/report CSV export
  - `/super-admin/audit-logs` — **Audit Report**: cross-tenant security & CRUD audit log tracking who logged in, timestamps, and all CRUD operations across Tractor Owners with owner/business search & filters + CSV export
  - `/super-admin/settings` — Two independently saved sections: **Platform & Support Details** (`platformName`, `supportEmail`, `supportPhone`, `allowSelfRegistration`) and **Super Admin Razorpay Merchant & Vaartix Email OTP** (`razorpayKeyId`, `razorpayAccountName`, `vaartixSenderEmail`, `1M`/`3M`/`6M`/`1Y` pricing), plus Super Admin own password change (no demo reset card)

---

## 3. Scope Boundaries

- **v1 (Target Backend & Mobile):** Multi-tenant core ledger, dynamic Master Data (Load Types), Vaartix Free Plan email OTP (self-register, forgot password, change password), Super Admin direct owner registration, Razorpay subscriptions (`1M`/`3M`/`6M`/`1Y` to Super Admin account), one-click full CSV export, immutable audit trail (`audit_logs`), Spring Boot 4.1.x + PostgreSQL 17, and Capacitor Android APK packaging.
- **v2+ (Gated by Spec-Gate):** Vehicle/driver master tables, per-village automatic distance pricing, server-side WhatsApp Cloud API, multi-user business staff, GST invoicing.
