# ADR-012: Dynamic Expense Categories Master Data

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Replace the static 6-item `ExpenseType` constraint with `master_expense_categories` (`business_id = NULL` seeded defaults `DIESEL`, `REPAIR`, `DRIVER_SALARY`, `MAINTENANCE`, `SPARE_PARTS`, `OTHER` + owner-custom active categories).
  2. Allow Business Owners to Add, Activate/Deactivate, and Delete custom Expense Categories in `/master-data`, immediately reflecting at the top of the **Add Expense** / **Edit Expense** Category selector and filter in `/expenses`.
  3. Widen `vehicle_expenses.type` to `VARCHAR(48)` and format unknown/custom expense types cleanly (`"TOLL_FEES"` -> `"Toll Fees"`, etc.) across badges and reports.
