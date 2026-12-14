# ADR-029: Remove Seeded Default Load Types & Expense Categories

- **Date:** 2026-12-13
- **Status:** Approved

## Context
Business Owners want full control over their Master Data catalog without pre-seeded **Standard Default Load Types** (`20 MM`, `40 MM`, `BRICKS`, etc.) or **Standard Default Expense Categories** (`DIESEL`, `REPAIR`, `DRIVER_SALARY`, etc.).

## Decision
1. Add Flyway migration `V7__remove_default_master_data.sql` deleting all rows where `business_id IS NULL` from `master_load_types` and `master_expense_categories`. Existing tenant-created rows (`business_id IS NOT NULL`) remain untouched.
2. In frontend live API mode, `globalLoadTypes` and `defaultExpenseCategories` are sourced strictly from PostgreSQL (never falling back to hardcoded arrays), so `/master-data` displays only owner-added records.
3. Preserve in-memory defaults only in non-live test mode so existing Vitest fixtures remain unaffected.

## Consequences
- New and existing tenants start with an empty Master Data catalog and add only the Load Types, Expense Categories, and Villages they actually use.
