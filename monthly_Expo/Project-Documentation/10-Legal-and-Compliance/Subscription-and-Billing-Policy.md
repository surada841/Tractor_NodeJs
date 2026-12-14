# Subscription and Billing Policy

1. **Model:** Per-business SaaS subscription (`1 Month`, `3 Months`, `6 Months`, and `1 Year` cycles in INR via Razorpay settling to Super Admin's merchant account).
2. **Onboarding & 1-Month Free Access:** Newly registered Tractor Owner businesses automatically receive a **1-month (`30`-day) free active subscription (`₹0`)** upon registration (`ACTIVE` after OTP verification for self-registration, or immediately when provisioned by Super Admin with default free trial). After the 30-day period expires (`expiresAt < today`), the account and business automatically deactivate (`INACTIVE`) until renewed via Razorpay or extended by Super Admin.
3. **Non-Payment Handling:** Overdue accounts may be switched to `INACTIVE` by Super Admin, blocking workspace login while keeping all historical customer/booking data intact for reactivation.
4. **Upgrades & Future Plans:** Multi-tractor fleet and automated SMS/WhatsApp add-ons (v2.0+) will be billed transparently per plan tier.
