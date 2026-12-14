# Super Admin Manual

## 1. Signing In & Forgot Password
1. Open `/login` (the unified **Login** tab serves both Business Owners and Super Admins).
2. Enter Super Admin **Surada Ganesh**'s email (`suradaganesh841@gmail.com`) and password; you are automatically routed to `/super-admin/dashboard`.
3. If you forget your Super Admin password, click **Forgot Password?**, enter `suradaganesh841@gmail.com`, and verify the **Vaartix Email OTP** sent to that account to set a new password.

## 2. Platform Dashboard (`/super-admin/dashboard`)
- Review total businesses (Active/Inactive), total users, total customers, total bookings, collected income, expenses, and receivables across all tenants.

## 3. Managing Businesses, Owners, Subscriptions & Role Module Access (`/super-admin/businesses`)
- Search by business name or owner name, filter by registration month or status (`ACTIVE` / `INACTIVE`), click **Register Tractor Owner** to provision an owner (Email + Password, without email OTP, defaulting to **1 Month Free Trial** or an assigned plan), **Module Access** (beside Register Tractor Owner) to toggle or hide modules globally across the **Tractor Owner role**, or **Run Expiry Check** to sweep overdue plans.
- Open any row's **Actions** dropdown to:
  - **View Business / Overview / Tabs** (`/super-admin/businesses/$businessId`) in read-only mode.
  - **Manage Subscription**: track current plan (`1M`/`3M`/`6M`/`1Y`), expiry countdown & history, **Change Plan**, or **Extend / Adjust Deactivation Date** (automatically activating or deactivating the owner & business).
  - **Reset Password**: set a new password for the business's Tractor Owner without needing their old password.
  - **Activate / Deactivate Business**: toggle workspace access (`"User deactivated"` shown on login when `INACTIVE` or expired).

## 4. Audit Report & Settings
- `/super-admin/audit-logs`: Track **who logged in, at what exact time, and every CRUD operation** across all Tractor Owners and Super Admin actions, with **Tractor Owner / Business dropdown filter**, search bar, action & entity filters, field-level change summaries, and CSV export.
- `/super-admin/businesses` and `/super-admin/businesses/$businessId`: Export filtered businesses (ID, business/owner details, plan, expiry, status, registration date) and per-tenant drilldown records to CSV; inspect detailed customer, booking, income, and expense totals inside **View Business** (`/super-admin/businesses/$businessId`).
- `/super-admin/settings`: Configure and save **Platform & Support Details** (`Platform Name`, `Support Email`, `Support Mobile`, and **Self-Registration** toggle — visible to Tractor Owners across `/login`, `/subscription`, and `/settings` for help or manual subscriptions) separately from **Super Admin Razorpay Merchant & Vaartix Email OTP** (`Razorpay Key ID / Account Name`, `Vaartix` sender email, `1M`/`3M`/`6M`/`1Y` plan prices), plus Super Admin password change.
