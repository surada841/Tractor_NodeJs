# 05 — API Contract Summary

Full endpoint documentation and OpenAPI 3.1 YAML live in [`05-API-Documentation/`](../05-API-Documentation/API-Documentation.md) and [`OpenAPI-Specification.yaml`](../05-API-Documentation/OpenAPI-Specification.yaml).

---

## 1. Endpoint Groups (`/api`)

- **Auth (`/api/auth/**`):** `POST /login` (unified login for `BUSINESS_OWNER` & `SUPER_ADMIN`), `POST /register`, `POST /verify`, `POST /forgot-password`, `POST /reset-password`, `POST /change-password/otp`, `POST /change-password`
- **Master Data (`/api/master-data/**`):** `GET|POST /load-types`, `PUT|DELETE /load-types/{id}`, `GET|POST /expense-categories`, `PUT|DELETE /expense-categories/{id}`
- **Subscriptions & Razorpay (`/api/subscriptions/**`, `/api/webhooks/razorpay`):** `GET /plans`, `GET /current`, `POST /checkout`, `POST /verify`, `POST /api/webhooks/razorpay`
- **Full Data Export:** `GET /api/exports/all` (UTF-8 BOM CSV bundle across tenant entities)
- **Customers (`/api/customers/**`):** `GET`, `GET /{id}`, `POST`, `PUT /{id}`, `DELETE /{id}`
- **Bookings (`/api/bookings/**`):** `GET`, `GET /{id}`, `POST`, `PUT /{id}`, `POST /{id}/complete`, `DELETE /{id}`, `GET /{id}/payments`
- **Payments (`/api/payments/**`):** `POST`, `GET /bulk`, `POST /bulk`
- **Secure Transaction Receipts (`/api/receipts/**`):** `GET`, `POST /booking/{bookingId}`, `GET /{transactionId}`, `GET /{transactionId}/pdf`, `GET /{transactionId}/qr`, `GET /{transactionId}/whatsapp`, `POST /{transactionId}/verify-pdf`, `POST /{transactionId}/amendments`, `POST /{transactionId}/cancel`
- **Public Verification (`permitAll`):** `GET /api/public/verify/{transactionId}`, `POST /api/public/verify/{transactionId}/pdf`, `GET /api/platform/support`
- **Expenses (`/api/expenses/**`):** `GET`, `POST`, `PUT /{id}`, `DELETE /{id}`
- **Dashboard, Reports & Business Settings:** `GET /api/dashboard`, `GET /api/reports/monthly?month=YYYY-MM`, `GET /api/settings`, `PUT /api/settings`
- **Audit Logs & Client Telemetry:** `GET /api/audit-logs`, `GET /api/super-admin/audit-logs`, `POST /api/client-logs`
- **Super Admin (`/api/super-admin/**`):** `GET /dashboard`, `GET /businesses`, `GET /businesses/{id}`, `POST /businesses/{id}/activate|deactivate`, `PUT /owner-modules` (`ownerAllowedModules` for `BUSINESS_OWNER` role), `POST /users` (direct owner registration without OTP), `POST /users/{id}/reset-password`, `POST /subscriptions/{businessId}/change-plan`, `POST /subscriptions/{businessId}/extend`, `POST /subscriptions/run-expiry-sweep`, `GET|PUT /settings`

---

## 2. Verified Frontend API Stub Status (`monthly_Expo/src/lib/api/`)

All frontend pages currently execute locally against `demo-store.tsx` (`localStorage`); the typed service modules under `src/lib/api/` define target HTTP contracts and must maintain 1:1 parity before Phase 4 API wiring:
1. **`client.ts`:** Attach `Authorization: Bearer <token>`, `X-Request-Id` UUID header, and `401` session eviction handler (`apiClient` interceptor).
2. **`paymentService.ts`:** Include `GET /api/payments/bulk` so `/customers/$customerId` can fetch bulk allocation history from the backend.
3. **`dashboardService.ts`:** Expand `DashboardSummary` beyond 4 fields to include `totalBilled`, `totalCollected`, `totalExpenses`, `totalReceivables`, `totalLoads`, `pendingDeliveries`, `monthlySeries`, `expenseBreakdown`, and `subscription` countdown fields.
4. **`settingsService.ts`:** Dedicated API stub for `GET /api/settings`, `PUT /api/settings`, and `GET /api/exports/all`.
5. **`auditService.ts`:** Forward `search`, `from`, `to`, and `traceId` query params cleanly alongside `businessId`, `actorUserId`, `action`, `entityType`.
6. **`receiptService.ts`:** Respect configured `apiClient.defaults.baseURL` for QR image URLs (`/receipts/{transactionId}/qr`).
