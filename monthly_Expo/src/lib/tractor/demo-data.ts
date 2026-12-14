import type {
  AuditLogEntry,
  DemoAccount,
  MasterExpenseCategory,
  MasterLoadType,
  PlatformDemoState,
  PlatformSettings,
  RegisteredBusiness,
  SubscriptionPlan,
  TractorData,
} from "./types";

export const DEMO_OTP_CODE = "";

export const DEMO_ACCOUNTS: DemoAccount[] = [];

export const DEMO_DATA: TractorData = {
  customers: [],
  bookings: [],
  bulkPayments: [],
  expenses: [],
  customLoadTypes: [],
  customExpenseCategories: [],
  customVillages: [],
  transactionReceipts: [],
  settings: {
    businessName: "",
    ownerName: "",
    mobile: "",
    email: "",
    address: "",
    currency: "INR",
  },
};

export const DEMO_BUSINESSES: RegisteredBusiness[] = [];

export const DEFAULT_GLOBAL_LOAD_TYPES: MasterLoadType[] = [];

export const DEFAULT_GLOBAL_EXPENSE_CATEGORIES: MasterExpenseCategory[] = [];

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platformName: "Tractor Expo",
  supportEmail: "",
  supportPhone: "",
  allowSelfRegistration: true,
  defaultCurrency: "INR",
  razorpayKeyId: "",
  razorpayAccountName: "",
  vaartixSenderEmail: "",
  subscriptionPlans: DEFAULT_SUBSCRIPTION_PLANS,
};

export function createDemoData(): TractorData {
  return structuredClone(DEMO_DATA);
}

export function createDemoAuditLogs(): AuditLogEntry[] {
  return [];
}

export function createDemoPlatformState(): PlatformDemoState {
  return {
    businesses: [],
    platformSettings: structuredClone(DEFAULT_PLATFORM_SETTINGS),
    globalLoadTypes: [],
    auditLogs: [],
    globalTransactionSequence: 0,
  };
}

export function createDemoAccounts(): DemoAccount[] {
  return [];
}
