# ADR-013: Super Admin Forgot Password Email OTP & User Management Cleanup

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Support **Vaartix Email OTP Forgot Password** recovery (`requestForgotPasswordOtp` / `POST /api/auth/forgot-password` -> `/reset-password`) for both `SUPER_ADMIN` and `BUSINESS_OWNER` accounts on `/login` using the email registered to that account.
  2. Remove the `Owner Status` column/badge, status filter, `Activate`/`Deactivate` action buttons, and `"Protected"` label from `/super-admin/users` (`users.tsx`), keeping user directory listing, **Register Tractor Owner**, and owner **Reset Password** (while business activation/deactivation and expiry-based auto-deactivation remain in `/super-admin/businesses` and `/super-admin/subscriptions`).
