# ADR-022: Separate Super Admin Support vs. Razorpay/OTP Settings & Owner Support Contact

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Split Global SaaS Configuration in `/super-admin/settings` into two independently saved forms:
     - **Platform & Support Details** (`platformName`, `supportEmail`, `supportPhone`, `allowSelfRegistration`) saved via its own **Save Platform & Support Details** button without modifying Razorpay/Vaartix/Plan settings.
     - **Super Admin Razorpay Merchant & Vaartix Email OTP** (`razorpayKeyId`, `razorpayAccountName`, `vaartixSenderEmail`, `subscriptionPlans`) saved via its own **Save Payment & OTP Settings** button.
  2. Surface the saved `platformName`, `supportEmail`, and `supportPhone` to Tractor Owners across `/subscription` (manual subscription / billing assistance), `/settings` (Platform Support & Help card), and `/login` (public support footer for locked/deactivated owners) backed by `GET /api/platform/support`.
