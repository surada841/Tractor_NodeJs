# ADR-021: Subscription Start Date & Remaining-Days Carryover

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. **Immediate Activation Date (`startsAt = today`):**
     - New Tractor Owner free plans (`1 Month Free Trial`, `30` days) start on the exact completion/registration date (`startsAt = today`, `expiresAt = today + 30 days`).
     - Paid plans (`1M` / `3M` / `6M` / `1Y`) purchased via Razorpay or switched manually by Super Admin always set `startsAt = today` (the subscribed/activation date).
  2. **Pre-Expiry Carryover (`newPlanDays + remainingDays`):**
     - When an owner with an active, non-expired plan (`subscription.status == ACTIVE` and `expiresAt >= today`) subscribes to a new plan before expiry, `remainingDays = expiresAt - today` is added to `newPlan.durationDays`, setting `startsAt = today` and `expiresAt = today + (newPlan.durationDays + remainingDays)`.
     - When renewing after expiry (`expiresAt < today` or `status == EXPIRED`), `remainingDays = 0` and `expiresAt = today + newPlan.durationDays`.
