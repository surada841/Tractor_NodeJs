# Test Strategy — Tractor Expo

## 1. Testing Pyramid
1. **Frontend Unit, State & Routing Tests (`monthly_Expo`, Vitest `4.1.12` — 9 files / 43+ tests):**
   - `src/test/finance.test.ts`: financial calculations, bulk FIFO allocation priority, monthly cash-date report math.
   - `src/test/secure-receipts.test.tsx`: `[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]` formatting, global sequence monotonicity across owners & cancellations, QR matrix uniqueness, PDF binary generation + tamper detection (`1,000 -> 2,000` -> `MISMATCH DETECTED`), WhatsApp URL preparation, immutable amendments, and public verification.
   - `src/test/module-access.test.tsx`: role-wide `ownerAllowedModules` gating & route protection.
   - `src/test/subscription-expiry.test.tsx`: 1-month free trial provisioning, carryover renewal math, automatic expiry deactivation.
   - `src/test/unified-login.test.tsx`: unified email login for `Surada Ganesh` & owners, locked profile settings + mobile edit.
   - `src/test/platform-support.test.tsx`: independent Platform Support vs Razorpay/Vaartix saves & owner visibility.
   - `src/test/audit-report.test.tsx`: login/CRUD audit recording & Super Admin owner filters.
   - `src/test/master-data.test.tsx`: dynamic Load Types & Expense Categories sync to Bookings & Expenses.
   - `src/test/app-routing.test.tsx`: active owner, public (`/login`, `/verify/$transactionId`), and Super Admin routes + removed legacy routes blocked (including `/receipts` per `ADR-024`).
2. **Backend Unit Tests *(Target Phase 3 — JUnit 5 + Mockito)*:**
   - Allocation engine, `TransactionIdGenerator`, `ReceiptCryptoService` canonical SHA-256 + PKCS#7 verification, mobile/email validation, subscription carryover.
3. **Backend Integration Tests *(Target Phase 3 — Spring Boot Test + Testcontainers `postgres:17-alpine`)*:**
   - Full Flyway (`V1__init.sql`, `V2__seed_platform_defaults.sql`, `V3__secure_receipts.sql`) execution + Hibernate `ddl-auto: validate`.
   - Concurrent `global_transaction_seq` load tests, MockMvc/`RestTestClient` RBAC & cross-tenant isolation tests, Razorpay HMAC webhook idempotency.
4. **End-to-End & Release Verification:**
   - `npx tsc --noEmit`, `npm test`, `npm run build`, `npm run build:apk`, plus `dev -> test -> preprod` smoke suite & OWASP security gate.

---

## 2. Requirements-to-Acceptance-to-Test Traceability Matrix

| Requirement Group | Acceptance Criteria | Automated Test Verification *(Current FE / Target BE)* |
| :--- | :--- | :--- |
| `FR-AUTH-*` | `AC-01`, `AC-02`, `AC-08` | FE: `unified-login.test.tsx`, `subscription-expiry.test.tsx` / BE Target: AuthController Testcontainers suite |
| `FR-BOOK-*`, `FR-PAY-*` | `AC-03`, `AC-04`, `AC-05`, `AC-06` | FE: `finance.test.ts` / BE Target: `BulkAllocationService` concurrency test |
| `FR-RCP-01..07` | `AC-15`, `AC-16`, `AC-17`, `AC-18` | FE: `secure-receipts.test.tsx`, `app-routing.test.tsx` / BE Target: `ReceiptService` concurrency + tamper integration test |
| `FR-SA-*` (Subscriptions, Modules, Master Data) | `AC-09`, `AC-14` | FE: `module-access.test.tsx`, `subscription-expiry.test.tsx`, `master-data.test.tsx`, `platform-support.test.tsx` |
| `FR-CSV-*`, `FR-AUD-*` | `AC-07`, `AC-10`, `AC-11`, `AC-12`, `AC-13` | FE: `audit-report.test.tsx` / BE Target: Tenant-isolation & immutable `audit_logs` integration tests |

---

## 3. QA Artifacts in This Folder
- [Test-Plan.xlsx](./Test-Plan.xlsx)
- [Functional-Test-Cases.xlsx](./Functional-Test-Cases.xlsx)
- [Integration-Test-Cases.xlsx](./Integration-Test-Cases.xlsx)
- [API-Test-Cases.xlsx](./API-Test-Cases.xlsx)
- [Security-Test-Cases.xlsx](./Security-Test-Cases.xlsx)
- [Performance-Test-Cases.xlsx](./Performance-Test-Cases.xlsx)
- [Bug-Reports.xlsx](./Bug-Reports.xlsx)
- [Test-Execution-Report.docx](./Test-Execution-Report.docx)
