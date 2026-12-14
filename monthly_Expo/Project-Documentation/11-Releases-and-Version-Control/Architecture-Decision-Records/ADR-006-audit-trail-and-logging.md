# ADR-006: Standardized CSV Exports, Immutable Audit Trail & End-to-End Logging

- **Status:** Accepted (2026-12-10)
- **Context:** Operators need CSV exports on all operational screens (not only monthly/global reports), and administrators require a tamper-evident audit trail tracking who logged into which owner/business, who edited what (`old_values -> new_values`), and correlated frontend/backend logs.
- **Decision:**
  1. Standardize all frontend CSV downloads behind `src/lib/tractor/csv.ts` (UTF-8 BOM `\uFEFF`, RFC-4180 quoting, formula-injection escaping).
  2. Add append-only PostgreSQL `audit_logs` (compact `changes` `JSONB` delta diffs, `target_business_id`, `trace_id` `UUID`, `ip_address` `INET`, `REQUIRES_NEW` transaction for failed security events, secret redaction).
  3. Propagate `X-Request-Id` (`traceId`) from Axios `client.ts` through Spring Boot `TraceIdFilter` MDC and forward sanitized UI crashes to `POST /api/client-logs`.
