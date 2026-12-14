# Monitoring and Logging (End-to-End Frontend + Backend)

## 1. End-to-End Correlation (`X-Request-Id` / `traceId`)
Every API call from `monthly_Expo` generates a UUID `X-Request-Id` header in `src/lib/api/client.ts`.  
Spring Boot's `TraceIdFilter` (`OncePerRequestFilter`) reads `X-Request-Id` (or generates one if absent), writes it to SLF4J MDC as `traceId`, echoes `X-Request-Id` on the HTTP response, and embeds `traceId` in every RFC 9457 `ProblemDetail` error body.

---

## 2. Frontend Logging Architecture (`monthly_Expo/src/`)
1. **Structured Error & API Diagnostics (`src/lib/error-capture.ts`, `src/lib/api/client.ts`):**
   - Attaches `X-Request-Id` correlation headers on HTTP requests in API mode (`client.ts`) and captures sanitized boundary/runtime errors via `error-capture.ts`.
2. **Axios Request/Response/Error Logging (`src/lib/api/client.ts`):**
   - Logs request start (`dev` only) and API failures (`warn`/`error`) with `method`, `url`, `status`, `durationMs`, and `traceId`.
3. **SSR & Client Error Capture (`error-capture.ts`, `__root.tsx`, `server.ts`):**
   - Existing `error-capture.ts` preserves full SSR error cause chains; client `window.onerror`, `unhandledrejection`, and React `ErrorBoundary` forward sanitized crash payloads to **`POST /api/client-logs`** (rate-limited, stripped of PII/JWTs).

---

## 3. Backend Logging Architecture (Spring Boot 4.1.x)
1. **Structured Logs:** Enable Spring Boot's native structured JSON logging (`logging.structured.format.console=ecs` or `logstash`) in `preprod` and `prod` (human-readable pattern in `dev`).
2. **Mandatory MDC Fields on Every Log Line:**
   - `traceId`, `userId`, `actorRole`, `businessId`, `clientIp`, `httpMethod`, `requestPath`, `httpStatus`, `durationMs`.
3. **Log Levels & Retention:**
   - `dev`: `com.suradas.tractorexpo=DEBUG`, `spring.jpa.show-sql=true`
   - `test`: `INFO` (enable `DEBUG` on failing suite)
   - `preprod` / `prod`: `INFO`, `spring.jpa.show-sql=false`, PostgreSQL `log_min_duration_statement=500` (slow queries only), 30-day rolling log retention.
4. **Domain Activity Auditing (`audit_logs`):**
   - Business/security events (logins, creates, compact `changes` JSONB old->new edits, deletes, activations, receipt amendments/cancellations, CSV exports) are persisted in PostgreSQL `audit_logs`—separate from ephemeral console/file HTTP logs.

---

## 4. Metrics & Alerts (`/actuator`)
- Expose `health`, `info`, `metrics`.
- Alert thresholds:
  - `5xx` error rate `> 1%` over 5 minutes
  - Spike in `LOGIN_FAILED` or `CLIENT_ERROR` events
  - HikariCP active connections `>= 90%` of `maximum-pool-size`
  - PostgreSQL disk usage `> 80%` and `/actuator/health` non-`UP` for 2 consecutive checks
