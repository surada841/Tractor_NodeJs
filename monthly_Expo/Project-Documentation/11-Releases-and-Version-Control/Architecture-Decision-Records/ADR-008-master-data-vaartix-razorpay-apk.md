# ADR-008: Dynamic Master Data, Vaartix Email OTP, Direct Owner Provisioning, Razorpay Subscriptions & Android APK

- **Status:** Approved & Implemented in Frontend (2026-12-12)
- **Decision:**
  1. Replace hardcoded `MaterialType` dropdown constraints with dynamic `master_load_types` (Super Admin global defaults + Business Owner custom entries).
  2. Standardize deactivated owner/business login failure message to **`"User deactivated"`**.
  3. Support Email-or-Mobile login; use **Vaartix Free Plan** (5,000 emails/mo) email OTP for owner self-registration, Forgot Password, and owner Change Password (with old password + email OTP); allow Super Admin to directly register Tractor Owners (email + password without email verification) and reset owner passwords without old password.
  4. Add SaaS subscription plans (`1M`, `3M`, `6M`, `1Y`) integrated with **Razorpay** settling directly to Super Admin's Razorpay merchant account.
  5. Add one-click full-tenant CSV export (`tractor-all-data-{YYYY-MM-DD}.csv`) via `csv.ts`.
  6. Add Capacitor (`capacitor.config.ts`) Android APK packaging target and build guide (`Android-APK-Build-Guide.md`).
