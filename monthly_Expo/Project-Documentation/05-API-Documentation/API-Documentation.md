# API Documentation — Tractor Expo REST API

- **Base URL:** `/api` (configured via `VITE_API_BASE_URL` in `monthly_Expo/src/lib/api/client.ts`)
- **Format:** `application/json` (UTF-8), ISO-8601 dates (`YYYY-MM-DD`), decimal numbers for INR.
- **Interactive Spec:** [OpenAPI-Specification.yaml](./OpenAPI-Specification.yaml) (served at `/swagger-ui.html` in `dev`/`test`).

---

## 1. Endpoints by Module

### Authentication (`/api/auth`)
- `POST /api/auth/login` — Unified Login for both Business Owners and Super Admins (`{ identifier, password }` accepting registered email -> `{ accessToken, user }`; routes by `user.role`)
- `POST /api/auth/register` — Initiate owner signup + Vaartix email OTP (`{ fullName, businessName?, mobile, email, password }` -> `{ verificationId }`)
- `POST /api/auth/verify` — Complete email OTP signup (`{ verificationId, otp }` -> `{ accessToken, user }`, automatically activating a 1-month / 30-day free subscription with `amountInr: 0`)
- `POST /api/auth/forgot-password` — Send Vaartix email OTP for password recovery for both Super Admin and Business Owner (`{ email }` -> `{ verificationId }`)
- `POST /api/auth/reset-password` — Reset forgotten password with email OTP (`{ verificationId, otp, newPassword }`)
- `POST /api/auth/change-password/otp` — Send Vaartix email OTP to verify owner change-password request
- `POST /api/auth/change-password` — Change authenticated user's password (`{ currentPassword, newPassword, verificationId?, otp? }`)

### Master Data, Subscriptions & Full Export (`ROLE_BUSINESS_OWNER`)
- `GET|POST /api/master-data/load-types`, `PUT|DELETE /api/master-data/load-types/{id}` — List active default + owner load types, manage custom tenant load types
- `GET|POST /api/master-data/expense-categories`, `PUT|DELETE /api/master-data/expense-categories/{id}` — List active default + owner expense categories, manage custom tenant expense categories
- `GET|POST /api/master-data/villages`, `PUT|DELETE /api/master-data/villages/{id}` — List, create, toggle active status, and delete tenant-scoped Villages (`master_villages`) reflected in the Customer module `Village` field
- `GET /api/subscriptions/plans` — List `1M`, `3M`, `6M`, `1Y` plans
- `GET /api/subscriptions/current` — Get active/expired business subscription & payment history
- `POST /api/subscriptions/checkout` — Create Razorpay order settling to Super Admin's Razorpay account
- `POST /api/subscriptions/verify` — Verify Razorpay payment signature & activate subscription immediately from subscribed date (`startsAt = today`, carrying over remaining active days if renewed before expiry)
- `GET /api/exports/all` — Download full-tenant CSV export bundle (`tractor-all-data-{YYYY-MM-DD}.csv`)

### Public Endpoints (`permitAll`)
- `GET /api/platform/support` — Public / authenticated support contact (`{ platformName, supportEmail, supportPhone, allowSelfRegistration }`) displayed to Tractor Owners on `/login`, `/subscription`, and `/settings`

### Business Owner Endpoints (`ROLE_BUSINESS_OWNER`, scoped by JWT `businessId`)
- `GET /api/dashboard` — KPIs, 6-month income/expense series, expense breakdown, and active subscription countdown (`planCode`, `planLabel`, `startsAt`, `expiresAt`, `daysRemaining`, `status`)
- `GET|POST /api/customers`, `GET|PUT|DELETE /api/customers/{id}` — Customer CRUD (`DELETE` returns `409` if bookings exist)
- `GET|POST /api/bookings`, `GET|PUT|DELETE /api/bookings/{id}` — Load bookings CRUD (`POST` accepts optional `initialPayment`)
- `POST /api/bookings/{id}/complete` — Mark delivery `COMPLETED`
- `GET /api/bookings/{bookingId}/payments` — List payment history for a booking
- `POST /api/payments` — Record single booking payment (`0 < amount <= remaining`)
- `GET|POST /api/payments/bulk` — List or record bulk customer payment with deterministic allocation
- `GET|POST /api/expenses`, `PUT|DELETE /api/expenses/{id}` — Vehicle expenses CRUD
- `GET /api/reports/monthly?month=YYYY-MM` — Monthly cash-date/booking-date report
- `GET|PUT /api/settings` — Read `BusinessSettings`; `PUT` updates **Business Mobile** (`mobile`) only (registered `businessName`, `ownerName`, `email`, and `address` are immutable per `ADR-016`)
- `GET /api/audit-logs` — Tenant-scoped immutable activity & field-diff audit log (`?action=&entityType=&search=&from=&to=`); includes `ipAddress`, `errorCode`, descriptive `summary` (from `audit_log_changes.detail` when recorded), and `changes[]` (`fieldName`, `oldValue`, `newValue`)

