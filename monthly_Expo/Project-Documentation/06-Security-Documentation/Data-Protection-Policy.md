# Data Protection Policy

1. **In-Transit Encryption:** HTTPS / TLS 1.2+ mandatory in `preprod` and `prod` (terminated at reverse proxy/load balancer with HSTS enabled); PostgreSQL connections require `sslmode=require` in `preprod`/`prod`.
2. **At-Rest Protection:** Managed PostgreSQL disk & snapshot encryption enabled in cloud `preprod`/`prod`.
3. **Sensitive Data Handling:**
   - `password_hash` and `otp_hash` are **never** serialized in any DTO, log message, or CSV export.
   - `demo-data.ts` credentials (`demo1234`, `admin1234`) must never exist in `preprod` or `prod` databases or frontend production bundles.
4. **CSV Export Safety:** Every CSV download uses shared `csv.ts` with UTF-8 BOM (`\uFEFF`) and prefixes formula-injection triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'` before quoting.
5. **Log & Audit Redaction:** Never log or store `Authorization` headers, JWT tokens, `password`, `password_hash`, or raw `otp` values in application logs or `audit_logs.changes` (replace with `"[REDACTED]"`).
6. **Audit Immutability:** Application PostgreSQL role holds `INSERT`/`SELECT` only on `audit_logs` (`REVOKE UPDATE, DELETE ON audit_logs`).
