# ADR-010: Super Admin Subscription Tracking, Auto-Expiry Deactivation & Manual Override

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Add a dedicated Super Admin console page (`/super-admin/subscriptions`) listing every tenant's active/expired plan (`1M`, `3M`, `6M`, `1Y`), owner email/mobile, start & expiry dates, Razorpay/Admin references, payment history, and CSV export.
  2. Enforce automatic expiry deactivation (`expires_at < today`): mark `business_subscriptions.status = EXPIRED` and automatically set `businesses.status = INACTIVE` and `users.status = INACTIVE` (checked via backend `@Scheduled` cron + startup + login/request filter, and frontend reactive sync + 60s timer).
  3. Allow Super Admin to manually **Change Plan** or **Extend / Adjust Deactivation Date** (`+days` or explicit `expiresAt`), automatically reactivating both business and owner when `expiresAt >= today` (or expiring & deactivating if `< today`).
  4. Uses existing `business_subscriptions.expires_at`, `business_subscriptions.status`, `businesses.status`, and `users.status` columns—no extra PostgreSQL storage columns added.
