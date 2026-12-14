# Business Owner Manual

## 1. Getting Started & Dashboard (`/dashboard`)
- Sign in on `/login` with your registered **Email** and password, register via Email OTP (which automatically grants **1 month / 30 days of free access**), or use **Forgot Password** (Email OTP recovery).
- Your Dashboard displays your active **Plan & Remaining Days Card** (showing how many days remain and the **Last Plan Date** before automatic account deactivation) alongside Total Billed, Collected, Receivables, Expenses, Net Profit, Pending Deliveries, Total Loads, and a 6-month Income vs. Expense chart.

## 2. Managing Customers (`/customers`)
- Click **Add Customer** with Name, 10-digit Mobile, and Village/Site.
- Click a customer's name to open their **Customer Ledger** (`/customers/$customerId`) showing total billed, paid, remaining balance, bookings, and bulk settlements.
- Use **Outstanding Only** filter to follow up on pending collections.

## 3. Recording Load Bookings & Deliveries (`/bookings`)
- Click **New Booking**, select Customer, Date, Material (`SAND`, `MATTI`, `20 MM`, etc.), Loads, Price/Load (auto-calculates Total unless overridden), Delivery Status, and optional **Advance Payment**.
- Once a tractor delivers the load, click **Complete Delivery** to mark it `Completed`.

## 4. Recording Payments & Bulk Settlements
- **Single Payment:** Click **Add Payment** on any `UNPAID` or `PARTIAL` booking (`CASH`, `UPI`, or `BANK`).
- **Bulk Payment:** Click **Bulk Pay** on a specific customer row in `/customers` or inside `/customers/$customerId` to settle only that customer cleanly (no other customers shown), or click global **Bulk Pay** on `/dashboard` / `/bookings` to pick a customer with balance due. The system automatically clears oldest `UNPAID` bookings first, followed by `PARTIAL` bookings, and generates a breakdown receipt with QR and WhatsApp sharing.
- Open any booking's **Actions** menu to **View Booking**, **View Receipt**, **Download Receipt PDF**, **Share Receipt on WhatsApp**, or **Verify Receipt** (`/verify/{transactionId}`). Clicking **Receipt** from Load Bookings, Dashboard, Customer Ledger, Payment History, or Bulk Settlements opens the clean receipt dialog with QR verification (scannable code + Transaction ID), `.pdf` download, and WhatsApp sharing. Every finalized transaction automatically receives a globally unique Transaction ID (`[OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]`).

## 5. Expenses, Master Data, Subscriptions, Full CSV & Audit Logs
- `/expenses`: Log Diesel, Repair, Driver Salary, Maintenance, Spare Parts, Other, or custom Expense Categories added in `/master-data`, and export filtered expense CSVs.
- `/bookings`, `/customers`, `/customers/$customerId`: Use **Export CSV** on any filtered view to download Excel-ready UTF-8 CSV files.
- `/master-data`: Add, activate/deactivate, or remove custom **Load Types (Materials)** and custom **Expense Categories** alongside seeded defaults; added load types appear immediately in **New Load Booking -> Material** and added expense categories appear immediately in **Add Expense -> Category** and filters.
- `/subscription`: Choose a **1 Month, 3 Months, 6 Months, or 1 Year** plan and pay via **Razorpay** directly to the platform Super Admin account. Plans activate immediately from the **subscribed date**; if you subscribe to a new plan before your current plan expires, your remaining active days are automatically added to the new plan's duration (`newPlanDays + remainingDays`). You can also view **Platform Support Contact** (`platformName`, `supportEmail`, `supportPhone`) for technical help or manual subscription assistance.
- `/reports`: Choose a month (`YYYY-MM`) to review delivered loads, billed vs. collected cash, expenses, net profit, and export CSV.
- `/audit-logs`: Open **Audit Report** to inspect your business's chronological login timestamps and every CRUD action (Customer, Load Booking, Payment, Expense, Master Data, Settings) with field change details and CSV export.
- `/settings`: View your registered Business Profile (only **Business Mobile** can be updated after registration), view **Platform Support & Help** (`platformName`, `supportEmail`, `supportPhone`), change your password (with old password + Vaartix Email OTP), or click **Download All Data (CSV)** to export your entire business dataset in one click.
