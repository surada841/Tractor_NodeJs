# ADR-014: Consolidated Businesses Actions & Per-Tenant Module Visibility Control

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Remove standalone **User Management** (`/super-admin/users`) and **Subscriptions** (`/super-admin/subscriptions`) modules from Super Admin console.
  2. Consolidate **Register Tractor Owner**, **Run Expiry Check**, **Reset Password**, and **Manage Subscription** (`1M`/`3M`/`6M`/`1Y` plan switch, extend/adjust expiry date, and payment history) directly into `/super-admin/businesses` and its row **Actions** dropdown.
  3. Add nullable `allowed_modules JSONB` on `businesses` (`NULL` = all 8 Tractor Owner modules visible; `[]` = hide all modules; array = explicit allowlist). Super Admin toggles **Hide All Modules** or specific modules from `/super-admin/businesses` **Actions -> Module Access**, and `AppShell` only renders and permits routes for enabled modules.
