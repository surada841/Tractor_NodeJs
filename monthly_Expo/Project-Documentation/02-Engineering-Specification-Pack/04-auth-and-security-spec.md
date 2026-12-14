# 04 — Authentication and Security Specification

Full security architecture lives in [`06-Security-Documentation/`](../06-Security-Documentation/Authentication-Documentation.md). This spec freezes the core contract:

1. **Unified Registered-Email Login + Stateless JWT (ADR-020):** `/login` serves both `BUSINESS_OWNER` and `SUPER_ADMIN` using registered `email` + password (Note: optional mobile-number identifier fallback for `/api/auth/login` is recorded as Open Decision #5). Spring Security issues JWTs containing `sub` (`userId`), `role`, and `businessId`.
2. **Deactivated Login Message & Subscription Expiry Guard:** When `user.status == INACTIVE`, `business.status == INACTIVE`, or the latest subscription is expired (`expires_at < today`, which triggers automatic deactivation), login and authenticated owner requests are rejected (`403`) with exact message **`"User deactivated"`**.
3. **Vaartix Free Plan Email OTP (5,000 emails/mo):**
   - Self-registration (`/api/auth/register` -> `/verify`), **Forgot Password** (`/api/auth/forgot-password` -> `/reset-password` for **both Super Admin and Business Owners**), and Owner **Change Password** (`/api/auth/change-password/otp` + `/change-password`) use Vaartix email OTP (`VAARTIX_API_KEY`).
   - Store only hashed OTP (`otp_hash`), enforce 10-min `expires_at`, and lock at `5` failed attempts.
4. **Super Admin Direct Provisioning & Password Reset:**
   - Super Admin can register a Tractor Owner directly (`email` username + password, `/api/super-admin/users`) **without** email OTP verification, and reset any owner password (`/api/super-admin/users/{id}/reset-password`) **without** old password.
5. **Razorpay Signature Security:** Verify Razorpay `razorpay_signature` (HMAC-SHA256 using `RAZORPAY_KEY_SECRET`) and webhook (`RAZORPAY_WEBHOOK_SECRET`) signatures before activating any `1M`/`3M`/`6M`/`1Y` subscription; payments settle directly to Super Admin's Razorpay merchant account.
6. **Strict Tenant Scoping & Client Interceptor:** Business endpoints scope strictly by JWT `businessId`; `monthly_Expo/src/lib/api/client.ts` attaches `Authorization: Bearer <token>` and `X-Request-Id` when running in API mode.
7. **Secure Receipt Signing & Immutability:** Canonical SHA-256 hashes and PDF digital signatures (`PKCS#7` / detached cryptographic seal using external `RECEIPT_SIGNING_PRIVATE_KEY` outside source code & DB) protect finalized receipts; `/api/public/verify/**` is unauthenticated, rate-limited, returns masked contact info, and never accepts client-modified amounts.
