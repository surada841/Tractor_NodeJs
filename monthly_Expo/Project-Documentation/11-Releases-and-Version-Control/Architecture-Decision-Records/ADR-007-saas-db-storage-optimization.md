# ADR-007: SaaS Multi-Tenant Database Storage Optimization (`11` Lean Tables)

- **Status:** Accepted (2026-12-10)
- **Context:** In a multi-tenant SaaS PostgreSQL database, redundant join tables, derived enum columns, unused audit timestamps, and oversized `audit_logs` columns inflate storage, WAL volume, and index size across all tenants.
- **Decision:**
  1. Remove `payment_allocations` table completely; project `BulkPayment.allocations` directly from `payments` (`WHERE bulk_payment_id = ?`).
  2. Remove `payments.source` column; derive `"bulk"` vs `"booking"` in the DTO mapper from `bulk_payment_id != null`.
  3. Trim `audit_logs` from 24 columns to 13 (`trace_id UUID`, `ip_address INET`, single compact `changes JSONB` delta column; remove duplicated actor/business strings, `session_id`, `event_category`, `summary`, and HTTP access headers that already live in app logs).
  4. Remove redundant `created_at`/`updated_at` columns from high-volume transaction tables (`bookings`, `payments`, `bulk_payments`, `vehicle_expenses`) and `businesses.created_at` / `registration_verifications.created_at` + `verified_at` (delete verified/expired OTP rows).
  5. Use `SMALLINT` for `bookings.loads`, `NULL` defaults instead of `''` on optional text columns, and PostgreSQL partial indexes (`WHERE bulk_payment_id IS NOT NULL`, `WHERE entity_id IS NOT NULL`).
- **Consequences:** Cuts schema from `12` tables / `115` columns to `11` tables / `66` columns and reduces `audit_logs` + bulk settlement storage by >60% with zero loss of API or UI functionality.
