# Password, Token & Cryptographic Secret Policy

## Passwords
- **Hashing:** `BCryptPasswordEncoder` (strength `12` in `prod`, `10` in `dev`).
- **Minimum Complexity:** Production policy requires `>= 8` characters (tracked in Open Decision #3 to upgrade current `minLength={4}` frontend demo forms before launch).
- **Reset Flows:**
  - Owner self-service `/api/auth/change-password` requires valid `currentPassword` **plus** Vaartix Email OTP (`verificationId`, `otp`). *(Open Decision #9 governs Super Admin Change Password OTP symmetry.)*
  - Forgot Password (`/api/auth/forgot-password` -> `/api/auth/reset-password`) uses Vaartix Email OTP for both `BUSINESS_OWNER` and `SUPER_ADMIN`.
  - Admin `/api/super-admin/users/{id}/reset-password` restricted exclusively to `ROLE_SUPER_ADMIN`.

## JWT Access Tokens
- **Algorithm:** HMAC-SHA256 (`HS256`) with `>= 256-bit` secret from KMS / environment variable (or `RS256` asymmetric keys).
- **Claims:** `sub` (user UUID), `role`, `businessId`, `iss`, `iat`, `exp`.
- **Expiration:** `12h` (or shorter TTL with refresh token rotation per Open Decision #8).
- **Revocation / Active Enforcement:** Protected owner requests verify live `user.status`, `business.status`, and active subscription window (via short-TTL cache or DB check) so deactivated/expired accounts are blocked immediately.

## Third-Party Keys & Receipt Signing Secrets
- **Environment-Only Injection:** Never commit `JWT_SECRET`, `VAARTIX_API_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, or `RECEIPT_SIGNING_PRIVATE_KEY` (ECDSA/RSA private key for PKCS#7 receipt PDF signing) into git or database tables.
- **Rotation & Separation:** Rotate signing & API keys independently per environment (`dev`, `test`, `preprod`, `prod`); retain public verification certificates for historical PDF signature validation during key rollover.
