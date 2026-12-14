# ADR-028: Villages Master Data & Login Password View Toggle

- **Date:** 2026-12-13
- **Status:** Approved

## Context
Business Owners need to manage their service **Villages** centrally in `/master-data` (alongside Load Types and Expense Categories) so the **Customer** module reflects standardized village names directly from PostgreSQL. Additionally, users need a show/hide (**view**) toggle button on password fields in `/login` to verify typed passwords before submitting.

## Decision
1. Add Flyway migration `V6__master_villages.sql` creating `master_villages` (`id UUID`, `business_id UUID`, `name VARCHAR(120)`, `is_active BOOLEAN`) with case-insensitive unique indexes and PostgreSQL RLS `tenant_isolation_policy`.
2. Reuse existing `customers.village VARCHAR(150) NOT NULL` column without breaking existing records.
3. Add `/api/master-data/villages` (`GET`, `POST`, `PUT /{id}`, `DELETE /{id}`) and include `customVillages` in `/api/workspace`.
4. Add a **Villages** card/section in `/master-data` wired directly to PostgreSQL, and populate the **Village** selector in `/customers` from active Master Data villages.
5. Add an accessible password visibility toggle button (`Eye` / `EyeOff`, `aria-label="Show password"` / `"Hide password"`) inside password inputs on `/login`.

## Consequences
- Database schema moves from `19` to `20` pure relational tables (+ `1` global sequence), still with zero `JSONB` columns.
- Zero dummy/mock villages are seeded; each Business Owner adds their own villages directly through `/master-data`.
