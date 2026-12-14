# Authentication Documentation

1. **Unified Credential Login (ADR-020):** `/login` authenticates both `BUSINESS_OWNER` and `SUPER_ADMIN` using registered `email` + BCrypt `password_hash` via Spring Security `AuthenticationManager` (Note: optional 10-digit mobile identifier fallback on backend is tracked as Open Decision #5).
2. **Deactivated Login Message & Automatic Subscription Expiry Enforcement:** Any expired subscription (`expires_at < today`) automatically sets `business_subscriptions.status = EXPIRED`, `businesses.status = INACTIVE`, and `users.status = INACTIVE`. If `user.status == INACTIVE` or `business.status == INACTIVE`, login is rejected (`403 Forbidden`) with exact message **`"User deactivated"`**.
3. **Vaartix Free Plan Email OTP Flows:**
   - **Self-Registration:** Sends 6-digit OTP to user's email via Vaartix API (`VAARTIX_API_KEY`, 5,000 free emails/mo). Account & business activate only after OTP verification (gated by `allowSelfRegistration`).
   - **Forgot Password:** Sends 6-digit OTP to registered email (`POST /api/auth/forgot-password` for both `SUPER_ADMIN` and `BUSINESS_OWNER`), then resets password via `POST /api/auth/reset-password` without old password.
   - **Owner Change Password:** Verifies `currentPassword` (old password) **and** email OTP (`POST /api/auth/change-password/otp` + `POST /api/auth/change-password`). *(Open Decision #9 tracks whether Super Admin Change Password should also require Vaartix Email OTP.)*
4. **Super Admin Direct Provisioning & Password Reset:**
   - Super Admin registers a Tractor Owner (`POST /api/super-admin/users`) using registered `email` + `password` **without email OTP verification** (`ACTIVE` immediately, auto-granted 30-day free trial unless overridden).
   - Super Admin resets any Tractor Owner password (`POST /api/super-admin/users/{userId}/reset-password`) **without needing the old password**.
