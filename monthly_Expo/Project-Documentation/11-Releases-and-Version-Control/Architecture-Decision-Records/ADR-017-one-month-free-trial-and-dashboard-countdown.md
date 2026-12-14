# ADR-017: 1-Month Free Registration Access & Dashboard Subscription Countdown

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Newly registered Tractor Owners automatically receive a **1-month (`30` days) free subscription** (`planCode = "1M"`, `planLabel = "1 Month Free Trial"`, `amountInr = 0`, `startsAt = today`, `expiresAt = today + 30 days`, `status = "ACTIVE"`). This applies to OTP self-registration and serves as the default option (`1 Month Free Trial`) when Super Admin registers an owner directly (while retaining optional paid tier selection).
  2. When the 1-month free period or any paid plan expires (`expiresAt < today`), automatic expiry reconciliation (`reconcileExpiredSubscriptions` / backend `@Scheduled` sweep + login/API guard) transitions `subscription.status -> EXPIRED`, `business.status -> INACTIVE`, and `owner.status -> INACTIVE` (returning `"User deactivated"` on login).
  3. Business Owner `/dashboard` displays a Subscription Plan card showing **days remaining** to use the plan and the **last plan date (`expiresAt`)**, with a quick action to renew/manage on `/subscription` (respecting `ownerAllowedModules`).
  4. Schema constraint adjustment: `business_subscriptions.amount_inr` allows `>= 0` (`CHECK (amount_inr >= 0)`) and leaves `razorpay_payment_id` `NULL` for non-Razorpay free trials so `uq_subscriptions_razorpay_pay` remains collision-free.
