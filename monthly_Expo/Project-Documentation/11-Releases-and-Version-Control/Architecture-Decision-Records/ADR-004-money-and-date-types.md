# ADR-004: Financial Precision (`NUMERIC(12,2)`) and Calendar Dates (`DATE`)

- **Status:** Accepted (2026-12-10)
- **Context:** Frontend formats INR currency and filters monthly reports by `YYYY-MM` date strings.
- **Decision:** Store all INR amounts in PostgreSQL as `NUMERIC(12,2)` mapped to `BigDecimal`, and business dates (`booking_date`, `payment_date`, `expense_date`) as SQL `DATE` (`LocalDate`) while JVM/DB session timezone is pinned to `UTC`.
