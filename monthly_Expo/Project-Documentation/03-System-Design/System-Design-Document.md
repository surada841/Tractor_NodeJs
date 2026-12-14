# System Design Document (SDD)

## 1. Architectural Style
Tractor Expo uses a **modular monolith** backend architecture (Java 25 + Spring Boot 4.1.x) paired with a decoupled **TanStack Start / React 19 SPA+SSR & Capacitor Android APK frontend** (`monthly_Expo/`), backed by **PostgreSQL 17** with shared-database, row-level tenant isolation (`business_id`).

> **Note on Workspace State:** Currently only the frontend (`monthly_Expo/`) is active and verified against `demo-store.tsx`. A pre-existing `backend/` folder at the repository root contains empty 0-byte skeleton files retained untouched until explicit backend implementation approval.

---

## 2. Logical Layers & Module Boundaries (Target Backend Package Layout)
```text
com.suradas.tractorexpo
├── config/          # SecurityFilterChain, CORS, OpenAPI, Jackson, Clock/UTC, Scheduler
├── security/        # JwtService, JwtAuthFilter, TenantContext, PrincipalUser, RlsContextAspect
├── common/          # GlobalExceptionHandler (ProblemDetail), BaseEntity, TraceIdFilter, AuditService, ClientLogController
├── auth/            # AuthController, AuthService, OtpProvider interface (VaartixOtpProvider), RegistrationVerification
├── masterdata/      # MasterLoadType, MasterExpenseCategory (isolated tenant/global lookup)
├── business/        # Customer, Booking, Payment, BulkAllocationService, Expense, Report, BusinessSettings, AuditLogController
├── receipts/        # TransactionIdGenerator, ReceiptService, ReceiptCryptoService, ReceiptPdfService, QrCodeService, ReceiptController, PublicVerifyController
├── subscription/    # PaymentGateway interface (RazorpayGateway), SubscriptionService, SubscriptionExpiryJob, WebhookController
└── superadmin/      # SuperAdminController, BusinessDirectoryService, ModuleAccessService, PlatformSettings, SuperAdminAuditController
```

---

## 3. SOLID, Open/Closed Principle (OCP) & Extensibility Rules
1. **Single Responsibility & Layered Separation:** Controllers handle HTTP/DTO validation only; Services own domain rules & `@Transactional` boundaries; Repositories handle PostgreSQL/JPA persistence. Cross-module communication flows through Spring service interfaces, never cross-module repository coupling.
2. **Open/Closed Extension Points:** Core external/variable behaviors are isolated behind interfaces so new providers/channels require zero edits to core booking/payment workflows:
   - `OtpProvider` -> `VaartixOtpProvider` (email OTP), future SMS/WhatsApp OTP adapters.
   - `PaymentGateway` -> `RazorpayGateway` (checkout order + HMAC verification), future gateway adapters.
   - `ReceiptSigner` & `ReceiptPdfRenderer` -> Pluggable canonical SHA-256 + PKCS#7 CMS signer and PDF generator.
   - `CsvExporter` (`src/lib/tractor/csv.ts`) -> Shared RFC-4180/formula-safe exporter reused across every table.
3. **Existing Module Protection:** Adding a new module (e.g., `receipts` verification or `masterdata`) uses additive Flyway migrations (`V3__...`) and domain event / service hooks rather than rewriting stable ledger calculations (`finance.ts` / `BulkAllocationService`), and must pass full Vitest / JUnit regression suites.

---

## 4. Key Design Patterns
- **Stateless Request Context:** `JwtAuthFilter` populates `SecurityContext` + `TenantContext(userId, role, businessId)` per request and clears `ThreadLocal` in `finally`.
- **Immutable Audit Trail (`AuditService`):** Captures `actor_user_id`, `target_business_id`, compact `changes` JSONB field diffs, and `traceId` (`UUID`) into `audit_logs` (using `Propagation.REQUIRES_NEW` for security/failure events so rollbacks never drop audit records).
- **Transactional Ledger & Receipt Engine:** `BulkAllocationService` and `ReceiptService` lock open bookings (`SELECT ... FOR UPDATE`), allocate payments atomically, draw strictly monotonic IDs from PostgreSQL `global_transaction_seq`, and persist immutable `transaction_receipts`.
- **Adapter Pattern on Frontend:** `monthly_Expo` keeps `demo-store.tsx` isolated from `src/lib/api/` so `VITE_DATA_MODE=demo|api` can switch cleanly without rewriting UI components.

---

## 5. Visual Architecture Diagrams
- [System-Architecture.png](./System-Architecture.png)
- [Component-Diagram.png](./Component-Diagram.png)
- [Deployment-Architecture.png](./Deployment-Architecture.png)
- [Data-Flow-Diagram.png](./Data-Flow-Diagram.png)
