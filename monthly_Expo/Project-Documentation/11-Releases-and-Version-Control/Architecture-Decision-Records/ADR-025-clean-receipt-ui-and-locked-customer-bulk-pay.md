# ADR-025: Clean Receipt Dialog UI & Single-Customer Locked Bulk Pay Modal

- **Status:** Approved (2026-12-12)
- **Context:**
  1. Displaying raw SHA-256 hashes, full verification URLs, and long tamper-seal statements inside the Receipt dialog cluttered the visual receipt preview; owners prefer seeing the clean QR code + Transaction ID with Print/PDF/WhatsApp/Verify buttons (while `.pdf` files and `/verify/$transactionId` retain full cryptographic verification metadata).
  2. Clicking **Bulk Pay** on a specific customer inside **Customers** (`/customers`) or **Customer Ledger** (`/customers/$customerId`) previously opened a global customer `<Select>` listing other customers' names and balances.
- **Decision:**
  1. **Clean Receipt UI (`receipt-dialog.tsx` & `styles.css`):** Remove the dialog description subtitle, `"Digital Verification & Tamper Seal"` / `"Verify URL"` / `"SHA-256 Hash"` / digital-signature paragraph, header `RCP-*` / `FINALIZED` badges, and `Pending` / `Partial` status badges from the dialog preview; use an isolated hidden print `iframe` + `@media print` rules so receipt printing never outputs a blank sheet, and arrange the header, totals summary, and QR block in a crisp print-ready layout (retaining `.pdf` metadata, Verify link, and WhatsApp share).
  2. **Customer-Locked Bulk Pay (`booking-modals.tsx`):** When `BulkPaymentDialog` receives `defaultCustomerId`, render only that selected customer's name and balance in a read-only summary card (hide the multi-customer selector). Keep the customer dropdown strictly for global **Bulk Pay** launched from `/dashboard` or `/bookings`.
