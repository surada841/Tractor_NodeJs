# Database Design — PostgreSQL 17 (SaaS Storage-Optimized)

Target Engine: **PostgreSQL 17.x** | Migration Tool: **Flyway** | Hibernate Mode: **`validate`**

See visual schema in [ER-Diagram.png](./ER-Diagram.png) and full column specifications in [Database-Dictionary.xlsx](./Database-Dictionary.xlsx).

---

## 1. Cost & Storage Optimization Principles (Multi-Tenant SaaS)
1. **Zero Duplicate Relational Tables:** `payment_allocations` is **eliminated** — `payments.bulk_payment_id` already links each allocated payment row directly to its parent `bulk_payments` row and `bookings` row, cutting bulk-settlement storage and indexes by ~50%.
2. **No Derived Columns Stored:** `payments.source` is derived in the DTO (`bulk_payment_id != null ? "bulk" : "booking"`) instead of storing an extra column + `CHECK` constraint on the highest-volume table.
3. **No Redundant Timestamps on Transaction Tables:** Because `audit_logs` records `occurred_at` for every `CREATE`/`UPDATE`/`DELETE`, transaction tables (`bookings`, `payments`, `bulk_payments`, `vehicle_expenses`) omit redundant `created_at`/`updated_at` columns. Only `users`, `businesses` (`registered_at`), and `customers` (`created_at` UI field) retain dates.
4. **Compact PostgreSQL Data Types:**
   - `UUID` (`16` bytes) for primary keys, foreign keys, and `audit_logs.trace_id` (instead of `VARCHAR(64)`).
   - `INET` (`7` bytes IPv4) for `audit_logs.ip_address`.
   - `SMALLINT` (`2` bytes) for `bookings.loads` and `registration_verifications.attempts`.
   - `NUMERIC(12, 2)` mapped to `java.math.BigDecimal` for all INR currency values.
   - Nullable optional text (`NULL` costs 0 data bytes in PostgreSQL) instead of `DEFAULT ''` where appropriate.
5. **Lean `audit_logs` Delta Storage:** Stores **1 compact `changes JSONB`** column (`{"field":{"old":x,"new":y}}` for updates, only key fields for create/delete) instead of duplicating full `old_values` + `new_values` + `changed_fields[]` + actor/business display names + HTTP access log headers (`http_method`, `request_path`, `user_agent` live in structured app logs correlated via `trace_id`).
6. **Zero-Bloat Verification Table:** `registration_verifications` deletes rows immediately upon successful OTP verification (and scheduled cleanup purges expired rows), keeping the table near zero rows.

---

## 2. Complete `V1__init.sql` DDL Blueprint (`15` Core Tables)

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE platform_settings (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    platform_name VARCHAR(150) NOT NULL,
    support_email VARCHAR(150),
    support_phone VARCHAR(20),
    allow_self_registration BOOLEAN NOT NULL DEFAULT TRUE,
    default_currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (default_currency = 'INR'),
    razorpay_key_id VARCHAR(64),
    razorpay_account_name VARCHAR(150),
    vaartix_sender_email VARCHAR(150),
    owner_allowed_modules JSONB -- NULL = all Tractor Owner modules visible; [] = hide all; array = role-wide allowlist
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('SUPER_ADMIN', 'BUSINESS_OWNER')),
    status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    mobile VARCHAR(15) NOT NULL UNIQUE,
    email VARCHAR(150),
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE TABLE businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL UNIQUE REFERENCES users(id),
    status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    registered_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE business_settings (
    business_id UUID PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
    business_name VARCHAR(150) NOT NULL,
    owner_name VARCHAR(120),
    mobile VARCHAR(15),
    email VARCHAR(150),
    address TEXT,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR')
);

CREATE TABLE registration_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purpose VARCHAR(20) NOT NULL DEFAULT 'REGISTER' CHECK (purpose IN ('REGISTER', 'FORGOT_PASSWORD', 'CHANGE_PASSWORD')),
    full_name VARCHAR(120) NOT NULL DEFAULT '',
    business_name VARCHAR(150) NOT NULL DEFAULT '',
    mobile VARCHAR(15) NOT NULL DEFAULT '',
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL DEFAULT '',
    otp_hash VARCHAR(255) NOT NULL,
    attempts SMALLINT NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE master_load_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    name VARCHAR(48) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE master_expense_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    name VARCHAR(48) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE master_villages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE subscription_plans (
    code VARCHAR(4) PRIMARY KEY CHECK (code IN ('1M', '3M', '6M', '1Y')),
    label VARCHAR(40) NOT NULL,
    duration_days SMALLINT NOT NULL CHECK (duration_days > 0),
    amount_inr NUMERIC(12, 2) NOT NULL CHECK (amount_inr > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE business_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    plan_code VARCHAR(4) NOT NULL REFERENCES subscription_plans(code),
    amount_inr NUMERIC(12, 2) NOT NULL CHECK (amount_inr >= 0),
    status VARCHAR(16) NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'PENDING')),
    starts_at DATE NOT NULL,
    expires_at DATE NOT NULL,
    razorpay_order_id VARCHAR(64),
    razorpay_payment_id VARCHAR(64),
    CONSTRAINT chk_subscription_dates CHECK (starts_at <= expires_at)
);

CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id),
    name VARCHAR(120) NOT NULL,
    mobile VARCHAR(15) NOT NULL,
    village VARCHAR(150) NOT NULL,
    created_at DATE NOT NULL DEFAULT CURRENT_DATE,
    CONSTRAINT uq_customers_business_mobile UNIQUE (business_id, mobile)
);

CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    booking_date DATE NOT NULL,
    material VARCHAR(48) NOT NULL,
    loads SMALLINT NOT NULL CHECK (loads > 0),
    price_per_load NUMERIC(12, 2) NOT NULL CHECK (price_per_load > 0),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount > 0),
    delivery_status VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (delivery_status IN ('PENDING', 'COMPLETED')),
    remarks TEXT
);

CREATE TABLE bulk_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_date DATE NOT NULL,
    mode VARCHAR(8) NOT NULL CHECK (mode IN ('CASH', 'UPI', 'BANK')),
    notes TEXT
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id),
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    bulk_payment_id UUID REFERENCES bulk_payments(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_date DATE NOT NULL,
    mode VARCHAR(8) NOT NULL CHECK (mode IN ('CASH', 'UPI', 'BANK')),
    notes TEXT
);

CREATE TABLE vehicle_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id),
    expense_date DATE NOT NULL,
    type VARCHAR(48) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    description TEXT NOT NULL
);

-- Append-only immutable audit trail (compact delta storage; HTTP details live in app logs via trace_id)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    trace_id UUID NOT NULL,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_role VARCHAR(20) NOT NULL DEFAULT 'ANONYMOUS',
    target_business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
    action VARCHAR(48) NOT NULL,
    entity_type VARCHAR(32),
    entity_id UUID,
    changes JSONB,
    ip_address INET,
    outcome VARCHAR(10) NOT NULL CHECK (outcome IN ('SUCCESS', 'FAILURE', 'DENIED')),
    error_code VARCHAR(48)
);
```

---

## 3. Complete `V3__secure_receipts.sql` DDL Blueprint (`+2` Tables, `+1` Global Sequence → `17` Total Tables)

```sql
CREATE SEQUENCE global_transaction_seq START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;

ALTER TABLE bookings
    ADD COLUMN load_number INTEGER,
    ADD COLUMN vehicle_info VARCHAR(150);

ALTER TABLE payments
    ADD COLUMN transaction_id VARCHAR(40);

CREATE TABLE transaction_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
    payment_id UUID REFERENCES payments(id) ON DELETE RESTRICT,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    transaction_id VARCHAR(40) NOT NULL UNIQUE,
    receipt_number VARCHAR(32) NOT NULL UNIQUE,
    load_number INTEGER NOT NULL CHECK (load_number > 0),
    booking_date DATE NOT NULL,
    transaction_date DATE NOT NULL,
    owner_name VARCHAR(120) NOT NULL,
    business_name VARCHAR(150) NOT NULL,
    business_mobile VARCHAR(15),
    business_address TEXT,
    customer_name VARCHAR(120) NOT NULL,
    customer_mobile VARCHAR(15),
    customer_village VARCHAR(150),
    material VARCHAR(48) NOT NULL,
    loads SMALLINT NOT NULL CHECK (loads > 0),
    price_per_load NUMERIC(12, 2) NOT NULL CHECK (price_per_load > 0),
    vehicle_info VARCHAR(150),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount > 0),
    amount_paid NUMERIC(12, 2) NOT NULL CHECK (amount_paid >= 0),
    balance_amount NUMERIC(12, 2) NOT NULL CHECK (balance_amount >= 0),
    payment_status VARCHAR(12) NOT NULL CHECK (payment_status IN ('PAID', 'PARTIAL', 'UNPAID')),
    payment_mode VARCHAR(8) NOT NULL CHECK (payment_mode IN ('CASH', 'UPI', 'BANK', 'UNPAID')),
    payment_confirmed BOOLEAN NOT NULL,
    receipt_status VARCHAR(12) NOT NULL DEFAULT 'FINALIZED' CHECK (receipt_status IN ('FINALIZED', 'CANCELLED')),
    verification_token VARCHAR(64) NOT NULL UNIQUE,
    receipt_verification_url TEXT NOT NULL,
    receipt_hash VARCHAR(64) NOT NULL,
    digital_signature TEXT NOT NULL,
    receipt_file_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finalized_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE receipt_amendments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id UUID NOT NULL REFERENCES transaction_receipts(id) ON DELETE RESTRICT,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    original_transaction_id VARCHAR(40) NOT NULL,
    amended_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amended_by_name VARCHAR(120) NOT NULL,
    reason TEXT NOT NULL,
    amendment_details TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
