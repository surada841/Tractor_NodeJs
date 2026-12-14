# Non-Functional Requirements (NFR)

| Category | Requirement ID | Target / Standard |
| :--- | :--- | :--- |
| **Performance** | NFR-PERF-01 | P95 API response time `< 250ms` for CRUD endpoints and `< 600ms` for monthly/platform aggregate reports under normal tenant load. |
| **Performance** | NFR-PERF-02 | All tenant list queries (`bookings`, `customers`, `expenses`, `payments`) backed by composite PostgreSQL indexes prefixed with `business_id`. |
| **Data Integrity** | NFR-DATA-01 | Monetary values stored in `NUMERIC(12,2)` / `BigDecimal` (zero floating-point rounding drift). |
| **Data Integrity** | NFR-DATA-02 | Bulk payment allocation executes inside a single `@Transactional` boundary with row-level locking (`FOR UPDATE`) to prevent double allocation. |
| **Security** | NFR-SEC-01 | Passwords hashed with BCrypt (cost >= 10); JWT signed with >= 256-bit secret; TLS 1.2+ enforced in `preprod` and `prod`. |
| **Multi-Tenancy** | NFR-TEN-01 | `businessId` extracted exclusively from verified JWT claims; cross-tenant object ID access returns `404` or `403`. |
| **Availability** | NFR-AVAIL-01 | Target `99.5%` monthly uptime in production with automated daily PostgreSQL backups (`pg_dump` / managed snapshots). |
| **Maintainability** | NFR-MAINT-01 | `spring.jpa.hibernate.ddl-auto=validate` across all 4 environments; Flyway owns 100% of schema evolution. |
| **Observability** | NFR-OBS-01 | Correlation `X-Request-Id` (`traceId`) generated on frontend, propagated via HTTP header, logged on every FE/BE structured log line, and returned in `ProblemDetail`. |
| **Auditability** | NFR-AUD-01 | Append-only `audit_logs` persists compact `changes` (`JSONB`) diffs and login/impersonation trails with `REQUIRES_NEW` durability and secret redaction. |
| **Usability** | NFR-UX-01 | Full mobile responsiveness (360px+ viewports) for field use, `en-IN` INR formatting, and clean print layout (`no-print`). |
