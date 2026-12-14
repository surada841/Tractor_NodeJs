export type PaymentMode = "CASH" | "UPI" | "BANK";
export type DeliveryStatus = "PENDING" | "COMPLETED";
export type PaymentStatus = "PAID" | "PARTIAL" | "UNPAID";
export type DemoRole = "SUPER_ADMIN" | "BUSINESS_OWNER";
export type BusinessStatus = "ACTIVE" | "INACTIVE";
export type SubscriptionPlanCode = "1M" | "3M" | "6M" | "1Y";
export type SubscriptionStatus = "ACTIVE" | "EXPIRED" | "PENDING";

export type OwnerModuleKey =
  | "dashboard"
  | "bookings"
  | "customers"
  | "expenses"
  | "reports"
  | "master-data"
  | "subscription"
  | "audit-logs"
  | "settings";

export const OWNER_MODULES: Array<{ key: OwnerModuleKey; label: string; to: string }> = [
  { key: "dashboard", label: "Dashboard", to: "/dashboard" },
  { key: "bookings", label: "Load Bookings", to: "/bookings" },
  { key: "customers", label: "Customers", to: "/customers" },
  { key: "expenses", label: "Expenses", to: "/expenses" },
  { key: "reports", label: "Monthly Reports", to: "/reports" },
  { key: "master-data", label: "Master Data", to: "/master-data" },
  { key: "subscription", label: "Subscription", to: "/subscription" },
  { key: "audit-logs", label: "Audit Report", to: "/audit-logs" },
  { key: "settings", label: "Settings", to: "/settings" },
];

export interface DemoAccount {
  id: string;
  name: string;
  role: DemoRole;
  roleLabel: string;
  businessId: string | null;
  status: BusinessStatus;
  mobile: string;
  email: string;
  password: string;
}

export type MaterialType = string;

export interface MasterLoadType {
  id: string;
  name: string;
  businessId: string | null; // null = seeded platform default; non-null = owner custom load type
  isActive: boolean;
}

export type MasterExpenseCategory = MasterLoadType;

export type MasterVillage = MasterLoadType;

export type ExpenseType = string;

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  village: string;
  createdAt: string;
}

export type ReceiptStatus = "FINALIZED" | "CANCELLED";
export type VerificationStatus = "VERIFIED" | "MISMATCH DETECTED" | "NOT FOUND" | "CANCELLED";

export interface ReceiptAmendment {
  id: string;
  originalTransactionId: string;
  amendedByUserId: string;
  amendedByName: string;
  reason: string;
  amendmentDetails?: string;
  createdAt: string;
}

export interface TransactionReceipt {
  id: string;
  businessId: string;
  ownerId: string;
  ownerName: string;
  businessName: string;
  businessMobile: string;
  businessAddress: string;
  bookingId: string;
  paymentId: string | null;
  customerId: string;
  customerName: string;
  customerMobile: string;
  customerVillage: string;
  transactionId: string;
  receiptNumber: string;
  loadNumber: number;
  loadCode: string;
  bookingDate: string;
  transactionDate: string;
  material: string;
  loads: number;
  pricePerLoad: number;
  vehicleInfo?: string;
  totalAmount: number;
  amountPaid: number;
  balanceAmount: number;
  paymentStatus: PaymentStatus;
  paymentMode: PaymentMode | "UNPAID";
  paymentConfirmed: boolean;
  receiptStatus: ReceiptStatus;
  verificationToken: string;
  receiptVerificationUrl: string;
  receiptHash: string;
  digitalSignature: string;
  createdAt: string;
  finalizedAt: string;
  amendments: ReceiptAmendment[];
}

export interface Payment {
  id: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  notes: string;
  source: "booking" | "bulk";
  transactionId?: string;
}

export interface Booking {
  id: string;
  customerId: string;
  loadNumber?: number;
  bookingDate: string;
  material: MaterialType;
  loads: number;
  pricePerLoad: number;
  totalAmount: number;
  deliveryStatus: DeliveryStatus;
  vehicleInfo?: string;
  remarks: string;
  payments: Payment[];
}

