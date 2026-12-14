# ADR-024: Remove Standalone All Receipts Module & Keep QR / WhatsApp Inside Module Receipt Actions

- **Status:** Approved (2026-12-12)
- **Context:** Keeping a separate **All Receipts** module (`/receipts`) in the Tractor Owner sidebar and Load Bookings Actions menu adds extra navigation overhead when owners only inspect, download, verify, or share via WhatsApp directly where they click **Receipt** on existing screens.
- **Decision:**
  1. **Remove Standalone `/receipts` UI Module:** Delete `monthly_Expo/src/routes/_app/receipts.tsx`, remove the **All Receipts** nav entry from `app-shell.tsx`, and remove **All Receipts** header/dropdown triggers from `bookings.tsx`.
  2. **Preserve QR, PDF, Verify & WhatsApp Across All Existing Receipt Triggers:** Retain `TransactionReceipt`, global Transaction IDs (`[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]`), pure-TS QR rendering (`QrCodeSvg`), binary signed `.pdf` receipt downloads (`pdf.ts`), public `/verify/$transactionId` verification, and WhatsApp sharing (`Share Receipt on WhatsApp` / Web Share API) wherever a user clicks **Receipt** or booking receipt actions (`/bookings`, `/dashboard`, `/customers/$customerId` Bookings + Bulk Settlements, `PaymentHistoryDialog`, and Super Admin read-only inspection `/super-admin/businesses/$businessId`).
  3. **Backend Target Preservation:** `V3__secure_receipts.sql` (`transaction_receipts`, `receipt_amendments`, `global_transaction_seq`) and receipt/public-verify REST endpoints remain part of the target backend integrity & PDF/QR API design.
