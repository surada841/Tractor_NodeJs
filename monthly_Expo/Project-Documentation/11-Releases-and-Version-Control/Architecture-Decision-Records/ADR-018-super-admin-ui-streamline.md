# ADR-018: Streamline Super Admin Businesses Table & Remove Platform Demo Reset Card

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Remove the **Reset Platform Demo Data** (`Reset All Platform Data`) card from `/super-admin/settings` so Platform Settings contains strictly production configuration (Platform Details, Super Admin Razorpay Merchant & Vaartix settings, Subscription Plan pricing, Self-Registration toggle) and Super Admin password update.
  2. Remove the `Customers`, `Bookings`, `Total Income`, and `Total Expenses` columns/metrics from the `/super-admin/businesses` directory table, mobile cards, and its CSV export (`businesses-{YYYY-MM-DD}.csv`), keeping the directory focused on identity (`Business Name`, `Owner Name`, `Mobile`, `Email`), `Subscription` (plan + expiry date), `Status`, and `Actions` (while full customer/booking/income/expense inspection remains inside `/super-admin/businesses/$businessId`).
