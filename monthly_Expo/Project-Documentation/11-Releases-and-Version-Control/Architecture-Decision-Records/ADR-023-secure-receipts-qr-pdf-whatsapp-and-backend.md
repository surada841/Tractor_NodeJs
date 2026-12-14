# ADR-023: Secure Transaction Receipts, Unique Transaction IDs, QR Verification, PDF & WhatsApp Sharing

- **Status:** Approved (2026-12-12)
- **Context:** Tractor Owners require tamper-evident transaction receipts tied to Load Bookings with globally unique, immutable Transaction IDs, scannable QR verification, downloadable PDF receipts, WhatsApp sharing, an All Receipts history console, and public QR verification backed by documented PostgreSQL 17 and Spring Boot contracts while implementing the interactive frontend portal in `monthly_Expo`.
- **Decision:**
  1. **Target Database Engine & Schema (`V3__secure_receipts.sql` on PostgreSQL 17):**
     - Keep **PostgreSQL 17.x + Flyway** (`ADR-001` / `ADR-002`).
     - Define atomic non-reusable sequence `global_transaction_seq`.
     - Extend `bookings` with `load_number` (per-business atomic sequence `L01`, `L02`, ...) and optional `vehicle_info`.
     - Define immutable `transaction_receipts` (plus `payments.transaction_id` mirror) and `receipt_amendments` referencing `original_transaction_id` so finalized receipts are never overwritten or deleted.
  2. **Unique Transaction ID Format (`[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]`):**
     - Target backend generates Transaction IDs atomically (`GAN20261212L03T000125`); never manually editable, sequence never reused on cancellation.
     - Frontend `monthly_Expo` displays server-provided IDs when connected to the API and maintains the exact deterministic format locally (`demo-store.tsx` global sequence counter) without exposing any edit control.
  3. **QR Verification, PDF Integrity & Public Statuses:**
     - QR encodes verification URL (`/verify/{transactionId}?token={verificationToken}`).
     - Public `/verify/$transactionId` page resolves authoritative server/store values (`VERIFIED`, `MISMATCH DETECTED`, `NOT FOUND`, `CANCELLED`) and distinguishes authentic receipt from confirmed payment (`paymentConfirmed`).
     - Downloadable `.pdf` receipts include the business header, Transaction ID, Receipt Number, load/customer/vehicle/payment details, embedded QR vector graphic, Verification URL, SHA-256 canonical integrity hash, and security notice.
  4. **Frontend-Only Implementation (`monthly_Expo`):**
     - Extended `/bookings` Actions menu (**View Booking**, **View Receipt**, **Download Receipt PDF**, **Share Receipt on WhatsApp**, **Verify Receipt**, **All Receipts**).
     - Added `/receipts` (**All Receipts** page with 4 summary cards, filters, sort, pagination, QR codes, PDF/WhatsApp/Verify/Print actions, immutable amendments & cancellations).
     - Added public `/verify/$transactionId` page (no login required, including PDF tamper-check simulation/verification).
     - Added API service modules (`src/lib/api/receiptService.ts`, updated `bookingService.ts` & `paymentService.ts`) matching `05-API-Documentation/`.

