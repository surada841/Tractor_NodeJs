# ADR-026: Clean Public Receipt Verification UI (`/verify/$transactionId`)

- **Status:** Approved (2026-12-12)
- **Context:** Following the receipt UI cleanup in `ADR-025`, displaying raw `SHA-256 Hash` / `Signature Seal` strings under `"Cryptographic Integrity Seal"` beside the QR code and the multi-line helper description under `"Verify Downloaded PDF Digital Signature"` on the public `/verify/$transactionId` screen added unnecessary technical text for end users.
- **Decision:**
  1. Remove the `"Cryptographic Integrity Seal"` text block (`SHA-256 Hash` and `Signature Seal`) from `src/routes/verify.$transactionId.tsx` and keep the QR code + Transaction ID block centered cleanly.
  2. Remove the explanatory `<CardDescription>` (`"Upload a downloaded receipt PDF to verify that its amounts and seal have not been modified..."`) inside the **Verify Downloaded PDF Digital Signature** card while preserving the PDF upload & cryptographic tamper verification functionality (`verifyPdfIntegrityAgainstReceipt`), server-side verification statuses (`VERIFIED`, `MISMATCH DETECTED`, `NOT FOUND`, `CANCELLED`), and authoritative `.pdf` metadata.
