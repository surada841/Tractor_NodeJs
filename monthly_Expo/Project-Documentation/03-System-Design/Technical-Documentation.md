# Technical Documentation — Frontend-to-Backend Integration Guide

## 1. Frontend Architecture Analysis (`monthly_Expo/`)
- **Routing (`src/routes/`):** File-based TanStack Router routes compiled into `routeTree.gen.ts`.
  - `/_app` wraps business pages in `AppShell` (`app-shell.tsx`), redirecting unauthenticated or `SUPER_ADMIN` users.
  - `/super-admin` wraps admin pages in `SuperAdminShell` (`super-admin-shell.tsx`), enforcing `SUPER_ADMIN`.
- **Domain & Financial Logic (`src/lib/tractor/`):**
  - `finance.ts` contains pure, unit-tested financial calculations (`finance.test.ts`). **Mirror these exact algorithms in Java** so UI optimistic/local views match backend responses identically.
  - `format.ts` formats INR (`en-IN`), calendar dates (`DD MMM YYYY`), and local `todayISO()`.
- **UI Modals & Receipts (`src/components/tractor/`):**
  - `booking-modals.tsx`: `BookingFormDialog` (supports `manualTotal` override + optional advance), `AddPaymentDialog`, `BulkPaymentDialog` (live allocation preview), `PaymentHistoryDialog`.
  - `receipt-dialog.tsx`: Generates clean printable (`iframe` + `@media print`), binary `.pdf` (`pdf.ts` with QR code & SHA-256 tamper seal), public verification link (`/verify/$transactionId`), and WhatsApp-formatted (`receipts.ts` / Click-to-Chat / Web Share API) receipts for `receipt`, `booking`, `payment`, and `bulk` payloads.
- **API Client (`src/lib/api/`):**
  - `client.ts`: Axios instance with `baseURL = VITE_API_BASE_URL ?? "/api"`, `timeout = 20_000`, `X-Request-Id` UUID header, `Authorization: Bearer <accessToken>` injector, and `401` unauthorized callback (`configureApiClientAuth`).
- **Shared CSV & Client Logging Utilities:**
  - `src/lib/tractor/csv.ts`: Single UTF-8 BOM + RFC-4180 + formula-injection-safe CSV generator used by all Business Owner and Super Admin table exports.
  - `src/lib/error-capture.ts`: Captures unhandled UI/API runtime errors and warning diagnostics for correlation with `X-Request-Id` / backend `traceId` (`POST /api/client-logs` in API mode).

---

## 2. Backend Integration Checklist (Demo -> Live Spring Boot API)
1. Wire React Query / service hooks (`src/lib/api/*.ts`, already aligned with [05-api-contract.md](../02-Engineering-Specification-Pack/05-api-contract.md) & `OpenAPI-Specification.yaml`) to replace local `demo-store.tsx` persistence in API mode.
2. Invoke `configureApiClientAuth(getToken, onUnauthorized)` inside root auth bootstrap so `Authorization: Bearer <accessToken>` and `401` auto-logout execute automatically.
3. Expose `/api/**` from Spring Boot on port `8081` (`dev`) with CORS allowing `http://localhost:8080` (or configure Vite dev server proxy `/api` -> `http://localhost:8081`).
4. Introduce a `VITE_DATA_MODE=demo|api` flag so `useTractorData` / `@tanstack/react-query` hooks call `src/lib/api/*.ts` in `api` mode while keeping `demo-store.tsx` intact for offline demo mode.
5. Ensure `server.ts` / SSR loaders do not read `window.localStorage` during SSR (currently guarded in `useEffect` via `sessionReady`).
6. Configure `.env.example` files as documented in [Initial-Bootstrap-and-Seeding.md](../08-Deployment-and-Operations/Initial-Bootstrap-and-Seeding.md).
