# 02 — Business Rules and State Machines

All rules are extracted from `monthly_Expo/src/lib/tractor/finance.ts`, `demo-store.tsx`, `booking-modals.tsx`, and route pages. The Java/Spring Boot backend **must enforce these rules authoritatively**.

---

## 1. Frozen Domain Enums

- **Roles:** `SUPER_ADMIN`, `BUSINESS_OWNER`
- **Status (`BusinessStatus` / `AccountStatus`):** `ACTIVE`, `INACTIVE`
- **Materials / Load Types (Dynamic Master Data):** System-seeded baseline defaults (`MATTI`, `KANKAR`, `SAND`, `NAGAVALLI SAND`, `ROCKS`, `20 MM`, `40 MM`, `GK BRICKS`, `RK BRICKS`, `BRICKS`, `OTHER` in `master_load_types` with `business_id = NULL`) plus tenant-custom load types managed directly by each Business Owner in `/master-data` (`SUPER_ADMIN` does not manage master data). Active custom load types immediately populate the **New Load Booking** `Material` selector and bookings filter; historical bookings retain their `material` string even if a load type is later deactivated.
- **Subscription Durations (`SubscriptionPlanCode`):** `1M` (1 Month), `3M` (3 Months), `6M` (6 Months), `1Y` (1 Year) settled via Razorpay into the Super Admin's Razorpay merchant account.
- **Delivery Status:** `PENDING`, `COMPLETED`
- **Payment Status (Derived):** `PAID`, `PARTIAL`, `UNPAID`
- **Payment Mode:** `CASH`, `UPI`, `BANK`
- **Payment Source:** `booking`, `bulk`
- **Expense Types / Categories (Dynamic Master Data):** System-seeded defaults (`DIESEL`, `REPAIR`, `DRIVER_SALARY`, `MAINTENANCE`, `SPARE_PARTS`, `OTHER` in `master_expense_categories` with `business_id = NULL`) plus tenant-custom expense categories managed directly by each Business Owner in `/master-data`. Active custom categories immediately populate the **Add Expense** `Category` selector and `/expenses` category filter; historical expenses retain their `type` string even if a custom category is later deactivated.
- **Currency:** `INR` (`NUMERIC(12,2)` / `BigDecimal`)

---

## 2. Financial Calculations (`finance.ts`)

1. **Booking Paid / Remaining / Status:**
   - `paidAmount = sum(booking.payments.amount)`
   - `remainingAmount = max(0, totalAmount - paidAmount)`
   - `paymentStatus`: `PAID` if `remainingAmount == 0`; `PARTIAL` if `paidAmount > 0 && remainingAmount > 0`; else `UNPAID`.
