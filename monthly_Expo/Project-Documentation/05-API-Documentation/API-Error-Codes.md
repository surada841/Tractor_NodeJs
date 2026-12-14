# API Error Codes (RFC 9457 `ProblemDetail`)

All error responses return `Content-Type: application/problem+json` with a `traceId` correlation field.

| HTTP Status | `type` Slug | When Returned | Example `detail` |
| :--- | :--- | :--- | :--- |
| `400` | `bad-request` | Malformed JSON, invalid enum, missing `month` format | `"Invalid month format. Expected YYYY-MM."` |
| `401` | `unauthorized` | Invalid email/password credentials, missing/expired JWT | `"Invalid credentials."` |
| `403` | `forbidden` | Account/business `INACTIVE` or subscription expired, role mismatch, module disabled, self-registration disabled | `"User deactivated"` / `"Business self-registration is currently disabled."` |
| `404` | `not-found` | Entity ID / Transaction ID missing or belongs to another `businessId` | `"Transaction receipt not found."` |
| `409` | `conflict` | Duplicate mobile/email, deleting customer with bookings, mutating/deleting finalized receipt | `"Cannot delete a customer with existing load bookings."` |
| `422` | `business-rule-violation` | Overpayment, bulk > outstanding, `totalAmount < paidAmount`, negative/zero amount, invalid/expired OTP | `"Payment cannot exceed the booking's remaining balance."` |
| `429` | `rate-limited` | Excessive OTP, login, or public verification attempts | `"Too many verification attempts. Try again later."` |
| `503` | `service-unavailable` | Vaartix OTP or upstream Razorpay API unreachable | `"Email verification service temporarily unavailable."` |
| `500` | `internal-error` | Unhandled server exception (`traceId` logged; stacktrace never exposed in `preprod`/`prod`) | `"An unexpected error occurred. Reference traceId."` |
