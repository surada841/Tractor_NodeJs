# Tractor Management frontend

Build the supplied vehicle and tractor operations brief as a usable, responsive app, keeping the requested demo data separate from any future production API.

## What the app will include
- A demo sign-in plus a dashboard with income, expense, profit, receivable, monthly comparison, and recent activity views.
- Customer records and individual ledgers; load bookings with delivery status, payment history, and oldest-first bulk payment allocation.
- Vehicle expenses, month-based reports with print/export, and business settings.
- Responsive navigation, validated forms, searchable/filterable lists, confirmations, and clear success/error feedback.

## Technical approach
- Use the existing TanStack Start routes and design tokens, with focused shared UI and typed domain utilities.
- Keep demo business data in local storage as the brief requires; put production API access behind a centralized Axios client and separate service modules, configured by `VITE_API_BASE_URL`.
- Add focused tests for financial calculations and bulk allocation, then verify the main demo workflows and mobile layout.
- Sign-in/profile handling will follow the answer to the open profile-details question; no real backend or production authentication will be added to this frontend-only scope.
