# ADR-030: Include Customer Details & Amount Paid in Receipt QR Code

- **Date:** 2026-12-13
- **Status:** Approved

## Context
The product owner requested that scanning a receipt QR code immediately displays the customer's **name**, **phone number**, and **amount paid** directly, alongside the Transaction ID and verification link.

## Decision
Encode a concise, human-readable ASCII multi-line payload into every receipt QR code across both frontend (`buildReceiptQrPayload`) and backend (`ReceiptService.buildQrPayload`):
```text
Name: <customerName>
Amount Paid: Rs. <amountPaid>
Mobile: <customerMobile>
```
Using ASCII `Rs.` ensures full compatibility across byte-mode QR scanners and the zero-dependency frontend QR encoder (`src/lib/tractor/qr.ts`).

## Consequences
- Any standard camera/QR scanner immediately displays Customer Name, Phone Number, Amount Paid, Transaction ID, and the authoritative Verification URL.
- Public receipt verification (`/verify/{transactionId}`) continues to retrieve authoritative server-side values from PostgreSQL.
