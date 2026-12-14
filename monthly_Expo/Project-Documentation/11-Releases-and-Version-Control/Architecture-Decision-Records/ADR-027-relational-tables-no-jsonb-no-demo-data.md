# ADR-027: Replace JSONB Columns with Normalized Relational Tables & Remove Dev Dummy Seed

- **Status:** Approved (2026-12-12)
- **Context:** Keeping `JSONB` columns (`platform_settings.owner_allowed_modules`, `audit_logs.changes`) and loading fake tenant records (`V100__demo_tenants.sql`) made database inspection harder in pgAdmin and mixed dummy data into `tractor_dev`.
- **Decision:**
  1. Replace `platform_settings.owner_allowed_modules JSONB` with relational table **`owner_module_access`** (`module_key VARCHAR(32) PRIMARY KEY`, `is_enabled BOOLEAN NOT NULL DEFAULT TRUE`), seeded with all Tractor Owner module keys enabled by default.
  2. Replace `audit_logs.changes JSONB` with relational table **`audit_log_changes`** (`id UUID PRIMARY KEY`, `audit_log_id UUID FK -> audit_logs(id) ON DELETE CASCADE`, `field_name VARCHAR(64)`, `old_value TEXT`, `new_value TEXT`).
  3. Drop `owner_allowed_modules` and `changes` `JSONB` columns via additive Flyway migration `V5__normalize_jsonb_and_remove_demo.sql`.
  4. Remove `db/seed-dev/V100__demo_tenants.sql` and purge the dev dummy tenant (`owner@surada.in`) while preserving baseline reference defaults (`platform_settings`, `subscription_plans`, global `master_load_types` / `master_expense_categories`, and `SUPER_ADMIN` account `suradaganesh841@gmail.com`).
  5. Target schema is now **`19` pure relational tables + `1` global sequence** with zero `JSONB` columns.
