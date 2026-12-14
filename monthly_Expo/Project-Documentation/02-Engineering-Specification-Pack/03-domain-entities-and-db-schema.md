# 03 — Domain Entities and PostgreSQL Schema Overview

Maps TypeScript interfaces in `monthly_Expo/src/lib/tractor/types.ts` to PostgreSQL 17 tables and JPA entities. Full DDL, indexes, and constraints live in [`04-Database-Documentation/`](../04-Database-Documentation/Database-Design.md).

---

## 1. Entity Mapping Summary

| Frontend Type (`types.ts`) | PostgreSQL Table | Primary Key | Tenant Key (`business_id`) |
| :--- | :--- | :--- | :--- |
| `PlatformSettings` | `platform_settings` | `SMALLINT` (`id = 1`) | Global (+ nullable `owner_allowed_modules JSONB` for role-wide visibility) |
| `DemoAccount` | `users` | `UUID` | Nullable (`owner_user_id` on `businesses`) |
| *(Pending OTP)* | `registration_verifications` | `UUID` | None (pre-tenant) |
| `RegisteredBusiness` | `businesses` | `UUID` | Self (`id`) |
| `BusinessSettings` | `business_settings` | `UUID` (`business_id`) | PK = FK to `businesses` |
| `Customer` | `customers` | `UUID` | `NOT NULL` FK |
| `Booking` | `bookings` | `UUID` | `NOT NULL` FK |
| `BulkPayment` | `bulk_payments` | `UUID` | `NOT NULL` FK |
| `PaymentAllocation` *(projected)* | *(Derived from `payments`)* | — | Projected via `bulk_payment_id` (no duplicate table) |
| `Payment` | `payments` | `UUID` | `NOT NULL` FK |
| `VehicleExpense` | `vehicle_expenses` | `UUID` | `NOT NULL` FK |
| `MasterLoadType` *(new)* | `master_load_types` | `UUID` | Nullable `business_id` (`NULL` = global default) |
| `MasterExpenseCategory` | `master_expense_categories` | `UUID` | Nullable `business_id` (`NULL` = seeded default) |
| `SubscriptionPlan` | `subscription_plans` | `VARCHAR(4)` | Global (`1M`, `3M`, `6M`, `1Y`) |
| `BusinessSubscription` | `business_subscriptions` | `UUID` | `NOT NULL` FK (`business_id`) |
| `TransactionReceipt` | `transaction_receipts` (`V3__secure_receipts.sql`) | `UUID` | `NOT NULL` FK (`business_id`), `UNIQUE (transaction_id)` |
| `ReceiptAmendment` | `receipt_amendments` (`V3__secure_receipts.sql`) | `UUID` | `NOT NULL` FK (`business_id`), FK (`receipt_id`) |
| *(Sequence)* | `global_transaction_seq` (`V3__secure_receipts.sql`) | `BIGINT` Sequence | Global monotonic counter (`INCREMENT BY 1`) |
| `AuditLogEntry` | `audit_logs` | `UUID` | Nullable `target_business_id` (`null` for platform/global events) |

---

## 2. Type Mapping Rules (TypeScript ↔ Java 25 ↔ PostgreSQL 17)

| Concept | TypeScript | Java 25 / JPA | PostgreSQL 17 |
| :--- | :--- | :--- | :--- |
| Entity IDs | `string` | `java.util.UUID` | `UUID DEFAULT gen_random_uuid()` |
| Money (INR) | `number` | `java.math.BigDecimal` | `NUMERIC(12, 2)` |
| Business Dates | `string` (`YYYY-MM-DD`) | `java.time.LocalDate` | `DATE` |
| System Audit Time | `string` | `java.time.Instant` | `TIMESTAMPTZ` |
| Domain Enums | Union string literals | `@Enumerated(EnumType.STRING)` | `VARCHAR(32)` + `CHECK (...)` |
| Booleans | `boolean` | `boolean` | `BOOLEAN` |

---

## 3. Core Referential Policies

- `bookings.customer_id -> customers(id)`: `ON DELETE RESTRICT`
- `bulk_payments.customer_id -> customers(id)`: `ON DELETE RESTRICT`
- `payments.bulk_payment_id -> bulk_payments(id)`: `ON DELETE CASCADE`
- `payments.booking_id -> bookings(id)`: `ON DELETE RESTRICT` *(recommended per Open Decision #1; `CASCADE` in draft `V1`)*
- `business_settings.business_id -> businesses(id)`: `ON DELETE CASCADE`
