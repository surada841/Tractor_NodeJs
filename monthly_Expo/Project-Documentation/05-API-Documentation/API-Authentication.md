# API Authentication

1. **Bearer JWT Header:** All protected endpoints require `Authorization: Bearer <accessToken>`.
2. **Axios Request Interceptor (`monthly_Expo/src/lib/api/client.ts`):** Must read the active token from session state, attach `Authorization: Bearer <accessToken>`, and set a unique `X-Request-Id` UUID header per request.
3. **Token Expiry, `401` & `403` Handling:** On `401 Unauthorized`, the frontend clears local session state and navigates to `/login`. On `403` `"User deactivated"`, active sessions are evicted immediately.
4. **Public (`permitAll`) Endpoints:** Only `/api/auth/login`, `/api/auth/register`, `/api/auth/verify`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/platform/support`, `/api/public/verify/**` (rate-limited), `/api/client-logs` (rate-limited), `/actuator/health`, and `/swagger-ui/**` (non-prod) allow unauthenticated requests.
5. **Webhook Verification:** `POST /api/webhooks/razorpay` is unauthenticated by JWT, but strictly requires valid HMAC-SHA256 `X-Razorpay-Signature` verified using `RAZORPAY_WEBHOOK_SECRET`.
