# Authorization and RBAC

Enabled with `@EnableMethodSecurity` (`@PreAuthorize`) alongside URL matchers in `SecurityFilterChain`. Hiding UI navigation links/buttons is strictly UX; the backend enforces all authority and tenant checks independently.

| Endpoint Scope | Authority | Additional Guard |
| :--- | :--- | :--- |
| `/api/auth/login`, `/api/auth/register`, `/api/auth/verify`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/platform/support` | `permitAll` | Unified login issues role JWT; `allowSelfRegistration` gate checked on `/register` |
| `/api/public/verify/**` | `permitAll` *(IP rate-limited)* | Token-verified read-only lookup; masks sensitive contact digits; rejects/ignores client-supplied amounts |
| `/api/webhooks/razorpay` | `permitAll` *(HMAC verified)* | Strictly validates `X-Razorpay-Signature` via `RAZORPAY_WEBHOOK_SECRET` |
| `/api/auth/change-password`, `/api/auth/change-password/otp` | `isAuthenticated()` | Uses `principal.userId` only |
| `/api/client-logs` | `permitAll` *(rate-limited, max 4KB)* | Strips PII/JWT; binds `traceId` |
| `/api/customers/**`, `/api/bookings/**`, `/api/payments/**`, `/api/receipts/**`, `/api/expenses/**`, `/api/dashboard/**`, `/api/reports/**`, `/api/settings/**`, `/api/audit-logs/**`, `/api/master-data/**`, `/api/subscriptions/**`, `/api/exports/**` | `hasRole('BUSINESS_OWNER')` | `principal.businessId != null`, active user & active business, non-expired subscription, plus module included in `platform_settings.owner_allowed_modules` (`/api/receipts/**` gated via `"bookings"` access) |
| `/api/super-admin/**` | `hasRole('SUPER_ADMIN')` | Consolidated Businesses (`Module Access` role-wide toggle, subscription & password overrides) + Audit Report + Platform Settings |
