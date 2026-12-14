# Version History

| Version | Date | Scope | Status |
| :--- | :--- | :--- | :--- |
| `0.1.0` | 2026-12-05 | Frontend Demo (`monthly_Expo`) with browser storage & API stubs | Released (Local Demo) |
| `0.2.0` | 2026-12-10 | Super Admin Users UI refinement + Full Enterprise `Project-Documentation/` + Spec-Gate | Released |
| `0.4.0` | 2026-12-10 | CSV Exports, Immutable Audit Trail, FE/BE Logging, and SaaS DB Storage Optimization (`11` lean tables) | Released |
| `0.5.0` | 2026-12-12 | Dynamic Master Data, Vaartix Email OTP, Direct Owner Provisioning, Razorpay Subscriptions (`1M`/`3M`/`6M`/`1Y`), One-Click Full CSV, Capacitor APK Config (`14` lean tables) | Superseded |
| `0.5.1` | 2026-12-12 | Dedicated Owner `/master-data` module synced to New Load Booking Material selector; removed Super Admin `/super-admin/master-data` module (ADR-009) | Superseded |
| `0.5.2` | 2026-12-12 | Super Admin `/super-admin/subscriptions` tracking console, automatic expiry-to-deactivation (`INACTIVE`), and manual plan change / expiry extension with auto-sync (ADR-010) | Superseded |
| `0.5.3` | 2026-12-12 | Unified **Login** & **Registration** tabs on `/login` for both Super Admin and Business Owner (`POST /api/auth/login`, ADR-011) | Superseded |
| `0.5.4` | 2026-12-12 | Dynamic **Expense Categories** Master Data synced to **Add Expense** Category dropdown & filters (ADR-012) | Superseded |
| `0.5.5` | 2026-12-12 | Super Admin **Email OTP Forgot Password** + removed `Owner Status`, `Activate`/`Deactivate`, and `Protected` from `/super-admin/users` (ADR-013) | Superseded |
| `0.5.6` | 2026-12-12 | Removed standalone Super Admin Users & Subscriptions modules; consolidated Reset Password, Subscriptions, Owner Registration, and **Owner Module Access Control** (`allowedModules`) into `/super-admin/businesses` (ADR-014) | Superseded |
| `0.5.7` | 2026-12-12 | Removed `/super-admin/analytics` & `/super-admin/reports`; implemented live **Audit Report** (`/audit-logs` + `/super-admin/audit-logs` with Tractor Owner filter & login/CRUD tracking) (ADR-015) | Superseded |
| `0.5.8` | 2026-12-12 | Role-wide Tractor Owner **Module Access** (`platform_settings.owner_allowed_modules`), mobile-only edit + demo cleanup in Owner `/settings`, fixed Super Admin `Surada Ganesh` (`suradaganesh841@gmail.com`) (ADR-016) | Superseded |
| `0.5.9` | 2026-12-12 | Automatic **1-Month (`30`-day) Free Access** upon Tractor Owner registration with auto-deactivation on expiry + **Dashboard** Subscription Days Remaining & Last Date card (ADR-017) | Superseded |
| `0.5.10` | 2026-12-12 | Removed **Reset Platform Demo Data** card from `/super-admin/settings` and `Customers`/`Bookings`/`Total Income`/`Total Expenses` columns from `/super-admin/businesses` directory & CSV (ADR-018) | Superseded |
| `0.5.11` | 2026-12-12 | Removed **Switch Business Workspace** from Owner `AppShell`, removed **Demo Accounts (1-Click)** from `/login`, and removed **Demo Mode** labels from Login, Registration & Owner sidebar (ADR-019) | Superseded |
| `0.5.12` | 2026-12-12 | Updated `/login` & Registration header wording to email-only (`Registered Email`, no `or mobile` text) + added compact **Demo Accounts** strip under Login (ADR-020) | Superseded |
| `0.5.13` | 2026-12-12 | Subscription immediate activation from subscribed/registration date (`startsAt = today`) + carryover of remaining active days (`newPlanDays + remainingDays`) (ADR-021) | Superseded |
| `0.5.14` | 2026-12-12 | Separate save actions for **Platform & Support Details** vs **Razorpay/Vaartix/Plans** in `/super-admin/settings` + visible Support Contact (`platformName`, `supportEmail`, `supportPhone`) for Tractor Owners on `/subscription`, `/settings`, and `/login` (ADR-022) | Superseded |
| `0.6.0` | 2026-12-12 | **Secure Transaction Receipts (Frontend + Complete SRS/Use-Case/DB/API Docs)**: Unique Transaction IDs, QR codes, `.pdf` downloads, WhatsApp sharing, `/receipts` history console, public `/verify/$transactionId`, and extended `/bookings` Actions (ADR-023) | Superseded |
| `0.6.1` | 2026-12-12 | Removed standalone `/receipts` **All Receipts** UI module & nav entries; kept Transaction IDs, QR codes, `.pdf` downloads, and WhatsApp sharing directly inside every existing **Receipt** trigger (ADR-024) | Superseded |
| `0.6.2` | 2026-12-12 | Cleaned `ReceiptDialog` preview UI, fixed blank-sheet print via isolated `iframe` + `@media print`, and locked customer-scoped **Bulk Pay** modals (`/customers`, `/customers/$customerId`) to the clicked customer (ADR-025) | Superseded |
| `0.6.3` | 2026-12-12 | Cleaned `/verify/$transactionId` UI (`ADR-026`), aligned OpenAPI/DTO/DB receipt schemas, and fixed payment receipt reactive closure, APK duplicate provider, print CSS, and PDF verification checks | Superseded |
| `0.6.4` | 2026-12-12 | Normalized `JSONB` columns into relational tables (`owner_module_access`, `audit_log_changes`) via Flyway `V5` and removed dev dummy tenant seed (`ADR-027`) | Superseded |
| `0.6.5` | 2026-12-13 | Added **Villages** Master Data (`master_villages` via Flyway `V6`) synced to Customer `Village` field, and password show/hide toggle button on `/login` (`ADR-028`) | Superseded |
| `0.6.6` | 2026-12-13 | Removed pre-seeded **Standard Default Load Types** & **Expense Categories** (`V7__remove_default_master_data.sql`, `ADR-029`) so owners add all Master Data manually | Superseded |
| `0.6.7` | 2026-12-13 | Included **Customer Name**, **Phone Number**, and **Amount Paid** (`Rs.`) alongside Transaction ID & Verify URL inside receipt QR codes (`ADR-030`) | Current |
| `1.0.0` | Planned | Java 25 + Spring Boot 4.1.x + PostgreSQL 17 backend + live frontend integration | Planned |
