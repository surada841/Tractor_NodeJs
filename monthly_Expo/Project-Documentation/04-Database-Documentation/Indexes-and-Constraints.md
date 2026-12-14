# Indexes and Constraints (Lean Index Strategy)

Avoid creating redundant or low-selectivity indexes that inflate PostgreSQL storage and slow down writes.

## 1. Essential Performance Indexes

```sql
-- Users (Primary Email Lookup + Normalized Uniqueness)
CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email)) WHERE email IS NOT NULL;

-- Bookings (Dashboard, Bookings list, Customer Ledger, Monthly Reports, Per-Business Load Sequence)
CREATE INDEX idx_bookings_business_date ON bookings (business_id, booking_date DESC);
CREATE INDEX idx_bookings_business_customer ON bookings (business_id, customer_id, booking_date ASC);
CREATE UNIQUE INDEX uq_bookings_business_load_number ON bookings (business_id, load_number) WHERE load_number IS NOT NULL;

-- Payments (Monthly cash-date collection, booking payment history, bulk allocation projection)
CREATE INDEX idx_payments_booking ON payments (booking_id, payment_date);
CREATE INDEX idx_payments_bulk ON payments (bulk_payment_id) WHERE bulk_payment_id IS NOT NULL;
CREATE UNIQUE INDEX uq_payments_bulk_booking ON payments (bulk_payment_id, booking_id) WHERE bulk_payment_id IS NOT NULL;
CREATE INDEX idx_payments_business_date ON payments (business_id, payment_date);

-- Bulk Payments
CREATE INDEX idx_bulk_payments_business_customer ON bulk_payments (business_id, customer_id, payment_date DESC);

-- Secure Transaction Receipts & Amendments (V3__secure_receipts.sql)
CREATE UNIQUE INDEX uq_tx_receipts_transaction_id ON transaction_receipts (transaction_id);
CREATE UNIQUE INDEX uq_tx_receipts_receipt_number ON transaction_receipts (receipt_number);
CREATE UNIQUE INDEX uq_tx_receipts_verification_token ON transaction_receipts (verification_token);
CREATE INDEX idx_tx_receipts_business_date ON transaction_receipts (business_id, transaction_date DESC, created_at DESC);
CREATE INDEX idx_tx_receipts_booking ON transaction_receipts (booking_id);
CREATE INDEX idx_receipt_amendments_receipt ON receipt_amendments (receipt_id, created_at ASC);

-- Vehicle Expenses
CREATE INDEX idx_expenses_business_date ON vehicle_expenses (business_id, expense_date DESC);

-- OTP Lookup & Scheduled Purge (Email OTP via Vaartix)
CREATE INDEX idx_reg_verifications_email ON registration_verifications (LOWER(email), purpose);
CREATE INDEX idx_reg_verifications_expires ON registration_verifications (expires_at);

-- Master Load Types & Expense Categories (Global + Per-Business unique name)
CREATE UNIQUE INDEX uq_master_load_global ON master_load_types (UPPER(name)) WHERE business_id IS NULL;
CREATE UNIQUE INDEX uq_master_load_tenant ON master_load_types (business_id, UPPER(name)) WHERE business_id IS NOT NULL;
CREATE UNIQUE INDEX uq_master_expense_global ON master_expense_categories (UPPER(name)) WHERE business_id IS NULL;
CREATE UNIQUE INDEX uq_master_expense_tenant ON master_expense_categories (business_id, UPPER(name)) WHERE business_id IS NOT NULL;

-- Subscriptions (Active plan lookup & Razorpay payment deduplication)
CREATE INDEX idx_subscriptions_business_expiry ON business_subscriptions (business_id, expires_at DESC);
CREATE UNIQUE INDEX uq_subscriptions_razorpay_pay ON business_subscriptions (razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL;

-- Audit Logs (Tenant Activity, Actor History, Entity Diff History, Trace Lookup)
CREATE INDEX idx_audit_logs_business_time ON audit_logs (target_business_id, occurred_at DESC);
CREATE INDEX idx_audit_logs_actor_time ON audit_logs (actor_user_id, occurred_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_type, entity_id) WHERE entity_id IS NOT NULL;
CREATE INDEX idx_audit_logs_trace ON audit_logs (trace_id);
```

*(Note: `customers` already gets a composite unique B-tree index on `(business_id, mobile)` from `uq_customers_business_mobile`, and `idx_payments_bulk` / `idx_audit_logs_entity` use PostgreSQL **partial indexes** so null rows consume zero index space.)*

---

## 2. Integrity Constraints Summary

| Table | Constraint | Purpose |
| :--- | :--- | :--- |
| `platform_settings` | `CHECK (id = 1)` | Guarantees singleton configuration row. |
| `users` | `UNIQUE (mobile)` + `uq_users_email_lower` | Prevents duplicate logins on email or mobile. |
| `business_subscriptions` | `CHECK (starts_at <= expires_at)` + `CHECK (amount_inr >= 0)` | Enforces valid subscription window including `amountInr = 0` free trials. |
| `customers` | `UNIQUE (business_id, mobile)` | Prevents duplicate customer records inside one tenant. |
| `bookings` | `CHECK (loads > 0 AND price_per_load > 0 AND total_amount > 0)` | Rejects zero or negative quantities/amounts at DB level. |
| `payments` / `bulk_payments` / `vehicle_expenses` | `CHECK (amount > 0)` | Prevents non-positive ledger mutations. |
| `payments` | `UNIQUE (bulk_payment_id, booking_id) WHERE bulk_payment_id IS NOT NULL` | Partial unique index preventing duplicate bulk allocation per booking. |
| `transaction_receipts` | `UNIQUE (transaction_id)`, `UNIQUE (receipt_number)`, `UNIQUE (verification_token)`, `CHECK (receipt_status IN ('FINALIZED','CANCELLED'))`, DB `REVOKE UPDATE(transaction_id, receipt_number, total_amount, amount_paid, receipt_hash), DELETE` | Guarantees global Transaction ID uniqueness, single-use tokens, and immutability of financial receipt fields. |