### Secure Transaction Receipts & Public Verification
- `GET /api/receipts` (`ROLE_BUSINESS_OWNER`, scoped by JWT `businessId`) — Server-filtered, sorted, paginated owner receipt query API supporting existing Booking/Customer/Dashboard modals (`?search=&from=&to=&loadNumber=&paymentStatus=&sort=newest|oldest&page=1&size=10`; no standalone `/receipts` UI page per `ADR-024`) returning summary KPIs + rows
- `POST /api/receipts/booking/{bookingId}` (`ROLE_BUSINESS_OWNER`) — Issue or retrieve the authoritative immutable `TransactionReceipt` for a booking (`[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]`)
- `GET /api/receipts/{transactionId}` (`ROLE_BUSINESS_OWNER`) — Fetch receipt details & amendments
- `GET /api/receipts/{transactionId}/pdf` (`ROLE_BUSINESS_OWNER`) — Stream signed PDF receipt with embedded vector QR code & security statement (`application/pdf`)
- `GET /api/receipts/{transactionId}/qr` (`ROLE_BUSINESS_OWNER`) — Retrieve unique PNG QR image encoding Transaction ID, Customer Name, Phone Number, Amount Paid (`Rs.`), and Verification URL (`ADR-030`)
- `GET /api/receipts/{transactionId}/whatsapp` (`ROLE_BUSINESS_OWNER`) — Prepare formatted WhatsApp share payload (`WhatsAppShareDto` with Customer Name, Transaction ID, Amount Paid, Payment Status, Verification URL, and `wa.me` link)
- `POST /api/receipts/{transactionId}/verify-pdf` (`ROLE_BUSINESS_OWNER`) — Verify uploaded PDF (`multipart/form-data`) digital signature / integrity seal against server record
- `POST /api/receipts/{transactionId}/amendments` (`ROLE_BUSINESS_OWNER`) — Append correction/amendment note without mutating original receipt amounts or hash
- `POST /api/receipts/{transactionId}/cancel` (`ROLE_BUSINESS_OWNER`) — Mark receipt `CANCELLED` (sequence permanently retired)
- `GET /api/public/verify/{transactionId}?token=...` (`permitAll`, rate-limited) — Public QR verification endpoint returning `VERIFIED` / `MISMATCH DETECTED` / `CANCELLED` / `NOT FOUND`, authoritative server amounts, privacy-masked contacts, and `paymentConfirmed` distinction
- `POST /api/public/verify/{transactionId}/pdf` (`permitAll`, rate-limited) — Public uploaded PDF digital signature & integrity verification

### Webhooks & Client Telemetry
- `POST /api/webhooks/razorpay` (HMAC-SHA256 `X-Razorpay-Signature` verified) — Idempotent fallback subscription activation on Razorpay `payment.captured` / `order.paid`
- `POST /api/client-logs` — Ingest sanitized frontend runtime/API crash logs with `X-Request-Id` / `traceId`

### Super Admin Endpoints (`ROLE_SUPER_ADMIN`)
- `GET /api/super-admin/dashboard` — Platform KPIs, growth & revenue series
- `GET /api/super-admin/businesses`, `GET /api/super-admin/businesses/{businessId}` — Tenant directory (with plan & expiry state) & drilldown
- `POST /api/super-admin/businesses/{businessId}/activate|deactivate` — Toggle business status
- `PUT /api/super-admin/owner-modules` — Configure role-wide Tractor Owner module visibility (`ownerAllowedModules`: `[]` hides all across `BUSINESS_OWNER` role, subset shows only granted modules)
- `POST /api/super-admin/users` — **Directly register a Tractor Owner** (email + password, no email OTP required; triggered from Businesses module)
- `POST /api/super-admin/users/{userId}/reset-password` — Admin password reset without old password (triggered from Businesses Actions menu)
- `POST /api/super-admin/subscriptions/{businessId}/change-plan` — Manually switch plan (`1M`/`3M`/`6M`/`1Y`) & auto-activate business/owner (from Businesses Actions menu)
- `POST /api/super-admin/subscriptions/{businessId}/extend` — Extend or set custom expiry/deactivation date (`+addDays` or explicit `expiresAt`, auto-activating or auto-deactivating)
- `POST /api/super-admin/subscriptions/run-expiry-sweep` — Run immediate expiry check & deactivate expired accounts (`INACTIVE`)
- `GET /api/super-admin/audit-logs` — Cross-tenant audit log (`?businessId=&actorUserId=&action=&entityType=&search=&traceId=&from=&to=`); includes `ipAddress`, `errorCode`, descriptive `summary`, and `changes[]` (`fieldName`, `oldValue`, `newValue`)
- `GET|PUT /api/super-admin/settings` — Platform settings (`allowSelfRegistration`, Razorpay Key ID / merchant name, subscription plan pricing, Vaartix sender)
