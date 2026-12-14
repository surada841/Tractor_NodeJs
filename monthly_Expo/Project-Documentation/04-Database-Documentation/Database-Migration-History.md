# Database Migration History (Flyway)

Flyway manages all schema changes using `spring-boot-starter-flyway` + `flyway-database-postgresql`.  
**Rule:** Never edit a migration file once applied to `preprod` or `prod`. Always create a new `V{n}__description.sql` file.

| Version | Script | Environment Scope | Description |
| :--- | :--- | :--- | :--- |
| `V1` | `V1__init.sql` | `dev`, `test`, `preprod`, `prod` | Creates the **15 core tables** (`platform_settings`, `users`, `businesses`, `business_settings`, `registration_verifications`, `master_load_types`, `master_expense_categories`, `subscription_plans`, `business_subscriptions`, `customers`, `bookings`, `bulk_payments`, `payments`, `vehicle_expenses`, `audit_logs`), partial indexes, and constraints. |
| `V2` | `V2__seed_platform_defaults.sql` | `dev`, `test`, `preprod`, `prod` | Inserts singleton `platform_settings` (`id = 1`, `allow_self_registration = true`, `default_currency = 'INR'`), default `subscription_plans` (`1M`, `3M`, `6M`, `1Y`), global baseline `master_load_types`, and global baseline `master_expense_categories`. Initial `SUPER_ADMIN` (`Surada Ganesh` / `suradaganesh841@gmail.com`) is bootstrapped securely via env vars (never hardcoded SQL). |
| `V3` | `V3__secure_receipts.sql` | `dev`, `test`, `preprod`, `prod` | Adds `global_transaction_seq` sequence, extends `bookings` (`load_number`, `vehicle_info`) and `payments` (`transaction_id`), and creates immutable `transaction_receipts` + `receipt_amendments` tables (total **`17` tables + `1` sequence**). |
| `V4` | `V4__rls_policies.sql` | `dev`, `test`, `preprod`, `prod` | Enables PostgreSQL Row-Level Security (`tenant_isolation_policy`) on all `7` tenant-owned tables (`app.current_business_id`). |
| `V5` | `V5__normalize_jsonb_and_remove_demo.sql` | `dev`, `test`, `preprod`, `prod` | Replaces `JSONB` columns with normalized `owner_module_access` & `audit_log_changes` tables (`19` pure relational tables, zero `JSONB`) and purges any `V100` dev dummy tenant rows (`owner@surada.in`). |
| `V6` | `V6__master_villages.sql` | `dev`, `test`, `preprod`, `prod` | Adds `master_villages` table with case-insensitive unique indexes and PostgreSQL RLS `tenant_isolation_policy` (`20` pure relational tables + `1` sequence). |
| `V7` | `V7__remove_default_master_data.sql` | `dev`, `test`, `preprod`, `prod` | Deletes pre-seeded global rows (`WHERE business_id IS NULL`) from `master_load_types` and `master_expense_categories` so Business Owners add all materials, expense categories, and villages manually (`ADR-029`). |
| `seed-dev` | *(Removed — `ADR-027`)* | Removed | Dummy tenant seed `V100__demo_tenants.sql` removed so all environments hold only real DB data + baseline defaults. |