2. **Booking Pricing Input (`booking-modals.tsx`):**
   - UI defaults `totalAmount = Math.round(loads * pricePerLoad)` unless user enables `manualTotal` override.
   - Server validates `loads > 0`, `pricePerLoad > 0`, `totalAmount > 0`. *(See Open Decision #2 in `07-changelog-and-decisions.md` on negotiated total overrides.)*
3. **Initial Advance on Create:**
   - Optional `initialPayment` (`0 <= amount <= totalAmount`) creates a `Payment` row in the same transaction with `date = bookingDate`, `source = 'booking'`, and default notes `"Advance payment"`.
4. **Single Booking Payment:**
   - Reject if `amount <= 0` or `amount > remainingAmount`. Default notes: `"Load payment"`.
5. **Bulk Payment Allocation (`calculateBulkAllocation`):**
   - Reject if `amount <= 0` or `amount > totalCustomerOutstanding`.
   - **Customer Context Isolation:** Row-level **Bulk Pay** actions in `/customers` and `/customers/$customerId` pass a locked `defaultCustomerId` and render only that customer's name and balance (never displaying other customers in a dropdown). Global **Bulk Pay** in `/dashboard` and `/bookings` lists only customers with `remaining > 0`.
   - Sort open bookings (`remaining > 0`) strictly by:
     1. `UNPAID` before `PARTIAL`
     2. `bookingDate` ascending (oldest first)
     3. `id` ascending (tie-breaker)
   - Allocate `min(unallocated, remaining)` per booking inside `@Transactional` using PostgreSQL `SELECT ... FOR UPDATE` row locks (`ORDER BY id ASC`).
   - Persist `bulk_payments` row + individual `payments` rows (`bulk_payment_id` linked, `date = bulkPayment.date`). `BulkPayment.allocations` and `Payment.source` (`"bulk"` vs `"booking"`) are projected directly from `payments` without a duplicate join table.
6. **Monthly Report (`getMonthlyReport` for `YYYY-MM`):**
   - `deliveredLoads`: sum of `loads` where `bookingDate` in `YYYY-MM` AND `deliveryStatus == COMPLETED`.
   - `billed`: sum of `totalAmount` where `bookingDate` in `YYYY-MM`.
   - `outstanding`: sum of `remainingAmount` where `bookingDate` in `YYYY-MM`.
   - `collected` (**cash-date basis**): sum of `payments.amount` where **`payment.date`** in `YYYY-MM`.
   - `expenses`: sum of `vehicle_expenses.amount` where `expense.date` in `YYYY-MM`.
   - `netProfit = collected - expenses`.

---

## 3. State Machines & Integrity Guards

- **Delivery State:** `PENDING -> COMPLETED` via `completeDelivery` (idempotent). Edit modal can also toggle `deliveryStatus`.
- **Booking Edit Guard:** On `PUT /api/bookings/{id}`, if `newTotalAmount < existingPaidAmount`, reject with `422 Unprocessable Entity` (`"Total amount cannot be less than already-paid amount."`) so `paidAmount` never exceeds `totalAmount`.
- **Customer Delete Guard:** Block `DELETE /api/customers/{id}` with `409 Conflict` if `bookings` exist for that customer.
- **Account & Business Active Guard:** `BUSINESS_OWNER` login succeeds only when `user.status == ACTIVE` **and** `business.status == ACTIVE`. If either is `INACTIVE`, login fails with `403` and exact message **`"User deactivated"`**.
- **Super Admin Direct Owner Registration:** Super Admin can register a Tractor Owner directly (`email` as username + `password`) without Vaartix email verification; the account and workspace activate immediately.
- **Vaartix Email OTP Rules (Free Plan — 5,000 emails/mo):**
  - Owner self-registration requires email OTP verification (`VAARTIX_API_KEY`).
  - Both **Business Owners and Super Admins** can use **Forgot Password** (`/login`), receiving a Vaartix Email OTP at their registered account email to set a new password without the old password.
  - Owner **Change Password** requires `currentPassword` (old password) **plus** Vaartix email OTP verification to registered email.
  - Super Admin **Reset Password** updates any `BUSINESS_OWNER` password directly without old password or email OTP.
- **Subscription Enforcement & Automatic Expiry Deactivation:**
  - **1-Month Free Registration Access:** Every newly registered Tractor Owner automatically receives a **1-month (`30` days) free subscription** (`planCode = "1M"`, `planLabel = "1 Month Free Trial"`, `amountInr = 0`, `startsAt = today`, `expiresAt = today + 30 days`, `status = ACTIVE`) starting immediately at registration completion. Self-registered owners receive it automatically upon OTP verification; Super Admin direct owner registration (`Register Tractor Owner`) defaults to the same 1-month free access starting on creation date (with optional override to assign `1M`/`3M`/`6M`/`1Y` directly).
  - **Subscription Activation Date & Remaining-Days Carryover:** Every newly subscribed plan activates immediately from the **subscribed date** (`startsAt = today`). If an owner subscribes to a new plan **before** their current active plan expires (`current.status == ACTIVE` and `current.expiresAt >= today`), the new plan's duration includes both the new plan's days **plus** the remaining days of the current plan (`expiresAt = today + newPlan.durationDays + remainingDays`, where `remainingDays = current.expiresAt - today`). If expired (`current.expiresAt < today`), `expiresAt = today + newPlan.durationDays`.
  - **Dashboard Plan Countdown & Last Date (`/dashboard`):** The Business Owner Dashboard computes inclusive/calendar days remaining (`expiresAt - today`) and displays **how many days are left** to use the workspace along with the exact **last date of the plan (`expiresAt`)** (plus quick access to `/subscription` when enabled in `ownerAllowedModules`).
  - Business Owners subscribe to `1M`, `3M`, `6M`, or `1Y` plans via Razorpay (credited to Super Admin's Razorpay merchant account).
  - **Automatic Expiry -> Direct Deactivation:** When `subscription.expiresAt < today`, the system automatically transitions `subscription.status -> EXPIRED`, `business.status -> INACTIVE`, and the owning `BUSINESS_OWNER` `user.status -> INACTIVE` (executed continuously on boot/periodic scheduler and checked before login/API requests; active sessions are invalidated and subsequent logins receive `"User deactivated"`).
  - **Manual Super Admin Plan Change & Time Extension (`/super-admin/businesses` -> Actions -> Manage Subscription):** Super Admin can manually switch any business's plan (`1M`/`3M`/`6M`/`1Y`) or extend/set its expiry (`expiresAt`) by days or an explicit date directly from the Businesses Actions menu. Setting `expiresAt >= today` automatically sets `subscription.status = ACTIVE`, `business.status = ACTIVE`, and `owner.status = ACTIVE`; setting `expiresAt < today` immediately expires and deactivates (`INACTIVE`) both business and owner.
  - **Role-Wide Tractor Owner Module Visibility (`/super-admin/businesses` -> Module Access beside Register Tractor Owner):** `platform_settings.owner_allowed_modules` controls visibility across **all** `BUSINESS_OWNER` accounts globally (not individual businesses). It defaults to all 9 owner modules (`dashboard`, `bookings`, `customers`, `expenses`, `reports`, `master-data`, `subscription`, `audit-logs`, `settings`). Super Admin can click **Hide All Modules** (`[]`) or toggle modules; only enabled modules are visible in Tractor Owner navigation (`AppShell`) and accessible via routes.
  - **Immutable Registration Details (`BusinessSettings`):** Once a Tractor Owner registers, `businessName`, `ownerName`, and `email` (and non-mobile registration fields) remain locked/read-only in Business Settings (`/settings`); only **Business Mobile** (`mobile`) is editable by the owner. Demo switcher and reset cards are omitted from owner `/settings`.
  - **Fixed Super Admin Account:** The seeded `SUPER_ADMIN` identity is `Surada Ganesh` (`suradaganesh841@gmail.com`).
  - **Owner Renewal:** Completing Razorpay payment on `/subscription` automatically reactivates `subscription`, `business`, and `owner` if deactivated due to expiry.
- **Self-Registration Gate:** `POST /api/auth/register` fails with `403` when `platform_settings.allow_self_registration == false`.
- **Mobile Normalization:** Strip non-digits, take last 10 digits, require `^\d{10}$`.

---

## 4. CSV Export Specification (All Operational & Admin Screens)

All CSV downloads in `monthly_Expo` must share a single utility (`src/lib/tractor/csv.ts`) enforcing:
1. **UTF-8 BOM (`\uFEFF`)** prepended so Microsoft Excel opens INR (`₹`) and regional names cleanly.
2. **RFC-4180 Quoting** for commas, quotes, and newlines.
3. **Formula-Injection Guard:** Any string cell starting with `=`, `+`, `-`, `@`, `\t`, or `\r` is prefixed with `'` before quoting.
4. **Filter-Respecting Export:** Table exports download the currently filtered/visible dataset so exported totals match the UI.

| Screen | Status in Current FE | Target Filename & Columns |
| :--- | :--- | :--- |
| `/reports` (`reports.tsx`) | Implemented (`csv.ts` BOM + guard) | `tractor-report-{YYYY-MM}.csv` — Summary + `BOOKINGS` + `EXPENSES` |
| `/super-admin/businesses/$businessId` | Implemented on Reports tab | `{businessId}-{YYYY-MM}.csv` — Business Summary + `BOOKINGS` + `EXPENSES` *(per-tab exports optional for v2)* |
| `/bookings` (`bookings.tsx`) | Implemented (`csv.ts`) | `bookings-{YYYY-MM-DD}.csv` — `Booking ID,Date,Customer,Mobile,Village,Material,Loads,Price/Load,Total,Paid,Remaining,Delivery Status,Payment Status,Remarks` |
| `/customers` (`customers/index.tsx`) | Implemented (`csv.ts`) | `customers-{YYYY-MM-DD}.csv` — `Customer ID,Name,Mobile,Village,Bookings Count,Total Billed,Paid,Remaining,Created At` |
| `/customers/$customerId` | Implemented (`csv.ts`) | `customer-ledger-{id}.csv` — Summary + `BOOKINGS` + `BULK SETTLEMENTS` |
| `/expenses` (`expenses.tsx`) | Implemented (`csv.ts`) | `expenses-{YYYY-MM-DD}.csv` — `Expense ID,Date,Category,Description,Amount` |
| `/super-admin/businesses` | Implemented (`csv.ts`) | `businesses-{YYYY-MM-DD}.csv` — `Business ID,Business Name,Owner,Mobile,Email,Status,Subscription Plan,Subscription Expires,Registered At` |
| `/audit-logs` & `/super-admin/audit-logs` | Implemented (`csv.ts`) | `audit-logs-{YYYY-MM-DD}.csv` — `Timestamp,Trace ID,Actor Name,Role,Business,Action,Entity Type,Entity ID,Summary,Changes (Old -> New),Outcome` |
| `/settings` & `/dashboard` (**One-Click All Data**) | Implemented (`csv.ts`) | `tractor-all-data-{YYYY-MM-DD}.csv` — Single-click full tenant export (`BUSINESS_SETTINGS`, `MASTER_LOAD_TYPES`, `MASTER_EXPENSE_CATEGORIES`, `CUSTOMERS`, `BOOKINGS`, `PAYMENTS`, `BULK_PAYMENTS`, `TRANSACTION_RECEIPTS`, `VEHICLE_EXPENSES`) |

---

## 5. User Activity Auditing & Logging Rules

1. **Immutable Append-Only Audit Trail (`audit_logs`):**
   - Every authentication event (`LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGIN_BLOCKED_INACTIVE`, `LOGOUT`, `REGISTER_OTP_SENT`, `REGISTER_VERIFIED`, `PASSWORD_CHANGED`, `PASSWORD_RESET`), every state-changing operation (`CREATE`, `UPDATE`, `COMPLETE_DELIVERY`, `DELETE`, `ACTIVATE`, `DEACTIVATE`), read-only Super Admin drilldowns (`SUPER_ADMIN_BUSINESS_VIEW`), receipt amendments/cancellations, and `CSV_EXPORT` writes an immutable `audit_logs` record.
2. **Actor & Target Business Tracking ("Who logged into which owner"):**
   - Stores `actor_user_id`, `actor_role`, `target_business_id`, `ip_address` (`INET`), and `trace_id` (`UUID`); actor/business display names are joined on read (`users` / `business_settings`) to avoid duplicating strings on every audit row.
   - Cross-owner **Switch Business Workspace** is disabled in `app-shell.tsx` (Business Owners sign out and authenticate via `/login`).
3. **Compact Field-Level Diff Tracking ("Who edited what to what"):**
   - `UPDATE`, `ACTIVATE`/`DEACTIVATE`, `COMPLETE_DELIVERY`, and settings changes store **only modified fields** inside a single `changes JSONB` column (`{"loads":{"old":2,"new":3}}`) instead of duplicating unchanged fields across separate `old_values`, `new_values`, and `changed_fields` columns.
   - `CREATE` records minimal created key fields (`{"created":{...}}`); `DELETE` records compact deleted snapshot (`{"deleted":{...}}`).
   - **Mandatory Redaction:** Never store plaintext `password`, `passwordHash`, `otp`, or `accessToken` inside `changes` (replace with `"[REDACTED]"`).
4. **Transaction Durability (`REQUIRES_NEW` on Security/Failures):**
   - Security & failure audit events (`LOGIN_FAILED`, `LOGIN_BLOCKED_INACTIVE`, `403` access denied, `422` rejected mutations) execute in `Propagation.REQUIRES_NEW` so main transaction rollbacks never erase failed audit records.
5. **End-to-End Frontend & Backend Correlation (`X-Request-Id` / `traceId`):**
   - Frontend generates a unique `X-Request-Id` per API request (`client.ts`) and captures runtime boundary errors via `error-capture.ts` (forwarding sanitized diagnostics to `POST /api/client-logs` in API mode).
   - Backend `TraceIdFilter` binds `traceId`, `userId`, `role`, and `businessId` into SLF4J MDC across every log line and `ProblemDetail` response.

---

## 6. Secure Transaction Receipt Canonical Hashing & Edge-Case Matrix

1. **Canonical Hash String Format (Frontend `receipts.ts` & Target Backend `ReceiptCryptoService`):**
   - Delimiter `|` over UTF-8 fields:
     `transactionId|receiptNumber|ownerId|bookingId|loadNumber|transactionDate|totalAmount|amountPaid|balanceAmount|paymentStatus|paymentMode|FINALIZED`
   - Numeric money fields serialize cleanly with fixed scale or normalized integer/decimal representation shared identically between PDF/QR tamper check and server hash verification (Target backend uses `BigDecimal.setScale(2, RoundingMode.HALF_UP).toPlainString()` in `V3` canonical JSON/string; PDF embeds formatted `Rs. <amount>` + `%TX_SEAL:{transactionId}:{receiptHash}`).
   - **Bulk Settlement Receipts:** Each FIFO allocation payment (`payments` row linked to a booking and `bulk_payment_id`) receives its own sequential `TransactionReceipt` referencing that allocated booking's `L[LOAD_NUMBER]` so the `[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]` pattern remains exact without placeholder `L00` codes *(Open Decision #7)*.
2. **Failure & Edge-Case Behavior:**
   - **Duplicate Submissions:** Subscription verification deduplicates via unique `razorpay_payment_id`; bulk/single payments run inside serialized/locked transactions; receipt sequence `global_transaction_seq` guarantees uniqueness under concurrency without reusing numbers after rollbacks or cancellations.
   - **Razorpay Client Drop-Off:** `POST /api/webhooks/razorpay` acts as authoritative fallback idempotently activating the subscription even if user closes browser before `/verify`.
   - **Vaartix Outage:** Auth OTP initiation returns HTTP `503 Service Unavailable` (`ProblemDetail`) without marking OTP verified or activating the account.
   - **Deleted Bookings vs Finalized Receipts:** Protected by Open Decision #1 (`ON DELETE RESTRICT` + `409 Conflict` recommended when payments or finalized receipts exist); frontend retains denormalized snapshot fields inside `TransactionReceipt` so verification remains functional even if a demo booking is removed.
   - **WhatsApp Missing Mobile:** Opens `https://wa.me/?text=<encoded>` without prefilled phone so owner picks recipient manually; never displays fake "sent/delivered" confirmation when using Click-to-Chat.
