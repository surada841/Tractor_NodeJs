# User Stories

## Business Owner Stories
- **US-01:** As a **Tractor Business Owner**, I want to register my business with my name, business name, email, 10-digit mobile number, and verify via Vaartix Email OTP so I can start recording loads with an automatic 1-month free trial immediately.
- **US-02:** As a **Business Owner**, I want to log in and see my Dashboard KPIs (`Collected`, `Receivables`, `Expenses`, `Net Profit`, `Pending Deliveries`) so I know my cash position at a glance.
- **US-03:** As a **Business Owner**, I want to create a load booking with material, loads, price/load, and an optional advance payment in one dialog so I don't enter two records at the site.
- **US-04:** As a **Business Owner**, I want to mark a pending booking as `Completed` with one click when the tractor finishes delivery.
- **US-05:** As a **Business Owner**, I want to enter a single lump-sum bulk payment from a customer and have the system automatically settle their oldest `UNPAID` bookings first, then `PARTIAL` bookings, so my ledger stays accurate.
- **US-06:** As a **Business Owner**, I want every finalized payment/booking transaction to get an immutable global Transaction ID, scannable QR code, and downloadable signed PDF receipt so I can share authentic receipts with customers via WhatsApp or print.
- **US-07:** As a **Business Owner**, I want to log diesel, repair, driver salary, maintenance, and spare-parts expenses and view a monthly P&L CSV report.
- **US-14:** As a **Business Owner**, I want to manage custom **Load Types (Materials)** and **Expense Categories** in `/master-data` alongside system defaults so new categories appear immediately in Load Bookings and Expenses selectors.
- **US-15:** As a **Business Owner**, I want QR codes, `.pdf` downloads, WhatsApp sharing, and Verify links built directly into every **Receipt** action across Load Bookings (`View Receipt`, `Download Receipt PDF`, `Share Receipt on WhatsApp`, `Verify Receipt`), Dashboard, Customer Ledger, and Bulk Settlements so I don't need a separate All Receipts page (`ADR-024`).
- **US-16:** As a **Business Owner**, I want finalized receipts to remain immutable (preserving cancelled receipts and sequences) so customer records cannot be silently tampered with.

## Customer / Public Verifier Stories
- **US-17:** As a **Customer or Verifier**, I want to scan a receipt QR code to open `/verify/{transactionId}` without logging in and confirm the original transaction amount, payment confirmation status, and `VERIFIED` / `MISMATCH DETECTED` / `NOT FOUND` / `CANCELLED` state.

## Super Admin Stories
- **US-08:** As a **Super Admin**, I want a platform dashboard showing total active/inactive businesses, total collected income, expenses, and registration growth across tenants.
- **US-09:** As a **Super Admin**, I want to inspect any business's customers, bookings, payments, expenses, and monthly reports in read-only mode to resolve support issues.
- **US-10:** As a **Super Admin**, I want to deactivate a non-paying or suspended business (or owner account) without deleting historical data, and reset forgotten owner passwords.
- **US-11:** As a **Super Admin**, I want to toggle `allowSelfRegistration` in Platform Settings when onboarding is restricted to invite-only.
- **US-12:** As a **Business Owner or Super Admin**, I want an **Export CSV** button on every operational table (Bookings, Customers, Customer Ledger, Expenses, Businesses, Audit Logs, Reports, and Owner Settings All-Data backup) so I can download filtered records cleanly in Excel.
- **US-13:** As a **Business Owner or Super Admin**, I want an immutable **Audit Trail** showing exactly who logged into which owner/business, who edited what from old value to new value, and correlated frontend/backend logs for troubleshooting.
