import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class SchemaInitService implements OnModuleInit {
  private readonly logger = new Logger(SchemaInitService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    const check = await this.prisma.$queryRaw<Array<{ reg: string | null }>>`
      SELECT to_regclass('public.users')::text AS reg
    `;
    if (check[0]?.reg) {
      return;
    }

    this.logger.log('Fresh empty database detected; initializing Tractor Expo schema...');

    const statements: string[] = [
      `CREATE EXTENSION IF NOT EXISTS pgcrypto`,
      `CREATE TABLE IF NOT EXISTS platform_settings (
        id SMALLINT PRIMARY KEY CHECK (id = 1),
        platform_name VARCHAR(150) NOT NULL,
        support_email VARCHAR(150),
        support_phone VARCHAR(20),
        allow_self_registration BOOLEAN NOT NULL DEFAULT TRUE,
        default_currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (default_currency = 'INR'),
        razorpay_key_id VARCHAR(64),
        razorpay_account_name VARCHAR(150),
        vaartix_sender_email VARCHAR(150)
      )`,
      `CREATE TABLE IF NOT EXISTS owner_module_access (
        module_key VARCHAR(32) PRIMARY KEY,
        is_enabled BOOLEAN NOT NULL DEFAULT TRUE
      )`,
      `CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(120) NOT NULL,
        role VARCHAR(20) NOT NULL CHECK (role IN ('SUPER_ADMIN', 'BUSINESS_OWNER')),
        status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        mobile VARCHAR(15) NOT NULL UNIQUE,
        email VARCHAR(150),
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (LOWER(email)) WHERE email IS NOT NULL`,
      `CREATE TABLE IF NOT EXISTS businesses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
        status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        registered_at DATE NOT NULL DEFAULT CURRENT_DATE
      )`,
      `CREATE TABLE IF NOT EXISTS business_settings (
        business_id UUID PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
        business_name VARCHAR(150) NOT NULL,
        owner_name VARCHAR(120),
        mobile VARCHAR(15),
        email VARCHAR(150),
        address TEXT,
        currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR')
      )`,
      `CREATE TABLE IF NOT EXISTS registration_verifications (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_reg_verif_expires ON registration_verifications (expires_at)`,
      `CREATE TABLE IF NOT EXISTS master_load_types (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
        name VARCHAR(48) NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        deleted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_master_load_types_global ON master_load_types (UPPER(name)) WHERE business_id IS NULL AND status = 'ACTIVE'`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_master_load_types_tenant ON master_load_types (business_id, UPPER(name)) WHERE business_id IS NOT NULL AND status = 'ACTIVE'`,
      `CREATE TABLE IF NOT EXISTS master_expense_categories (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
        name VARCHAR(48) NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        deleted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_master_expense_categories_global ON master_expense_categories (UPPER(name)) WHERE business_id IS NULL AND status = 'ACTIVE'`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_master_expense_categories_tenant ON master_expense_categories (business_id, UPPER(name)) WHERE business_id IS NOT NULL AND status = 'ACTIVE'`,
      `CREATE TABLE IF NOT EXISTS master_villages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
        name VARCHAR(120) NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        deleted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_master_villages_global_name ON master_villages (UPPER(name)) WHERE business_id IS NULL AND status = 'ACTIVE'`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_master_villages_business_name ON master_villages (business_id, UPPER(name)) WHERE business_id IS NOT NULL AND status = 'ACTIVE'`,
      `CREATE TABLE IF NOT EXISTS subscription_plans (
        code VARCHAR(4) PRIMARY KEY CHECK (code IN ('1M', '3M', '6M', '1Y')),
        label VARCHAR(40) NOT NULL,
        duration_days SMALLINT NOT NULL CHECK (duration_days > 0),
        amount_inr NUMERIC(12, 2) NOT NULL CHECK (amount_inr > 0),
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )`,
      `CREATE TABLE IF NOT EXISTS business_subscriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        plan_code VARCHAR(4) NOT NULL REFERENCES subscription_plans(code) ON DELETE RESTRICT,
        amount_inr NUMERIC(12, 2) NOT NULL CHECK (amount_inr >= 0),
        status VARCHAR(16) NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'PENDING')),
        starts_at DATE NOT NULL,
        expires_at DATE NOT NULL,
        razorpay_order_id VARCHAR(64),
        razorpay_payment_id VARCHAR(64),
        CONSTRAINT chk_subscription_dates CHECK (starts_at <= expires_at)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_biz_sub_biz_expires ON business_subscriptions (business_id, expires_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_biz_sub_active_exp ON business_subscriptions (expires_at) WHERE status = 'ACTIVE'`,
      `CREATE TABLE IF NOT EXISTS customers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
        name VARCHAR(120) NOT NULL,
        mobile VARCHAR(15) NOT NULL,
        village VARCHAR(150) NOT NULL,
        created_at DATE NOT NULL DEFAULT CURRENT_DATE,
        status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        deleted_at TIMESTAMPTZ
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_customers_business_mobile ON customers (business_id, mobile) WHERE status = 'ACTIVE'`,
      `CREATE INDEX IF NOT EXISTS idx_customers_business ON customers (business_id)`,
      `CREATE TABLE IF NOT EXISTS bookings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
        customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
        booking_date DATE NOT NULL,
        material VARCHAR(48) NOT NULL,
        loads SMALLINT NOT NULL CHECK (loads > 0),
        price_per_load NUMERIC(12, 2) NOT NULL CHECK (price_per_load > 0),
        total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount > 0),
        delivery_status VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (delivery_status IN ('PENDING', 'COMPLETED')),
        remarks TEXT,
        load_number INTEGER,
        vehicle_info VARCHAR(150),
        status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        deleted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_business_load_number ON bookings (business_id, load_number) WHERE load_number IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS idx_bookings_business_date ON bookings (business_id, booking_date DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings (customer_id)`,
      `CREATE TABLE IF NOT EXISTS bulk_payments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
        customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
        amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
        payment_date DATE NOT NULL,
        mode VARCHAR(8) NOT NULL CHECK (mode IN ('CASH', 'UPI', 'BANK')),
        notes TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS idx_bulk_payments_customer_date ON bulk_payments (customer_id, payment_date DESC)`,
      `CREATE TABLE IF NOT EXISTS payments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
        booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
        bulk_payment_id UUID REFERENCES bulk_payments(id) ON DELETE CASCADE,
        amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
        payment_date DATE NOT NULL,
        mode VARCHAR(8) NOT NULL CHECK (mode IN ('CASH', 'UPI', 'BANK')),
        notes TEXT,
        transaction_id VARCHAR(40)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments (booking_id)`,
      `CREATE INDEX IF NOT EXISTS idx_payments_business_date ON payments (business_id, payment_date DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_payments_bulk ON payments (bulk_payment_id) WHERE bulk_payment_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_bulk_booking ON payments (bulk_payment_id, booking_id) WHERE bulk_payment_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_transaction_id ON payments (transaction_id) WHERE transaction_id IS NOT NULL`,
      `CREATE TABLE IF NOT EXISTS vehicle_expenses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
        expense_date DATE NOT NULL,
        type VARCHAR(48) NOT NULL,
        amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
        description TEXT NOT NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        deleted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE INDEX IF NOT EXISTS idx_expenses_business_date ON vehicle_expenses (business_id, expense_date DESC)`,
      `CREATE TABLE IF NOT EXISTS audit_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        trace_id UUID NOT NULL,
        actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        actor_role VARCHAR(20) NOT NULL DEFAULT 'ANONYMOUS',
        target_business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
        action VARCHAR(48) NOT NULL,
        entity_type VARCHAR(32),
        entity_id UUID,
        ip_address INET,
        outcome VARCHAR(10) NOT NULL CHECK (outcome IN ('SUCCESS', 'FAILURE', 'DENIED')),
        error_code VARCHAR(48)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_audit_logs_occurred ON audit_logs (occurred_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_audit_logs_target_biz ON audit_logs (target_business_id, occurred_at DESC) WHERE target_business_id IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS idx_audit_logs_trace ON audit_logs (trace_id)`,
      `CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_type, entity_id) WHERE entity_id IS NOT NULL`,
      `CREATE TABLE IF NOT EXISTS audit_log_changes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        audit_log_id UUID NOT NULL REFERENCES audit_logs(id) ON DELETE CASCADE,
        field_name VARCHAR(64) NOT NULL,
        old_value TEXT,
        new_value TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS idx_audit_log_changes_log_id ON audit_log_changes (audit_log_id)`,
      `CREATE SEQUENCE IF NOT EXISTS global_transaction_seq START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE NO CYCLE CACHE 1`,
      `CREATE TABLE IF NOT EXISTS transaction_receipts (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_receipts_business_date ON transaction_receipts (business_id, transaction_date DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_receipts_booking ON transaction_receipts (booking_id)`,
      `CREATE INDEX IF NOT EXISTS idx_receipts_payment ON transaction_receipts (payment_id) WHERE payment_id IS NOT NULL`,
      `CREATE TABLE IF NOT EXISTS receipt_amendments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        receipt_id UUID NOT NULL REFERENCES transaction_receipts(id) ON DELETE RESTRICT,
        reason TEXT NOT NULL,
        amendment_details TEXT,
        amended_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        amended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE INDEX IF NOT EXISTS idx_receipt_amendments_receipt ON receipt_amendments (receipt_id, amended_at DESC)`,
      `INSERT INTO platform_settings (id, platform_name, support_email, support_phone, allow_self_registration, default_currency, razorpay_key_id, razorpay_account_name, vaartix_sender_email)
       VALUES (1, 'Tractor Expo', 'support@tractorsaas.in', '9000000001', TRUE, 'INR', NULL, 'Tractor Expo Platform', 'noreply@primesecto.shop')
       ON CONFLICT (id) DO NOTHING`,
      `INSERT INTO subscription_plans (code, label, duration_days, amount_inr, is_active) VALUES
        ('1M', '1 Month', 30, 499.00, TRUE),
        ('3M', '3 Months', 90, 1299.00, TRUE),
        ('6M', '6 Months', 180, 2399.00, TRUE),
        ('1Y', '1 Year', 365, 4499.00, TRUE)
       ON CONFLICT (code) DO NOTHING`,
      `INSERT INTO owner_module_access (module_key, is_enabled) VALUES
        ('dashboard', TRUE), ('bookings', TRUE), ('customers', TRUE),
        ('expenses', TRUE), ('reports', TRUE), ('master-data', TRUE),
        ('subscription', TRUE), ('audit-logs', TRUE), ('settings', TRUE)
       ON CONFLICT (module_key) DO NOTHING`,
    ];

    for (const sql of statements) {
      await this.prisma.$executeRawUnsafe(sql);
    }

    this.logger.log('Tractor Expo PostgreSQL schema initialized successfully.');
  }
}
