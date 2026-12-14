# Security Audit Checklist (Pre-Production & Production Gate)

- [ ] `SPRING_PROFILES_ACTIVE=prod` disables Swagger UI (`springdoc.swagger-ui.enabled=false`) and JDWP remote debugging.
- [ ] `server.error.include-stacktrace=never` in `preprod` and `prod`.
- [ ] No hardcoded JWT secrets, Vaartix keys, Razorpay secrets, receipt private keys, or demo passwords in `application*.yml` or git history.
- [ ] Every Business Owner repository query filters by `businessId` from `SecurityContext` (+ PostgreSQL RLS policies if Decision #6 confirmed).
- [ ] Cross-tenant integration tests verify `404`/`403` when Owner A requests Owner B's `customerId`, `bookingId`, `transactionId`, `receiptPdf`, or `expenseId`.
- [ ] Inactive owner, deactivated business, and expired subscription (`expires_at < today`) all fail login and active token requests with `403` `"User deactivated"`.
- [ ] `POST /api/auth/register` returns `403` when `allowSelfRegistration = false`.
- [ ] `POST /api/webhooks/razorpay` and `POST /api/subscriptions/verify` reject requests with missing or invalid HMAC-SHA256 Razorpay signatures.
- [ ] `transaction_receipts` and `audit_logs` revoke destructive `UPDATE`/`DELETE` on financial/audit columns (`REVOKE UPDATE, DELETE`); `global_transaction_seq` never reuses cancelled numbers.
- [ ] `GET /api/public/verify/**` and `POST /api/public/verify/**` enforce IP rate-limiting, use >= 128-bit verification tokens, and ignore client-supplied monetary fields.
- [ ] CORS `allowedOrigins` restricted strictly to exact staging/production frontend URLs.
- [ ] OTP endpoint rate-limited and capped at 5 verification attempts (`expires_at` 10 minutes).
- [ ] `audit_logs` records failed logins (`REQUIRES_NEW`) and redacts all passwords/tokens/OTPs from `changes`.
- [ ] All CSV exports neutralize Excel formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
