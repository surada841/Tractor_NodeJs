# Software Requirements Specification (SRS) — Tractor Expo

## 1. Purpose & Intended Audience
This SRS specifies the functional and non-functional requirements for **Tractor Expo (`monthly_Expo`)**, bridging the existing TanStack Start/React 19 frontend to the planned **Java 25 + Spring Boot 4.1.x + PostgreSQL 17** backend.

## 2. System Context
Tractor Expo operates as a **multi-tenant SaaS application** with two authenticated portals plus a public receipt verification endpoint served from the web client:
- **Business Owner Portal (`/_app/*`):** Tenant-scoped accounting, haulage operations, receipt dialogs (with Transaction ID, QR, PDF, WhatsApp, and public verification trigger inside Bookings, Dashboard, Customer Ledger, and Payment History), and audit reports for a single `businessId`.
- **Super Admin Console (`/super-admin/*`):** Platform-wide tenant governance, subscription tracking, role-wide owner module visibility, and cross-business audit reporting.
- **Public Receipt Verification Portal (`/verify/$transactionId`):** Unauthenticated QR landing page validating verification tokens against authoritative transaction records (`VERIFIED`, `MISMATCH DETECTED`, `NOT FOUND`, `CANCELLED`).

## 3. External Interfaces
- **User Interface:** Responsive web UI (`monthly_Expo`) supporting desktop tables and mobile card layouts (`use-mobile.tsx`), `en-IN` INR currency formatting (`formatINR`), real PDF receipt downloads (with embedded QR codes and SHA-256 verification metadata), WhatsApp Click-to-Chat / Web Share API integration, and print stylesheets (`no-print` utility).
- **HTTP/JSON API:** RESTful `/api/**` endpoints (including `/api/receipts/**` and `/api/public/verify/**`) documented in `05-API-Documentation/`.
- **Database:** PostgreSQL 17 via JDBC (`HikariCP`) and Flyway migrations (`V1__init.sql`, `V2__seed_platform_defaults.sql`, and `V3__secure_receipts.sql` adding `global_transaction_seq`, `transaction_receipts`, and `receipt_amendments` — `17` tables total) documented in `04-Database-Documentation/`.
- **Email OTP & Payments:** Vaartix Transactional Email OTP (`5,000` emails/mo free) and Razorpay Checkout settling to the Super Admin merchant account.
- **Receipt Security & Integrity:** Deterministic immutable Transaction IDs (`[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]`), SHA-256 canonical hashing, external private-key PDF signing (target backend PKCS#7 / CMS signature with frontend tamper verification preview), and non-reusable atomic sequences.

## 4. Assumptions & Dependencies
- Every Business Owner maps 1:1 to a `RegisteredBusiness` in v1 (`owner_user_id`).
- All monetary calculations operate in `INR` (`NUMERIC(12,2)` / `BigDecimal`) with half-up rounding where needed.
- Calendar dates (`bookingDate`, `payment.date`, `expense.date`) represent local business dates (`YYYY-MM-DD`) stored as SQL `DATE`.