export interface PaymentAllocation {
  bookingId: string;
  amount: number;
}

export interface BulkPayment {
  id: string;
  customerId: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  notes: string;
  allocations: PaymentAllocation[];
}

export interface VehicleExpense {
  id: string;
  date: string;
  type: ExpenseType;
  amount: number;
  description: string;
}

export interface BusinessSettings {
  businessName: string;
  ownerName: string;
  mobile: string;
  address: string;
  currency: "INR";
  email: string;
}

export interface TractorData {
  customers: Customer[];
  bookings: Booking[];
  expenses: VehicleExpense[];
  bulkPayments: BulkPayment[];
  settings: BusinessSettings;
  customLoadTypes?: MasterLoadType[];
  customExpenseCategories?: MasterExpenseCategory[];
  customVillages?: MasterVillage[];
  transactionReceipts?: TransactionReceipt[];
}

export interface SubscriptionPlan {
  code: SubscriptionPlanCode;
  label: string;
  durationDays: number;
  amountInr: number;
  isActive: boolean;
}

export interface BusinessSubscription {
  id: string;
  planCode: SubscriptionPlanCode;
  planLabel: string;
  amountInr: number;
  status: SubscriptionStatus;
  startsAt: string;
  expiresAt: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paidAt: string;
}

export interface RegisteredBusiness {
  id: string;
  status: BusinessStatus;
  registeredAt: string;
  ownerUserId: string;
  data: TractorData;
  subscription?: BusinessSubscription;
  subscriptionHistory?: BusinessSubscription[];
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  allowSelfRegistration: boolean;
  defaultCurrency: "INR";
  razorpayKeyId: string;
  razorpayAccountName: string;
  vaartixSenderEmail: string;
  subscriptionPlans: SubscriptionPlan[];
  ownerAllowedModules?: OwnerModuleKey[];
}

export type AuditAction =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGIN_BLOCKED_INACTIVE"
  | "LOGOUT"
  | "REGISTER_OTP_SENT"
  | "REGISTER_VERIFIED"
  | "PASSWORD_CHANGED"
  | "PASSWORD_RESET"
  | "CREATE"
  | "UPDATE"
  | "COMPLETE_DELIVERY"
  | "DELETE"
  | "ACTIVATE"
  | "DEACTIVATE";

export type AuditOutcome = "SUCCESS" | "FAILURE" | "DENIED";

export interface AuditLogChange {
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
}

export interface AuditLogEntry {
  id: string;
  occurredAt: string;
  traceId: string;
  actorUserId: string | null;
  actorName: string;
  actorRole: string;
  targetBusinessId: string | null;
  targetBusinessName: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  summary: string;
  changes?: AuditLogChange[] | Record<string, unknown>;
  ipAddress?: string | null;
  customerName?: string | null;
  customerMobile?: string | null;
  customerVillage?: string | null;
  outcome: AuditOutcome;
  errorCode?: string | null;
}

export interface PlatformDemoState {
  businesses: RegisteredBusiness[];
  platformSettings: PlatformSettings;
  globalLoadTypes?: MasterLoadType[];
  auditLogs?: AuditLogEntry[];
  globalTransactionSequence?: number;
}

export interface MonthlyReport {
  month: string;
  deliveredLoads: number;
  billed: number;
  collected: number;
  expenses: number;
  netProfit: number;
  outstanding: number;
}

export const MATERIAL_TYPES: string[] = [
  "MATTI",
  "KANKAR",
  "SAND",
  "NAGAVALLI SAND",
  "ROCKS",
  "20 MM",
  "40 MM",
  "GK BRICKS",
  "RK BRICKS",
  "BRICKS",
  "OTHER",
];

export const EXPENSE_TYPES: ExpenseType[] = [
  "DIESEL",
  "REPAIR",
  "DRIVER_SALARY",
  "MAINTENANCE",
  "SPARE_PARTS",
  "OTHER",
];

export const PAYMENT_MODES: PaymentMode[] = ["CASH", "UPI", "BANK"];
