# ADR-015: Audit Report Modules & Super Admin Console Streamlining

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Remove `/super-admin/analytics` (**Business Analytics**) and `/super-admin/reports` (**Global Reports**) from Super Admin navigation and routes.
  2. Add **Audit Report** (`/audit-logs`) to Tractor Owner navigation and `OwnerModuleKey` (`audit-logs`), scoped strictly to that owner's business (`targetBusinessId`), displaying login timestamps and every CRUD action performed.
  3. Add **Audit Report** (`/super-admin/audit-logs`) to Super Admin navigation, tracking all Tractor Owner & Super Admin logins (with exact login timestamps), failed/deactivated login attempts, and all CRUD operations across businesses, complete with a dedicated **Tractor Owner / Business filter dropdown** and search bar + CSV export.
