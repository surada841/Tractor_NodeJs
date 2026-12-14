import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import {
  extractApiError,
  fetchPublicSupport,
  getStoredToken,
  initLiveApiAuth,
  isLiveApiMode,
  liveFetchMe,
  liveFetchOwnerWorkspace,
  liveFetchSuperAdminWorkspace,
  setStoredToken,
  type LiveUserDto,
} from "@/lib/api/live-sync";
import { apiDelete, apiPost, apiPut } from "@/lib/api/client";

import {
  createDemoAccounts,
  createDemoAuditLogs,
  createDemoPlatformState,
  DEFAULT_GLOBAL_EXPENSE_CATEGORIES,
  DEFAULT_GLOBAL_LOAD_TYPES,
  DEFAULT_PLATFORM_SETTINGS,
  DEMO_OTP_CODE,
} from "./demo-data";
import { calculateBulkAllocation, getPaidAmount, getRemainingAmount } from "./finance";
import { daysRemainingUntil, todayISO } from "./format";
import {
  buildImmutableTransactionReceipt,
  computeCanonicalReceiptHash,
  hydrateReceiptsAndSequences,
} from "./receipts";
import {
  OWNER_MODULES,
  type AuditAction,
  type AuditLogEntry,
  type AuditOutcome,
  type Booking,
  type BulkPayment,
  type BusinessSettings,
  type BusinessStatus,
  type BusinessSubscription,
  type Customer,
  type DemoAccount,
  type DemoRole,
  type MasterExpenseCategory,
  type MasterLoadType,
  type MasterVillage,
  type OwnerModuleKey,
  type Payment,
  type PaymentMode,
  type PlatformDemoState,
  type PlatformSettings,
  type ReceiptAmendment,
  type RegisteredBusiness,
  type SubscriptionPlanCode,
  type TractorData,
  type TransactionReceipt,
  type VehicleExpense,
  type VerificationStatus,
} from "./types";

export function getAllowedOwnerModules(
  platformSettings: PlatformSettings | null | undefined,
): OwnerModuleKey[] {
  return platformSettings?.ownerAllowedModules ?? OWNER_MODULES.map((m) => m.key);
}

const PLATFORM_KEY = "tractor-platform-demo-v3";
const SESSION_KEY = "tractor-demo-session-v3";
const ACCOUNTS_KEY = "tractor-demo-accounts-v3";

export interface DemoSession {
  id: string;
  name: string;
  mobile: string;
  email: string;
  role: DemoRole;
  roleLabel: string;
  businessId: string | null;
}

interface PendingOtpSession {
  verificationId: string;
  purpose: "REGISTER" | "FORGOT_PASSWORD" | "CHANGE_PASSWORD";
  email: string;
  userId?: string;
  account?: DemoAccount;
  business?: RegisteredBusiness;
}

export interface SaveCustomerInput {
  id?: string;
  name: string;
  mobile: string;
  village: string;
}

export interface SaveBookingInput {
  id?: string;
  customerId: string;
  bookingDate: string;
  material: Booking["material"];
  loads: number;
  pricePerLoad: number;
  totalAmount: number;
  deliveryStatus: Booking["deliveryStatus"];
  vehicleInfo?: string;
  remarks: string;
  initialPayment?: {
    amount: number;
    mode: PaymentMode;
    notes: string;
  };
}

export interface AddPaymentInput {
  bookingId: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  notes: string;
}

export interface AddBulkPaymentInput {
  customerId: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  notes: string;
}

export interface SaveExpenseInput {
  id?: string;
  date: string;
  type: VehicleExpense["type"];
  amount: number;
  description: string;
}

export interface SuperAdminCreateOwnerInput {
  fullName: string;
  businessName: string;
  email: string;
  mobile: string;
  password: string;
  planCode?: SubscriptionPlanCode;
  freeTrial?: boolean;
}

interface DemoStoreValue {
  data: TractorData;
  activeBusiness: RegisteredBusiness | null;
  businesses: RegisteredBusiness[];
  platformSettings: PlatformSettings;
  globalLoadTypes: MasterLoadType[];
  businessLoadTypes: MasterLoadType[];
  activeLoadTypeNames: string[];
  defaultExpenseCategories: MasterExpenseCategory[];
  businessExpenseCategories: MasterExpenseCategory[];
  activeExpenseCategoryNames: string[];
  businessVillages: MasterVillage[];
  activeVillageNames: string[];
  auditLogs: AuditLogEntry[];
  ready: boolean;
  accounts: DemoAccount[];
  session: DemoSession | null;
  sessionReady: boolean;
  setSession: (session: DemoSession) => void;
  clearSession: () => void;
  applyLiveLogin: (user: LiveUserDto) => Promise<DemoSession>;
  refreshLiveWorkspace: () => Promise<void>;
  loginWithCredentials: (identifier: string, password: string) => DemoSession;
  loginAsDemoAccount: (accountId: string) => DemoSession;
  registerDemoAccount: (input: {
    fullName: string;
    businessName?: string;
    mobile: string;
    email: string;
    password: string;
  }) => { verificationId: string; demoOtp: string; provider: string };
  verifyDemoOtp: (verificationId: string, otp: string) => DemoSession;
  requestForgotPasswordOtp: (email: string) => {
    verificationId: string;
    demoOtp: string;
    email: string;
    provider: string;
  };
  resetPasswordWithOtp: (verificationId: string, otp: string, newPassword: string) => void;
  requestChangePasswordOtp: () => {
    verificationId: string;
    demoOtp: string;
    email: string;
    provider: string;
  };
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string,
    otpInput?: { verificationId: string; otp: string },
  ) => void;
  createOwnerBySuperAdmin: (input: SuperAdminCreateOwnerInput) => DemoAccount;
  setBusinessStatus: (businessId: string, status: BusinessStatus) => void;
  updateOwnerRoleModules: (allowedModules: OwnerModuleKey[]) => void;
  setUserStatus: (userId: string, status: BusinessStatus) => void;
  adminResetUserPassword: (userId: string, newPassword: string) => void;
  updatePlatformSettings: (settings: PlatformSettings) => void;
  saveMasterLoadType: (input: { id?: string; name: string; isActive?: boolean }) => MasterLoadType;
  toggleMasterLoadType: (id: string) => void;
  deleteMasterLoadType: (id: string) => void;
  saveMasterExpenseCategory: (input: {
    id?: string;
    name: string;
    isActive?: boolean;
  }) => MasterExpenseCategory;
  toggleMasterExpenseCategory: (id: string) => void;
  deleteMasterExpenseCategory: (id: string) => void;
  saveMasterVillage: (input: {
    id?: string;
    name: string;
    isActive?: boolean;
  }) => MasterVillage;
  toggleMasterVillage: (id: string) => void;
  deleteMasterVillage: (id: string) => void;
  purchaseSubscription: (input: {
    planCode: SubscriptionPlanCode;
    razorpayOrderId: string;
    razorpayPaymentId: string;
  }) => BusinessSubscription;
  adminChangeSubscriptionPlan: (input: {
    businessId: string;
    planCode: SubscriptionPlanCode;
    expiresAt?: string;
  }) => BusinessSubscription;
  adminExtendSubscription: (input: {
    businessId: string;
    addDays?: number;
    expiresAt?: string;
  }) => BusinessSubscription;
  runSubscriptionExpirySweep: () => number;
  saveCustomer: (input: SaveCustomerInput) => Customer;
  deleteCustomer: (customerId: string) => void;
  saveBooking: (input: SaveBookingInput) => Booking;
  deleteBooking: (bookingId: string) => void;
  completeDelivery: (bookingId: string) => void;
  addBookingPayment: (input: AddPaymentInput) => Payment;
  addBulkPayment: (input: AddBulkPaymentInput) => BulkPayment;
  receipts: TransactionReceipt[];
  issueBookingReceipt: (bookingId: string) => TransactionReceipt;
  getLatestReceiptForBooking: (bookingId: string) => TransactionReceipt | undefined;
  addReceiptAmendment: (transactionId: string, reason: string, details?: string) => ReceiptAmendment;
  cancelTransactionReceipt: (transactionId: string, reason?: string) => TransactionReceipt;
  verifyReceiptPublic: (
    identifier: string,
    token?: string,
  ) => {
    verificationStatus: VerificationStatus;
    message: string;
    receipt: TransactionReceipt | null;
    signatureValid: boolean;
  };
  saveExpense: (input: SaveExpenseInput) => VehicleExpense;
  deleteExpense: (expenseId: string) => void;
  updateSettings: (settings: BusinessSettings) => void;
  resetDemo: () => void;
}

const DemoStoreContext = createContext<DemoStoreValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function toSession(account: DemoAccount): DemoSession {
  const isSuperAdmin = account.id === "usr-super-admin" || account.role === "SUPER_ADMIN";
  return {
    id: account.id,
    name: isSuperAdmin ? "Surada Ganesh" : account.name,
    mobile: account.mobile,
    email: isSuperAdmin ? "suradaganesh841@gmail.com" : account.email,
    role: account.role,
    roleLabel: account.roleLabel,
    businessId: account.businessId,
  };
}

function normalizeMobile(mobile: string): string {
  return mobile.replace(/\D/g, "").slice(-10);
}

function addDaysISO(startIso: string, days: number): string {
  const date = new Date(`${startIso.slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Starts the new plan immediately on `referenceDate` and carries over remaining active days
 * when upgrading or renewing before the current plan expires.
 */
function computeActivationPeriod(
  durationDays: number,
  currentSub: BusinessSubscription | undefined,
  referenceDate = todayISO(),
): { startsAt: string; expiresAt: string; remainingDaysCarried: number } {
  const remainingDaysCarried =
    currentSub && currentSub.status === "ACTIVE" && currentSub.expiresAt >= referenceDate
      ? daysRemainingUntil(currentSub.expiresAt, referenceDate)
      : 0;
  return {
    startsAt: referenceDate,
    expiresAt: addDaysISO(referenceDate, durationDays + remainingDaysCarried),
    remainingDaysCarried,
  };
}

/**
 * Automatically expires subscriptions past `referenceDate` and deactivates (`INACTIVE`)
 * their owning business and owner account so expired accounts cannot access the system.
 */
export function reconcileExpiredSubscriptions(
  businesses: RegisteredBusiness[],
  accounts: DemoAccount[],
  referenceDate: string = todayISO(),
): {
  businesses: RegisteredBusiness[];
  accounts: DemoAccount[];
  changed: boolean;
  expiredCount: number;
} {
  const expiredBusinessIds = new Set<string>();
  let changed = false;
  let expiredCount = 0;

  const nextBusinesses = businesses.map((biz) => {
    const sub = biz.subscription;
    if (!sub) return biz;
    const isPastExpiry = sub.expiresAt < referenceDate;
    const isMarkedExpired = sub.status === "EXPIRED";
    if (!isPastExpiry && !isMarkedExpired) return biz;

    expiredBusinessIds.add(biz.id);
    const needsSubUpdate = sub.status !== "EXPIRED";
    const needsBizDeactivate = biz.status !== "INACTIVE";
    if (!needsSubUpdate && !needsBizDeactivate) return biz;

    changed = true;
    expiredCount += 1;
    const expiredSub: BusinessSubscription = { ...sub, status: "EXPIRED" };
    const nextHistory = (biz.subscriptionHistory ?? []).map((item) =>
      item.id === sub.id ? { ...item, status: "EXPIRED" as const } : item,
    );
    return {
      ...biz,
      status: "INACTIVE" as const,
      subscription: expiredSub,
      subscriptionHistory: nextHistory,
    };
  });

  const nextAccounts = accounts.map((acc) => {
    if (acc.role !== "BUSINESS_OWNER" || !acc.businessId) return acc;
    if (!expiredBusinessIds.has(acc.businessId)) return acc;
    if (acc.status === "INACTIVE") return acc;
    changed = true;
    return { ...acc, status: "INACTIVE" as const };
  });

  return { businesses: nextBusinesses, accounts: nextAccounts, changed, expiredCount };
}

const EMPTY_DATA: TractorData = {
  settings: {
    businessName: "",
    ownerName: "",
    mobile: "",
    email: "",
    address: "",
    currency: "INR",
  },
  customers: [],
  bookings: [],
  bulkPayments: [],
  expenses: [],
  customLoadTypes: [],
  customExpenseCategories: [],
  customVillages: [],
  transactionReceipts: [],
};

const EMPTY_PLATFORM: PlatformDemoState = {
  businesses: [],
  platformSettings: {
    platformName: "Tractor Expo",
    supportEmail: "",
    supportPhone: "",
    allowSelfRegistration: true,
    defaultCurrency: "INR",
    razorpayKeyId: "",
    razorpayAccountName: "",
    vaartixSenderEmail: "",
    subscriptionPlans: [],
  },
  globalLoadTypes: [],
  auditLogs: [],
  globalTransactionSequence: 0,
};

function toLiveSession(user: LiveUserDto): DemoSession {
  return {
    id: user.id,
    name: user.role === "SUPER_ADMIN" ? "Surada Ganesh" : user.name,
    mobile: user.mobile || "",
    email: user.role === "SUPER_ADMIN" ? "suradaganesh841@gmail.com" : user.email,
    role: user.role,
    roleLabel: user.role === "SUPER_ADMIN" ? "Super Admin" : "Business Owner",
    businessId: user.businessId ?? null,
  };
}

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const liveMode = isLiveApiMode();
  const [platform, setPlatform] = useState<PlatformDemoState>(() =>
    liveMode ? EMPTY_PLATFORM : createDemoPlatformState(),
  );
  const [accounts, setAccounts] = useState<DemoAccount[]>(() =>
    liveMode ? [] : createDemoAccounts(),
  );
  const sequenceRef = useRef<number>(platform.globalTransactionSequence ?? 0);
  const [ready, setReady] = useState(false);
  const [session, setSessionState] = useState<DemoSession | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [pendingOtps, setPendingOtps] = useState<PendingOtpSession[]>([]);

  const hydrateForUser = useCallback(async (user: LiveUserDto) => {
    if (user.role === "SUPER_ADMIN") {
      const ws = await liveFetchSuperAdminWorkspace();
      setPlatform({
        businesses: ws.businesses,
        platformSettings: ws.platformSettings,
        globalLoadTypes: ws.globalLoadTypes,
        auditLogs: ws.auditLogs,
        globalTransactionSequence: 0,
      });
      setAccounts(ws.accounts);
    } else {
      const ws = await liveFetchOwnerWorkspace();
      setPlatform({
        businesses: [ws.business],
        platformSettings: ws.platformSettings,
        globalLoadTypes: ws.globalLoadTypes,
        auditLogs: ws.auditLogs,
        globalTransactionSequence: 0,
      });
      setAccounts([
        {
          id: user.id,
          name: user.name,
          role: user.role,
          roleLabel: "Business Owner",
          businessId: user.businessId,
          status: user.status,
          mobile: user.mobile || ws.business.data.settings.mobile || "",
          email: user.email,
          password: "",
        },
      ]);
    }
  }, []);

  const applyLiveLogin = useCallback(
    async (user: LiveUserDto): Promise<DemoSession> => {
      await hydrateForUser(user);
      const nextSession = toLiveSession(user);
      setSessionState(nextSession);
      return nextSession;
    },
    [hydrateForUser],
  );

  const refreshLiveWorkspace = useCallback(async () => {
    if (!liveMode || !getStoredToken()) return;
    const me = await liveFetchMe();
    await hydrateForUser(me);
  }, [hydrateForUser, liveMode]);

  const syncLiveCall = useCallback(
    (request: () => Promise<unknown>) => {
      if (!liveMode) return;
      void request()
        .then(() => refreshLiveWorkspace())
        .catch((error: unknown) => {
          toast.error(extractApiError(error, "Database operation failed."));
          void refreshLiveWorkspace();
        });
    },
    [liveMode, refreshLiveWorkspace],
  );

  useEffect(() => {
    if (!liveMode) return;
    let cancelled = false;
    initLiveApiAuth(() => {
      setSessionState(null);
      setPlatform(EMPTY_PLATFORM);
      setAccounts([]);
    });

    const bootLive = async () => {
      const supportPromise = fetchPublicSupport()
        .then((support) => {
          if (!cancelled) {
            setPlatform((prev) => ({
              ...prev,
              platformSettings: {
                ...prev.platformSettings,
                platformName: support.platformName,
                supportEmail: support.supportEmail,
                supportPhone: support.supportPhone,
                allowSelfRegistration: support.allowSelfRegistration,
              },
            }));
          }
        })
        .catch(() => {
          // Support banner stays blank if backend is unreachable; no dummy fallback.
        });

      const token = getStoredToken();
      const mePromise = token
        ? liveFetchMe()
            .then(async (me) => {
              if (!cancelled) {
                await hydrateForUser(me);
                setSessionState(toLiveSession(me));
              }
            })
            .catch(() => {
              setStoredToken(null);
              if (!cancelled) {
                setSessionState(null);
                setPlatform(EMPTY_PLATFORM);
                setAccounts([]);
              }
            })
        : Promise.resolve();

      await Promise.allSettled([supportPromise, mePromise]);
      if (!cancelled) {
        setReady(true);
        setSessionReady(true);
      }
    };

    void bootLive();
    return () => {
      cancelled = true;
    };
  }, [hydrateForUser, liveMode]);

  useEffect(() => {
    if (liveMode) return;
    try {
      const saved = window.localStorage.getItem(PLATFORM_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<PlatformDemoState>;
        const seededById = new Map(
          createDemoPlatformState().businesses.map((b) => [b.id, b]),
        );
        const migratedBusinesses = (parsed.businesses ?? createDemoPlatformState().businesses).map(
          (biz) => {
            const sub = biz.subscription;
            if (
              sub &&
              sub.id.startsWith("sub-demo-") &&
              sub.startsAt === "2026-12-01" &&
              sub.expiresAt === "2027-03-01" &&
              sub.planCode !== "3M"
            ) {
              const canonical = seededById.get(biz.id);
              if (canonical?.subscription) {
                return {
                  ...biz,
                  subscription: canonical.subscription,
                  subscriptionHistory: (biz.subscriptionHistory ?? []).map((item) =>
                    item.id === sub.id ? canonical.subscription! : item,
                  ),
                };
              }
            }
            return biz;
          },
        );
        const hydrated = hydrateReceiptsAndSequences(
          migratedBusinesses,
          parsed.globalTransactionSequence ?? 0,
        );
        sequenceRef.current = Math.max(sequenceRef.current, hydrated.globalTransactionSequence);
        setPlatform({
          businesses: hydrated.businesses,
          platformSettings: {
            ...DEFAULT_PLATFORM_SETTINGS,
            ...(parsed.platformSettings ?? {}),
            subscriptionPlans:
              parsed.platformSettings?.subscriptionPlans ??
              DEFAULT_PLATFORM_SETTINGS.subscriptionPlans,
            ...(parsed.platformSettings?.ownerAllowedModules !== undefined
              ? { ownerAllowedModules: parsed.platformSettings.ownerAllowedModules }
              : {}),
          },
          globalLoadTypes: parsed.globalLoadTypes ?? structuredClone(DEFAULT_GLOBAL_LOAD_TYPES),
          auditLogs: parsed.auditLogs ?? createDemoAuditLogs(),
          globalTransactionSequence: hydrated.globalTransactionSequence,
        });
      }
    } catch {
      window.localStorage.removeItem(PLATFORM_KEY);
    }

    try {
      const savedAccounts = window.localStorage.getItem(ACCOUNTS_KEY);
      if (savedAccounts) {
        const parsed = JSON.parse(savedAccounts) as Array<Partial<DemoAccount>>;
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAccounts(
            parsed.map((item) => {
              const isSuperAdmin = item.id === "usr-super-admin" || item.role === "SUPER_ADMIN";
              return {
                id: item.id ?? makeId("usr"),
                name: isSuperAdmin ? "Surada Ganesh" : (item.name ?? "User"),
                role: item.role ?? "BUSINESS_OWNER",
                roleLabel: item.roleLabel ?? "Business Owner",
                businessId: item.businessId ?? null,
                status: item.status ?? "ACTIVE",
                mobile: item.mobile ?? "",
                email: isSuperAdmin ? "suradaganesh841@gmail.com" : (item.email ?? ""),
                password: item.password ?? "demo1234",
              };
            }),
          );
        }
      }
    } catch {
      window.localStorage.removeItem(ACCOUNTS_KEY);
    }
    setReady(true);

    try {
      const savedSession = window.localStorage.getItem(SESSION_KEY);
      if (savedSession) {
        const parsed = JSON.parse(savedSession) as Partial<DemoSession>;
        if (parsed.name && parsed.mobile && parsed.role) {
          const isSuperAdmin = parsed.id === "usr-super-admin" || parsed.role === "SUPER_ADMIN";
          setSessionState({
            id: parsed.id ?? "usr-owner-1",
            name: isSuperAdmin ? "Surada Ganesh" : parsed.name,
            mobile: parsed.mobile,
            email: isSuperAdmin ? "suradaganesh841@gmail.com" : (parsed.email ?? ""),
            role: parsed.role,
            roleLabel:
              parsed.roleLabel ??
              (parsed.role === "SUPER_ADMIN" ? "Super Admin" : "Business Owner"),
            businessId: parsed.businessId ?? null,
          });
        }
      }
    } catch {
      window.localStorage.removeItem(SESSION_KEY);
    }
    setSessionReady(true);
  }, [liveMode]);

  useEffect(() => {
    if (!ready || liveMode) return;
    try {
      window.localStorage.setItem(PLATFORM_KEY, JSON.stringify(platform));
    } catch {
      // Best effort persistence in browser storage.
    }
  }, [liveMode, platform, ready]);

  useEffect(() => {
    if (!ready || liveMode) return;
    try {
      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch {
      // Best effort persistence for demo accounts.
    }
  }, [accounts, liveMode, ready]);

  useEffect(() => {
    if (!sessionReady || liveMode) return;
    try {
      if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Session persistence is best effort.
    }
  }, [liveMode, session, sessionReady]);

  const businessesRef = useRef(platform.businesses);
  const accountsRef = useRef(accounts);
  businessesRef.current = platform.businesses;
  accountsRef.current = accounts;

  // Automatic subscription expiry enforcement (demo mode only; PostgreSQL backend owns expiry in live mode).
  useEffect(() => {
    if (!ready || liveMode) return;
    const result = reconcileExpiredSubscriptions(
      businessesRef.current,
      accountsRef.current,
      todayISO(),
    );
    if (result.changed) {
      setPlatform((prev) => ({ ...prev, businesses: result.businesses }));
      setAccounts(result.accounts);
    }
  }, [accounts, liveMode, platform.businesses, ready]);

  useEffect(() => {
    if (!ready || liveMode) return;
    const timer = window.setInterval(() => {
      const result = reconcileExpiredSubscriptions(
        businessesRef.current,
        accountsRef.current,
        todayISO(),
      );
      if (result.changed) {
        setPlatform((prev) => ({ ...prev, businesses: result.businesses }));
        setAccounts(result.accounts);
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [liveMode, ready]);

  useEffect(() => {
    if (!ready || !session || session.role !== "BUSINESS_OWNER") return;
    const owner = accounts.find((acc) => acc.id === session.id);
    const biz = session.businessId
      ? platform.businesses.find((item) => item.id === session.businessId)
      : undefined;
    const subExpired = biz?.subscription ? biz.subscription.expiresAt < todayISO() : false;
    if (owner?.status === "INACTIVE" || biz?.status === "INACTIVE" || subExpired) {
      setSessionState(null);
    }
  }, [accounts, platform.businesses, ready, session]);

  const activeBusiness = useMemo(() => {
    if (!session || session.role !== "BUSINESS_OWNER" || !session.businessId) return null;
    return platform.businesses.find((biz) => biz.id === session.businessId) ?? null;
  }, [platform.businesses, session]);

  const data = activeBusiness?.data ?? EMPTY_DATA;

  const globalLoadTypes = useMemo(
    () => platform.globalLoadTypes ?? [],
    [platform.globalLoadTypes],
  );

  const businessLoadTypes = useMemo(() => data.customLoadTypes ?? [], [data.customLoadTypes]);

  const activeLoadTypeNames = useMemo(() => {
    const names = new Set<string>();
    // Put owner-added custom materials first so new additions show immediately at the top of Material dropdowns.
    for (const item of [...businessLoadTypes].reverse()) {
      if (item.isActive) names.add(item.name);
    }
    for (const item of globalLoadTypes) {
      if (item.isActive) names.add(item.name);
    }
    return [...names];
  }, [businessLoadTypes, globalLoadTypes]);

  const defaultExpenseCategories = useMemo<MasterExpenseCategory[]>(() => [], []);
  const businessExpenseCategories = useMemo(
    () => data.customExpenseCategories ?? [],
    [data.customExpenseCategories],
  );

  const activeExpenseCategoryNames = useMemo(() => {
    const names = new Set<string>();
    // Put owner-added custom expense categories first so new additions show immediately at the top of Add Expense Category.
    for (const item of [...businessExpenseCategories].reverse()) {
      if (item.isActive) names.add(item.name);
    }
    for (const item of defaultExpenseCategories) {
      if (item.isActive) names.add(item.name);
    }
    return [...names];
  }, [businessExpenseCategories, defaultExpenseCategories]);

  const businessVillages = useMemo(() => data.customVillages ?? [], [data.customVillages]);

  const activeVillageNames = useMemo(() => {
    const names = new Set<string>();
    for (const item of [...businessVillages].reverse()) {
      if (item.isActive) names.add(item.name);
    }
    return [...names];
  }, [businessVillages]);

  const receipts = useMemo(
    () => data.transactionReceipts ?? [],
    [data.transactionReceipts],
  );

  const allocateNextSequence = (): number => {
    const next = Math.max(sequenceRef.current, platform.globalTransactionSequence ?? 0) + 1;
    sequenceRef.current = next;
    return next;
  };

  const updateActiveBusinessData = (updater: (prev: TractorData) => TractorData) => {
    const targetId = activeBusiness?.id;
    if (!targetId) throw new Error("No active business session.");
    setPlatform((prev) => ({
      ...prev,
      businesses: prev.businesses.map((biz) =>
        biz.id === targetId ? { ...biz, data: updater(biz.data) } : biz,
      ),
    }));
  };

  type MasterField = "customLoadTypes" | "customExpenseCategories" | "customVillages";

  const masterApiPath = (field: MasterField): string =>
    field === "customLoadTypes"
      ? "/master-data/load-types"
      : field === "customExpenseCategories"
        ? "/master-data/expense-categories"
        : "/master-data/villages";

  const saveBusinessMasterItem = (
    field: MasterField,
    activeNames: string[],
    prefix: string,
    label: string,
    input: { id?: string; name: string; isActive?: boolean },
  ): MasterLoadType => {
    const preserveCase = field === "customVillages";
    const normalized = preserveCase ? input.name.trim() : input.name.trim().toUpperCase();
    if (!normalized) throw new Error(`${label} name is required.`);
    if (!activeBusiness) throw new Error("No active business session.");

    const duplicateAllCustom =
      !input.id &&
      (activeBusiness.data[field] ?? []).some(
        (item) => item.name.toUpperCase() === normalized.toUpperCase(),
      );
    const duplicate =
      (activeNames.some((n) => n.toUpperCase() === normalized.toUpperCase()) && !input.id) ||
      duplicateAllCustom;
    if (duplicate) throw new Error(`${label} "${normalized}" already exists.`);

    const labelType =
      field === "customLoadTypes"
        ? "LOAD_TYPE"
        : field === "customExpenseCategories"
          ? "EXPENSE_CATEGORY"
          : "VILLAGE";
    const apiBase = masterApiPath(field);

    if (input.id) {
      let updated: MasterLoadType | null = null;
      updateActiveBusinessData((prev) => ({
        ...prev,
        [field]: (prev[field] ?? []).map((item) => {
          if (item.id !== input.id) return item;
          updated = {
            ...item,
            name: normalized,
            isActive: input.isActive ?? item.isActive,
          };
          return updated;
        }),
      }));
      if (!updated) throw new Error(`${label} not found.`);
      appendAudit({
        action: "UPDATE",
        entityType: labelType,
        entityId: input.id,
        summary: `Updated ${label.toLowerCase()} "${normalized}"`,
      });
      const updatedItem = updated as MasterLoadType;
      syncLiveCall(() =>
        apiPut(`${apiBase}/${input.id}`, {
          name: updatedItem.name,
          isActive: updatedItem.isActive,
        }),
      );
      return updatedItem;
    }

    const created: MasterLoadType = {
      id: makeId(prefix),
      name: normalized,
      businessId: activeBusiness.id,
      isActive: input.isActive ?? true,
    };
    updateActiveBusinessData((prev) => ({
      ...prev,
      [field]: [...(prev[field] ?? []), created],
    }));
    appendAudit({
      action: "CREATE",
      entityType: labelType,
      entityId: created.id,
      summary: `Created custom ${label.toLowerCase()} "${created.name}"`,
      changes: { created: { name: created.name } },
    });
    syncLiveCall(() =>
      apiPost(apiBase, { name: created.name, isActive: created.isActive }),
    );
    return created;
  };

  const toggleBusinessMasterItem = (field: MasterField, id: string) => {
    const labelType =
      field === "customLoadTypes"
        ? "LOAD_TYPE"
        : field === "customExpenseCategories"
          ? "EXPENSE_CATEGORY"
          : "VILLAGE";
    const apiBase = masterApiPath(field);
    const existing = (activeBusiness?.data[field] ?? []).find((item) => item.id === id);
    updateActiveBusinessData((prev) => ({
      ...prev,
      [field]: (prev[field] ?? []).map((item) =>
        item.id === id ? { ...item, isActive: !item.isActive } : item,
      ),
    }));
    if (existing) {
      appendAudit({
        action: "UPDATE",
        entityType: labelType,
        entityId: id,
        summary: `${existing.isActive ? "Deactivated" : "Activated"} ${existing.name}`,
        changes: { isActive: { old: existing.isActive, new: !existing.isActive } },
      });
      syncLiveCall(() =>
        apiPut(`${apiBase}/${id}`, {
          name: existing.name,
          isActive: !existing.isActive,
        }),
      );
    }
  };

  const deleteBusinessMasterItem = (field: MasterField, id: string) => {
    const labelType =
      field === "customLoadTypes"
        ? "LOAD_TYPE"
        : field === "customExpenseCategories"
          ? "EXPENSE_CATEGORY"
          : "VILLAGE";
    const apiBase = masterApiPath(field);
    const existing = (activeBusiness?.data[field] ?? []).find((item) => item.id === id);
    updateActiveBusinessData((prev) => ({
      ...prev,
      [field]: (prev[field] ?? []).filter((item) => item.id !== id),
    }));
    appendAudit({
      action: "DELETE",
      entityType: labelType,
      entityId: id,
      summary: `Deleted custom ${existing?.name ?? id}`,
    });
    syncLiveCall(() => apiDelete(`${apiBase}/${id}`));
  };

  const auditLogs = useMemo(
    () => platform.auditLogs ?? createDemoAuditLogs(),
    [platform.auditLogs],
  );

  const appendAudit = (input: {
    action: AuditAction;
    entityType: string;
    entityId?: string | null;
    summary: string;
    outcome?: AuditOutcome;
    changes?: Record<string, unknown>;
    actor?: { id: string | null; name: string; role: string } | null;
    targetBusiness?: { id: string | null; name: string | null } | null;
  }) => {
    const actor =
      input.actor !== undefined
        ? input.actor
        : session
          ? { id: session.id, name: session.name, role: session.role }
          : { id: null, name: "Anonymous", role: "ANONYMOUS" };

    const targetBiz =
      input.targetBusiness !== undefined
        ? input.targetBusiness
        : activeBusiness
          ? { id: activeBusiness.id, name: activeBusiness.data.settings.businessName }
          : { id: null, name: null };

    const entry: AuditLogEntry = {
      id: makeId("aud"),
      occurredAt: new Date().toISOString(),
      traceId: makeId("trc"),
      actorUserId: actor?.id ?? null,
      actorName: actor?.name ?? "Anonymous",
      actorRole: actor?.role ?? "ANONYMOUS",
      targetBusinessId: targetBiz?.id ?? null,
      targetBusinessName: targetBiz?.name ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      ...(input.changes !== undefined ? { changes: input.changes } : {}),
      outcome: input.outcome ?? "SUCCESS",
    };

    setPlatform((prev) => ({
      ...prev,
      auditLogs: [entry, ...(prev.auditLogs ?? createDemoAuditLogs())].slice(0, 2000),
    }));
  };

  const ensureAccountActive = (account: DemoAccount) => {
    const biz = account.businessId
      ? platform.businesses.find((item) => item.id === account.businessId)
      : undefined;
    if (account.status === "INACTIVE") {
      appendAudit({
        action: "LOGIN_BLOCKED_INACTIVE",
        entityType: "SESSION",
        entityId: account.id,
        summary: `Blocked login for deactivated user ${account.name} (${account.email})`,
        outcome: "DENIED",
        actor: { id: account.id, name: account.name, role: account.role },
        targetBusiness: biz
          ? { id: biz.id, name: biz.data.settings.businessName }
          : { id: null, name: null },
      });
      throw new Error("User deactivated");
    }
    if (account.role === "BUSINESS_OWNER" && account.businessId) {
      const subExpired = biz?.subscription ? biz.subscription.expiresAt < todayISO() : false;
      if (subExpired) {
        const result = reconcileExpiredSubscriptions(platform.businesses, accounts, todayISO());
        if (result.changed) {
          setPlatform((prev) => ({ ...prev, businesses: result.businesses }));
          setAccounts(result.accounts);
        }
        appendAudit({
          action: "LOGIN_BLOCKED_INACTIVE",
          entityType: "SESSION",
          entityId: account.id,
          summary: `Blocked login — subscription expired for ${account.name}`,
          outcome: "DENIED",
          actor: { id: account.id, name: account.name, role: account.role },
          targetBusiness: biz
            ? { id: biz.id, name: biz.data.settings.businessName }
            : { id: null, name: null },
        });
        throw new Error("User deactivated");
      }
      if (biz && (biz.status === "INACTIVE" || biz.subscription?.status === "EXPIRED")) {
        appendAudit({
          action: "LOGIN_BLOCKED_INACTIVE",
          entityType: "SESSION",
          entityId: account.id,
          summary: `Blocked login — business deactivated (${biz.data.settings.businessName})`,
          outcome: "DENIED",
          actor: { id: account.id, name: account.name, role: account.role },
          targetBusiness: { id: biz.id, name: biz.data.settings.businessName },
        });
        throw new Error("User deactivated");
      }
    }
  };

  const value = useMemo<DemoStoreValue>(
    () => ({
      data,
      activeBusiness,
      businesses: platform.businesses,
      platformSettings: platform.platformSettings,
      globalLoadTypes,
      businessLoadTypes,
      activeLoadTypeNames,
      defaultExpenseCategories,
      businessExpenseCategories,
      activeExpenseCategoryNames,
      businessVillages,
      activeVillageNames,
      auditLogs,
      ready,
      accounts,
      session,
      sessionReady,
      setSession: (nextSession) => setSessionState(nextSession),
      applyLiveLogin,
      refreshLiveWorkspace,
      clearSession: () => {
        if (liveMode) {
          setStoredToken(null);
          setSessionState(null);
          setPlatform((prev) => ({
            ...EMPTY_PLATFORM,
            platformSettings: {
              ...EMPTY_PLATFORM.platformSettings,
              platformName: prev.platformSettings.platformName,
              supportEmail: prev.platformSettings.supportEmail,
              supportPhone: prev.platformSettings.supportPhone,
              allowSelfRegistration: prev.platformSettings.allowSelfRegistration,
            },
          }));
          setAccounts([]);
          return;
        }
        if (session) {
          appendAudit({
            action: "LOGOUT",
            entityType: "SESSION",
            entityId: session.id,
            summary: `${session.name} signed out`,
          });
        }
        setSessionState(null);
      },
      loginWithCredentials: (identifier, password) => {
        const raw = identifier.trim();
        const isEmail = raw.includes("@");
        const cleanedMobile = normalizeMobile(raw);
        const match = accounts.find((account) => {
          const idMatches = isEmail
            ? account.email.trim().toLowerCase() === raw.toLowerCase()
            : normalizeMobile(account.mobile) === cleanedMobile ||
              account.email.trim().toLowerCase() === raw.toLowerCase();
          return idMatches && account.password === password;
        });
        if (!match) {
          appendAudit({
            action: "LOGIN_FAILED",
            entityType: "SESSION",
            summary: `Failed login attempt for identifier "${raw || "unknown"}"`,
            outcome: "FAILURE",
            actor: { id: null, name: raw || "Unknown", role: "ANONYMOUS" },
            targetBusiness: { id: null, name: null },
          });
          throw new Error("Invalid email/mobile or password. Try a demo account below.");
        }
        ensureAccountActive(match);
        const nextSession = toSession(match);
        const targetBiz = match.businessId
          ? platform.businesses.find((b) => b.id === match.businessId)
          : undefined;
        appendAudit({
          action: "LOGIN_SUCCESS",
          entityType: "SESSION",
          entityId: match.id,
          summary: `${match.name} (${match.role}) signed in via ${raw}`,
          actor: { id: match.id, name: match.name, role: match.role },
          targetBusiness: targetBiz
            ? { id: targetBiz.id, name: targetBiz.data.settings.businessName }
            : { id: null, name: null },
        });
        setSessionState(nextSession);
        return nextSession;
      },
      loginAsDemoAccount: (accountId) => {
        const match = accounts.find((account) => account.id === accountId);
        if (!match) throw new Error("Selected demo account could not be found.");
        ensureAccountActive(match);
        const nextSession = toSession(match);
        const targetBiz = match.businessId
          ? platform.businesses.find((b) => b.id === match.businessId)
          : undefined;
        appendAudit({
          action: "LOGIN_SUCCESS",
          entityType: "SESSION",
          entityId: match.id,
          summary: `${match.name} (${match.role}) signed in via quick demo login`,
          actor: { id: match.id, name: match.name, role: match.role },
          targetBusiness: targetBiz
            ? { id: targetBiz.id, name: targetBiz.data.settings.businessName }
            : { id: null, name: null },
        });
        setSessionState(nextSession);
        return nextSession;
      },
      registerDemoAccount: ({ fullName, businessName, mobile, email, password }) => {
        if (!platform.platformSettings.allowSelfRegistration) {
          throw new Error("Self-registration is currently disabled by Platform Settings.");
        }
        const cleanedEmail = email.trim().toLowerCase();
        if (!cleanedEmail || !cleanedEmail.includes("@")) {
          throw new Error("Enter a valid registered email address for Vaartix OTP verification.");
        }
        const cleanedMobile = normalizeMobile(mobile);
        if (cleanedMobile.length !== 10) throw new Error("Enter a valid 10-digit mobile number.");
        if (
          accounts.some(
            (account) =>
              normalizeMobile(account.mobile) === cleanedMobile ||
              account.email.trim().toLowerCase() === cleanedEmail,
          )
        ) {
          throw new Error("An account with this email or mobile number already exists.");
        }
        if (password.trim().length < 4) {
          throw new Error("Password must be at least 4 characters.");
        }
        const verificationId = makeId("ver");
        const userId = makeId("usr");
        const businessId = makeId("biz");
        const account: DemoAccount = {
          id: userId,
          name: fullName.trim(),
          role: "BUSINESS_OWNER",
          roleLabel: "Business Owner",
          businessId,
          status: "ACTIVE",
          mobile: cleanedMobile,
          email: cleanedEmail,
          password,
        };
        const defaultPlan = platform.platformSettings.subscriptionPlans[0];
        const today = todayISO();
        const trialId = makeId("sub");
        const freeDurationDays = defaultPlan?.durationDays ?? 30;
        const trialSub: BusinessSubscription = {
          id: trialId,
          planCode: defaultPlan?.code ?? "1M",
          planLabel: "1 Month Free Trial",
          amountInr: 0,
          status: "ACTIVE",
          startsAt: today,
          expiresAt: addDaysISO(today, freeDurationDays),
          razorpayOrderId: "free_registration",
          razorpayPaymentId: `free_trial_${trialId}`,
          paidAt: today,
        };
        const business: RegisteredBusiness = {
          id: businessId,
          status: "ACTIVE",
          registeredAt: today,
          ownerUserId: userId,
          ...(trialSub ? { subscription: trialSub } : {}),
          subscriptionHistory: trialSub ? [trialSub] : [],
          data: {
            customers: [],
            bookings: [],
            expenses: [],
            bulkPayments: [],
            customLoadTypes: [],
            settings: {
              businessName: businessName?.trim() || `${fullName.trim()} Tractors`,
              ownerName: fullName.trim(),
              mobile: cleanedMobile,
              address: "",
              currency: "INR",
              email: cleanedEmail,
            },
          },
        };
        setPendingOtps((prev) => [
          ...prev,
          { verificationId, purpose: "REGISTER", email: cleanedEmail, account, business },
        ]);
        return {
          verificationId,
          demoOtp: DEMO_OTP_CODE,
          provider: "Vaartix Free Plan (Email OTP)",
        };
      },
      verifyDemoOtp: (verificationId, otp) => {
        const pending = pendingOtps.find(
          (item) => item.verificationId === verificationId && item.purpose === "REGISTER",
        );
        if (!pending || !pending.account || !pending.business) {
          throw new Error("Email OTP session expired. Please register again.");
        }
        if (otp.trim() !== DEMO_OTP_CODE) {
          throw new Error(`Invalid Email OTP. Enter ${DEMO_OTP_CODE} for Vaartix demo mode.`);
        }
        const verifiedToday = todayISO();
        const freeDurationDays = platform.platformSettings.subscriptionPlans[0]?.durationDays ?? 30;
        const activatedTrialSub = pending.business.subscription
          ? {
              ...pending.business.subscription,
              startsAt: verifiedToday,
              expiresAt: addDaysISO(verifiedToday, freeDurationDays),
              paidAt: verifiedToday,
            }
          : undefined;
        const activatedBusiness: RegisteredBusiness = {
          ...pending.business,
          registeredAt: verifiedToday,
          ...(activatedTrialSub ? { subscription: activatedTrialSub } : {}),
          subscriptionHistory: activatedTrialSub ? [activatedTrialSub] : [],
        };
        setAccounts((prev) => [...prev, pending.account!]);
        setPlatform((prev) => ({
          ...prev,
          businesses: [activatedBusiness, ...prev.businesses],
        }));
        setPendingOtps((prev) => prev.filter((item) => item.verificationId !== verificationId));
        appendAudit({
          action: "REGISTER_VERIFIED",
          entityType: "BUSINESS",
          entityId: pending.business.id,
          summary: `Verified email OTP & registered ${pending.account.name} (${pending.business.data.settings.businessName})`,
          actor: {
            id: pending.account.id,
            name: pending.account.name,
            role: pending.account.role,
          },
          targetBusiness: {
            id: pending.business.id,
            name: pending.business.data.settings.businessName,
          },
        });
        const nextSession = toSession(pending.account);
        setSessionState(nextSession);
        return nextSession;
      },
      requestForgotPasswordOtp: (email) => {
        const cleanedEmail = email.trim().toLowerCase();
        const target = accounts.find(
          (acc) => acc.email.trim().toLowerCase() === cleanedEmail,
        );
        if (!target) {
          throw new Error("No account found with that registered email.");
        }
        ensureAccountActive(target);
        const verificationId = makeId("fp");
        setPendingOtps((prev) => [
          ...prev,
          { verificationId, purpose: "FORGOT_PASSWORD", email: cleanedEmail, userId: target.id },
        ]);
        return {
          verificationId,
          demoOtp: DEMO_OTP_CODE,
          email: cleanedEmail,
          provider: "Vaartix Free Plan (Email OTP)",
        };
      },
      resetPasswordWithOtp: (verificationId, otp, newPassword) => {
        const pending = pendingOtps.find(
          (item) => item.verificationId === verificationId && item.purpose === "FORGOT_PASSWORD",
        );
        if (!pending || !pending.userId) {
          throw new Error("Forgot-password OTP expired. Please request a new Email OTP.");
        }
        if (otp.trim() !== DEMO_OTP_CODE) {
          throw new Error(`Invalid Email OTP. Enter ${DEMO_OTP_CODE} for Vaartix demo mode.`);
        }
        if (newPassword.trim().length < 4) {
          throw new Error("New password must be at least 4 characters.");
        }
        setAccounts((prev) =>
          prev.map((acc) =>
            acc.id === pending.userId ? { ...acc, password: newPassword.trim() } : acc,
          ),
        );
        const resetAcc = accounts.find((acc) => acc.id === pending.userId);
        const resetBiz = resetAcc?.businessId
          ? platform.businesses.find((b) => b.id === resetAcc.businessId)
          : undefined;
        appendAudit({
          action: "PASSWORD_RESET",
          entityType: "USER",
          entityId: pending.userId,
          summary: `Reset password via Vaartix Email OTP (${pending.email})`,
          actor: resetAcc
            ? { id: resetAcc.id, name: resetAcc.name, role: resetAcc.role }
            : { id: pending.userId, name: pending.email, role: "USER" },
          targetBusiness: resetBiz
            ? { id: resetBiz.id, name: resetBiz.data.settings.businessName }
            : { id: null, name: null },
        });
        setPendingOtps((prev) => prev.filter((item) => item.verificationId !== verificationId));
      },
      requestChangePasswordOtp: () => {
        if (!session) throw new Error("Sign in first.");
        const current = accounts.find((acc) => acc.id === session.id);
        if (!current?.email) {
          throw new Error("Registered email is required to send Vaartix OTP.");
        }
        const verificationId = makeId("cp");
        setPendingOtps((prev) => [
          ...prev,
          {
            verificationId,
            purpose: "CHANGE_PASSWORD",
            email: current.email,
            userId: current.id,
          },
        ]);
        return {
          verificationId,
          demoOtp: DEMO_OTP_CODE,
          email: current.email,
          provider: "Vaartix Free Plan (Email OTP)",
        };
      },
      changeOwnPassword: (currentPassword, newPassword, otpInput) => {
        if (!session) throw new Error("You must be signed in to change your password.");
        if (newPassword.trim().length < 4) {
          throw new Error("New password must be at least 4 characters.");
        }
        const currentAccount = accounts.find((acc) => acc.id === session.id);
        if (!currentAccount) throw new Error("Active account not found.");
        if (currentAccount.password !== currentPassword) {
          throw new Error("Old password is incorrect.");
        }
        if (session.role === "BUSINESS_OWNER") {
          if (!otpInput?.verificationId || !otpInput.otp) {
            throw new Error("Send and enter the Vaartix Email OTP before changing password.");
          }
          const pending = pendingOtps.find(
            (item) =>
              item.verificationId === otpInput.verificationId &&
              item.purpose === "CHANGE_PASSWORD" &&
              item.userId === session.id,
          );
          if (!pending) throw new Error("Email OTP expired. Request a new OTP.");
          if (otpInput.otp.trim() !== DEMO_OTP_CODE) {
            throw new Error(`Invalid Email OTP. Enter ${DEMO_OTP_CODE} for Vaartix demo mode.`);
          }
          setPendingOtps((prev) =>
            prev.filter((item) => item.verificationId !== otpInput.verificationId),
          );
        }
        setAccounts((prev) =>
          prev.map((acc) =>
            acc.id === session.id ? { ...acc, password: newPassword.trim() } : acc,
          ),
        );
        appendAudit({
          action: "PASSWORD_CHANGED",
          entityType: "USER",
          entityId: session.id,
          summary: `${session.name} updated account password`,
        });
      },
      createOwnerBySuperAdmin: (input) => {
        if (session?.role !== "SUPER_ADMIN") {
          throw new Error("Only Super Admin can directly register a Tractor Owner.");
        }
        const cleanedEmail = input.email.trim().toLowerCase();
        if (!cleanedEmail || !cleanedEmail.includes("@")) {
          throw new Error("Enter a valid registered email username.");
        }
        const cleanedMobile = normalizeMobile(input.mobile);
        if (cleanedMobile.length !== 10) throw new Error("Enter a valid 10-digit mobile number.");
        if (!input.fullName.trim()) throw new Error("Owner full name is required.");
        if (!input.businessName.trim()) throw new Error("Business name is required.");
        if (input.password.trim().length < 4) {
          throw new Error("Password must be at least 4 characters.");
        }
        if (
          accounts.some(
            (acc) =>
              acc.email.trim().toLowerCase() === cleanedEmail ||
              normalizeMobile(acc.mobile) === cleanedMobile,
          )
        ) {
          throw new Error("An account with this email or mobile already exists.");
        }

        const userId = makeId("usr");
        const businessId = makeId("biz");
        const account: DemoAccount = {
          id: userId,
          name: input.fullName.trim(),
          role: "BUSINESS_OWNER",
          roleLabel: "Business Owner",
          businessId,
          status: "ACTIVE",
          mobile: cleanedMobile,
          email: cleanedEmail,
          password: input.password.trim(),
        };

        const useFreeTrial = input.freeTrial ?? !input.planCode;
        const baseOneMonthPlan = platform.platformSettings.subscriptionPlans[0];
        const chosenPlan =
          platform.platformSettings.subscriptionPlans.find((p) => p.code === input.planCode) ??
          baseOneMonthPlan;
        const today = todayISO();
        const subId = makeId("sub");
        const sub: BusinessSubscription | undefined = useFreeTrial
          ? {
              id: subId,
              planCode: baseOneMonthPlan?.code ?? "1M",
              planLabel: "1 Month Free Trial",
              amountInr: 0,
              status: "ACTIVE",
              startsAt: today,
              expiresAt: addDaysISO(today, baseOneMonthPlan?.durationDays ?? 30),
              razorpayOrderId: "free_registration",
              razorpayPaymentId: `free_trial_${subId}`,
              paidAt: today,
            }
          : chosenPlan
            ? {
                id: subId,
                planCode: chosenPlan.code,
                planLabel: `${chosenPlan.label} (Admin Provisioned)`,
                amountInr: chosenPlan.amountInr,
                status: "ACTIVE",
                startsAt: today,
                expiresAt: addDaysISO(today, chosenPlan.durationDays),
                razorpayOrderId: "admin_provisioned",
                razorpayPaymentId: `admin_provisioned_${subId}`,
                paidAt: today,
              }
            : undefined;

        const business: RegisteredBusiness = {
          id: businessId,
          status: "ACTIVE",
          registeredAt: today,
          ownerUserId: userId,
          ...(sub ? { subscription: sub } : {}),
          subscriptionHistory: sub ? [sub] : [],
          data: {
            customers: [],
            bookings: [],
            expenses: [],
            bulkPayments: [],
            customLoadTypes: [],
            settings: {
              businessName: input.businessName.trim(),
              ownerName: input.fullName.trim(),
              mobile: cleanedMobile,
              address: "",
              currency: "INR",
              email: cleanedEmail,
            },
          },
        };

        setAccounts((prev) => [account, ...prev]);
        setPlatform((prev) => ({
          ...prev,
          businesses: [business, ...prev.businesses],
        }));
        appendAudit({
          action: "CREATE",
          entityType: "USER",
          entityId: userId,
          summary: `Super Admin registered Tractor Owner ${account.name} (${business.data.settings.businessName})`,
          targetBusiness: { id: businessId, name: business.data.settings.businessName },
        });
        syncLiveCall(() =>
          apiPost("/super-admin/users", {
            name: input.fullName.trim(),
            businessName: input.businessName.trim(),
            mobile: input.mobile.trim(),
            email: input.email.trim().toLowerCase(),
            password: input.password.trim(),
            address: "",
          }),
        );
        return account;
      },
      setBusinessStatus: (businessId, status) => {
        if (session?.role !== "SUPER_ADMIN") {
          throw new Error("Only Super Admin can change business status.");
        }
        const target = platform.businesses.find((b) => b.id === businessId);
        setPlatform((prev) => ({
          ...prev,
          businesses: prev.businesses.map((biz) =>
            biz.id === businessId ? { ...biz, status } : biz,
          ),
        }));
        setAccounts((prev) =>
          prev.map((acc) =>
            acc.role === "BUSINESS_OWNER" && acc.businessId === businessId
              ? { ...acc, status }
              : acc,
          ),
        );
        appendAudit({
          action: status === "ACTIVE" ? "ACTIVATE" : "DEACTIVATE",
          entityType: "BUSINESS",
          entityId: businessId,
          summary: `${status === "ACTIVE" ? "Activated" : "Deactivated"} ${target?.data.settings.businessName ?? businessId}`,
          targetBusiness: {
            id: businessId,
            name: target?.data.settings.businessName ?? businessId,
          },
        });
        syncLiveCall(() =>
          apiPost(
            `/super-admin/businesses/${businessId}/${status === "ACTIVE" ? "activate" : "deactivate"}`,
            {},
          ),
        );
      },
      updateOwnerRoleModules: (allowedModules) => {
        if (session?.role !== "SUPER_ADMIN") {
          throw new Error("Only Super Admin can configure Tractor Owner module access.");
        }
        const unique = [...new Set(allowedModules)];
        setPlatform((prev) => ({
          ...prev,
          platformSettings: {
            ...prev.platformSettings,
            ownerAllowedModules: unique,
          },
        }));
        appendAudit({
          action: "UPDATE",
          entityType: "MODULE_ACCESS",
          entityId: "BUSINESS_OWNER",
          summary: `Updated Tractor Owner role module access (${unique.length}/${OWNER_MODULES.length} modules enabled)`,
          changes: { ownerAllowedModules: unique },
          targetBusiness: { id: null, name: "All Tractor Owners" },
        });
        syncLiveCall(() => apiPut("/super-admin/owner-modules", { ownerAllowedModules: unique }));
      },
      setUserStatus: (userId, status) => {
        if (session?.role !== "SUPER_ADMIN") {
          throw new Error("Only Super Admin can activate or deactivate owners.");
        }
        const target = accounts.find((acc) => acc.id === userId);
        if (!target) throw new Error("User account not found.");
        if (target.role === "SUPER_ADMIN") {
          throw new Error("Super Admin account cannot be deactivated.");
        }
        setAccounts((prev) => prev.map((acc) => (acc.id === userId ? { ...acc, status } : acc)));
      },
      adminResetUserPassword: (userId, newPassword) => {
        if (session?.role !== "SUPER_ADMIN") {
          throw new Error("Only Super Admin can reset another user's password.");
        }
        if (newPassword.trim().length < 4) {
          throw new Error("New password must be at least 4 characters.");
        }
        setAccounts((prev) =>
          prev.map((acc) => (acc.id === userId ? { ...acc, password: newPassword.trim() } : acc)),
        );
        const targetAcc = accounts.find((a) => a.id === userId);
        const targetBiz = targetAcc?.businessId
          ? platform.businesses.find((b) => b.id === targetAcc.businessId)
          : undefined;
        appendAudit({
          action: "PASSWORD_RESET",
          entityType: "USER",
          entityId: userId,
          summary: `Super Admin reset password for ${targetAcc?.name ?? userId}`,
          targetBusiness: targetBiz
            ? { id: targetBiz.id, name: targetBiz.data.settings.businessName }
            : { id: null, name: null },
        });
        syncLiveCall(() =>
          apiPost(`/super-admin/users/${userId}/reset-password`, {
            newPassword: newPassword.trim(),
          }),
        );
      },
      updatePlatformSettings: (settings) => {
        if (session?.role !== "SUPER_ADMIN") {
          throw new Error("Only Super Admin can update platform settings.");
        }
        setPlatform((prev) => ({ ...prev, platformSettings: settings }));
        appendAudit({
          action: "UPDATE",
          entityType: "PLATFORM_SETTINGS",
          entityId: "1",
          summary: `Updated platform settings (${settings.platformName})`,
          targetBusiness: { id: null, name: null },
        });
        syncLiveCall(() =>
          apiPut("/super-admin/settings", {
            platformName: settings.platformName,
            supportEmail: settings.supportEmail,
            supportPhone: settings.supportPhone,
            allowSelfRegistration: settings.allowSelfRegistration,
            razorpayKeyId: settings.razorpayKeyId,
            razorpayAccountName: settings.razorpayAccountName,
            vaartixSenderEmail: settings.vaartixSenderEmail,
            subscriptionPlans: settings.subscriptionPlans,
          }),
        );
      },
      saveMasterLoadType: (input) =>
        saveBusinessMasterItem("customLoadTypes", activeLoadTypeNames, "lt-biz", "Load type", input),
      toggleMasterLoadType: (id) => toggleBusinessMasterItem("customLoadTypes", id),
      deleteMasterLoadType: (id) => deleteBusinessMasterItem("customLoadTypes", id),
      saveMasterExpenseCategory: (input) =>
        saveBusinessMasterItem(
          "customExpenseCategories",
          activeExpenseCategoryNames,
          "ec-biz",
          "Expense category",
          input,
        ),
      toggleMasterExpenseCategory: (id) =>
        toggleBusinessMasterItem("customExpenseCategories", id),
      deleteMasterExpenseCategory: (id) =>
        deleteBusinessMasterItem("customExpenseCategories", id),
      saveMasterVillage: (input) =>
        saveBusinessMasterItem("customVillages", activeVillageNames, "vl-biz", "Village", input),
      toggleMasterVillage: (id) => toggleBusinessMasterItem("customVillages", id),
      deleteMasterVillage: (id) => deleteBusinessMasterItem("customVillages", id),
      purchaseSubscription: ({ planCode, razorpayOrderId, razorpayPaymentId }) => {
        if (!activeBusiness) throw new Error("Sign in as a Business Owner to subscribe.");
        const plan = platform.platformSettings.subscriptionPlans.find((p) => p.code === planCode);
        if (!plan) throw new Error("Selected subscription plan not found.");
        const today = todayISO();
        const { startsAt, expiresAt } = computeActivationPeriod(
          plan.durationDays,
          activeBusiness.subscription,
          today,
        );
        const sub: BusinessSubscription = {
          id: makeId("sub"),
          planCode: plan.code,
          planLabel: plan.label,
          amountInr: plan.amountInr,
          status: "ACTIVE",
          startsAt,
          expiresAt,
          razorpayOrderId,
          razorpayPaymentId,
          paidAt: today,
        };
        setPlatform((prev) => ({
          ...prev,
          businesses: prev.businesses.map((biz) =>
            biz.id === activeBusiness.id
              ? {
                  ...biz,
                  status: "ACTIVE",
                  subscription: sub,
                  subscriptionHistory: [sub, ...(biz.subscriptionHistory ?? [])],
                }
              : biz,
          ),
        }));
        setAccounts((prev) =>
          prev.map((acc) =>
            acc.businessId === activeBusiness.id ? { ...acc, status: "ACTIVE" } : acc,
          ),
        );
        appendAudit({
          action: "CREATE",
          entityType: "SUBSCRIPTION",
          entityId: sub.id,
          summary: `Purchased ${sub.planCode} (${sub.planLabel}) subscription (₹${sub.amountInr})`,
        });
        return sub;
      },
      adminChangeSubscriptionPlan: ({ businessId, planCode, expiresAt: customExpiresAt }) => {
        if (session?.role !== "SUPER_ADMIN") {
          throw new Error("Only Super Admin can change a business subscription plan.");
        }
        const targetBiz = platform.businesses.find((biz) => biz.id === businessId);
        if (!targetBiz) throw new Error("Business not found.");
        const plan = platform.platformSettings.subscriptionPlans.find((p) => p.code === planCode);
        if (!plan) throw new Error("Selected subscription plan not found.");

        const today = todayISO();
        const { startsAt, expiresAt: calculatedExpiry } = computeActivationPeriod(
          plan.durationDays,
          targetBiz.subscription,
          today,
        );
        const expiresAt = customExpiresAt?.trim()
          ? customExpiresAt.trim().slice(0, 10)
          : calculatedExpiry;
        const isActiveNow = expiresAt >= today;
        const nextAccountStatus: BusinessStatus = isActiveNow ? "ACTIVE" : "INACTIVE";
        const sub: BusinessSubscription = {
          id: makeId("sub"),
          planCode: plan.code,
          planLabel: `${plan.label} (Admin Updated)`,
          amountInr: plan.amountInr,
          status: isActiveNow ? "ACTIVE" : "EXPIRED",
          startsAt,
          expiresAt,
          razorpayOrderId: "admin_plan_change",
          razorpayPaymentId: `admin_${Date.now().toString(36)}`,
          paidAt: today,
        };

        setPlatform((prev) => ({
          ...prev,
          businesses: prev.businesses.map((biz) =>
            biz.id === businessId
              ? {
                  ...biz,
                  status: nextAccountStatus,
                  subscription: sub,
                  subscriptionHistory: [sub, ...(biz.subscriptionHistory ?? [])],
                }
              : biz,
          ),
        }));
        setAccounts((prev) =>
          prev.map((acc) =>
            acc.role === "BUSINESS_OWNER" && acc.businessId === businessId
              ? { ...acc, status: nextAccountStatus }
              : acc,
          ),
        );
        appendAudit({
          action: "UPDATE",
          entityType: "SUBSCRIPTION",
          entityId: sub.id,
          summary: `Super Admin switched plan to ${sub.planCode} (Exp ${sub.expiresAt}) for ${targetBiz.data.settings.businessName}`,
          targetBusiness: { id: businessId, name: targetBiz.data.settings.businessName },
        });
        return sub;
      },
      adminExtendSubscription: ({ businessId, addDays, expiresAt: customExpiresAt }) => {
        if (session?.role !== "SUPER_ADMIN") {
          throw new Error("Only Super Admin can extend subscription deactivation time.");
        }
        const targetBiz = platform.businesses.find((biz) => biz.id === businessId);
        if (!targetBiz) throw new Error("Business not found.");

        const today = todayISO();
        const currentSub = targetBiz.subscription;
        let nextExpiresAt: string;
        if (customExpiresAt?.trim()) {
          nextExpiresAt = customExpiresAt.trim().slice(0, 10);
        } else {
          const days = Number(addDays ?? 0);
          if (!Number.isFinite(days) || days === 0) {
            throw new Error("Specify extension days or pick a new expiry date.");
          }
          const anchor =
            currentSub?.expiresAt && currentSub.expiresAt >= today && days > 0
              ? currentSub.expiresAt
              : currentSub?.expiresAt && days < 0
                ? currentSub.expiresAt
                : today;
          nextExpiresAt = addDaysISO(anchor, days);
        }

        const isActiveNow = nextExpiresAt >= today;
        const nextAccountStatus: BusinessStatus = isActiveNow ? "ACTIVE" : "INACTIVE";
        const basePlan =
          platform.platformSettings.subscriptionPlans.find((p) => p.code === currentSub?.planCode) ??
          platform.platformSettings.subscriptionPlans[0];

        const updatedSub: BusinessSubscription = currentSub
          ? {
              ...currentSub,
              expiresAt: nextExpiresAt,
              status: isActiveNow ? "ACTIVE" : "EXPIRED",
            }
          : {
              id: makeId("sub"),
              planCode: basePlan?.code ?? "1M",
              planLabel: `${basePlan?.label ?? "1 Month Plan"} (Admin Extended)`,
              amountInr: basePlan?.amountInr ?? 499,
              status: isActiveNow ? "ACTIVE" : "EXPIRED",
              startsAt: today,
              expiresAt: nextExpiresAt,
              razorpayOrderId: "admin_extend",
              razorpayPaymentId: `admin_${Date.now().toString(36)}`,
              paidAt: today,
            };

        setPlatform((prev) => ({
          ...prev,
          businesses: prev.businesses.map((biz) => {
            if (biz.id !== businessId) return biz;
            const prevHist = biz.subscriptionHistory ?? [];
            const nextHist = currentSub
              ? prevHist.map((item) => (item.id === currentSub.id ? updatedSub : item))
              : [updatedSub, ...prevHist];
            return {
              ...biz,
              status: nextAccountStatus,
              subscription: updatedSub,
              subscriptionHistory: nextHist,
            };
          }),
        }));
        setAccounts((prev) =>
          prev.map((acc) =>
            acc.role === "BUSINESS_OWNER" && acc.businessId === businessId
              ? { ...acc, status: nextAccountStatus }
              : acc,
          ),
        );
        appendAudit({
          action: isActiveNow ? "ACTIVATE" : "DEACTIVATE",
          entityType: "SUBSCRIPTION",
          entityId: updatedSub.id,
          summary: `Super Admin set expiry to ${updatedSub.expiresAt} (${updatedSub.status}) for ${targetBiz.data.settings.businessName}`,
          targetBusiness: { id: businessId, name: targetBiz.data.settings.businessName },
        });
        return updatedSub;
      },
      runSubscriptionExpirySweep: () => {
        const result = reconcileExpiredSubscriptions(platform.businesses, accounts, todayISO());
        if (result.changed) {
          setPlatform((prev) => ({ ...prev, businesses: result.businesses }));
          setAccounts(result.accounts);
        }
        return result.expiredCount;
      },
      saveCustomer: (input) => {
        const cleanedMobile = normalizeMobile(input.mobile);
        if (!input.name.trim()) throw new Error("Customer name is required.");
        if (cleanedMobile.length !== 10) throw new Error("Enter a valid 10-digit mobile number.");
        if (!input.village.trim()) throw new Error("Village / site location is required.");

        if (input.id) {
          let updated: Customer | null = null;
          updateActiveBusinessData((prev) => ({
            ...prev,
            customers: prev.customers.map((customer) => {
              if (customer.id !== input.id) return customer;
              updated = {
                ...customer,
                name: input.name.trim(),
                mobile: cleanedMobile,
                village: input.village.trim(),
              };
              return updated;
            }),
          }));
          if (!updated) throw new Error("Customer not found.");
          appendAudit({
            action: "UPDATE",
            entityType: "CUSTOMER",
            entityId: input.id,
            summary: `Updated customer ${input.name.trim()} (${cleanedMobile})`,
          });
          syncLiveCall(() =>
            apiPut(`/customers/${input.id}`, {
              name: input.name.trim(),
              mobile: cleanedMobile,
              village: input.village.trim(),
            }),
          );
          return updated;
        }

        const created: Customer = {
          id: makeId("cus"),
          name: input.name.trim(),
          mobile: cleanedMobile,
          village: input.village.trim(),
          createdAt: todayISO(),
        };
        updateActiveBusinessData((prev) => ({ ...prev, customers: [created, ...prev.customers] }));
        appendAudit({
          action: "CREATE",
          entityType: "CUSTOMER",
          entityId: created.id,
          summary: `Added customer ${created.name} (${created.village})`,
          changes: { created: { name: created.name, mobile: created.mobile } },
        });
        syncLiveCall(() =>
          apiPost("/customers", {
            name: created.name,
            mobile: created.mobile,
            village: created.village,
          }),
        );
        return created;
      },
      deleteCustomer: (customerId) => {
        const hasBookings = data.bookings.some((booking) => booking.customerId === customerId);
        if (hasBookings) {
          throw new Error(
            "Cannot delete a customer with existing load bookings. Delete their bookings first.",
          );
        }
        const target = data.customers.find((c) => c.id === customerId);
        updateActiveBusinessData((prev) => ({
          ...prev,
          customers: prev.customers.filter((customer) => customer.id !== customerId),
        }));
        appendAudit({
          action: "DELETE",
          entityType: "CUSTOMER",
          entityId: customerId,
          summary: `Deleted customer ${target?.name ?? customerId}`,
        });
        syncLiveCall(() => apiDelete(`/customers/${customerId}`));
      },
      saveBooking: (input) => {
        if (!input.customerId) throw new Error("Select a customer.");
        if (input.loads <= 0 || input.pricePerLoad <= 0 || input.totalAmount <= 0) {
          throw new Error("Loads, price per load, and total amount must be greater than zero.");
        }

        if (input.id) {
          const existing = data.bookings.find((booking) => booking.id === input.id);
          if (!existing) throw new Error("Booking not found.");
          const existingPaid = getPaidAmount(existing);
          if (input.totalAmount < existingPaid) {
            throw new Error("Total amount cannot be less than already-paid amount.");
          }
          const { vehicleInfo: _prevVehicle, ...existingRest } = existing;
          const updated: Booking = {
            ...existingRest,
            customerId: input.customerId,
            bookingDate: input.bookingDate,
            material: input.material,
            loads: input.loads,
            pricePerLoad: input.pricePerLoad,
            totalAmount: input.totalAmount,
            deliveryStatus: input.deliveryStatus,
            ...(input.vehicleInfo?.trim() ? { vehicleInfo: input.vehicleInfo.trim() } : {}),
            remarks: input.remarks.trim(),
          };
          updateActiveBusinessData((prev) => ({
            ...prev,
            bookings: prev.bookings.map((booking) => (booking.id === input.id ? updated : booking)),
          }));
          appendAudit({
            action: "UPDATE",
            entityType: "BOOKING",
            entityId: input.id,
            summary: `Updated booking ${input.material} (${input.loads} loads, ₹${input.totalAmount})`,
          });
          return updated;
        }

        if (!activeBusiness) throw new Error("No active business session.");
        const initialAmount = input.initialPayment?.amount ?? 0;
        if (initialAmount < 0 || initialAmount > input.totalAmount) {
          throw new Error("Initial advance payment must be between 0 and total booking amount.");
        }

        const nextLoadNumber =
          Math.max(0, ...activeBusiness.data.bookings.map((item) => item.loadNumber ?? 0)) + 1;

        const payments: Payment[] =
          initialAmount > 0 && input.initialPayment
            ? [
                {
                  id: makeId("pay"),
                  amount: initialAmount,
                  date: input.bookingDate,
                  mode: input.initialPayment.mode,
                  notes: input.initialPayment.notes.trim() || "Advance payment",
                  source: "booking",
                },
              ]
            : [];

        const created: Booking = {
          id: makeId("load"),
          customerId: input.customerId,
          loadNumber: nextLoadNumber,
          bookingDate: input.bookingDate,
          material: input.material,
          loads: input.loads,
          pricePerLoad: input.pricePerLoad,
          totalAmount: input.totalAmount,
          deliveryStatus: input.deliveryStatus,
          ...(input.vehicleInfo?.trim() ? { vehicleInfo: input.vehicleInfo.trim() } : {}),
          remarks: input.remarks.trim(),
          payments,
        };

        let createdReceipt: TransactionReceipt | null = null;
        let nextSeq = sequenceRef.current;
        const firstPayment = payments[0];
        if (firstPayment) {
          nextSeq = allocateNextSequence();
          const customer = activeBusiness.data.customers.find(
            (item) => item.id === input.customerId,
          );
          createdReceipt = buildImmutableTransactionReceipt({
            business: activeBusiness,
            booking: created,
            customer,
            payment: firstPayment,
            loadNumber: nextLoadNumber,
            amountPaidThisTx: firstPayment.amount,
            totalPaidAfterTx: firstPayment.amount,
            paymentMode: firstPayment.mode,
            txDate: input.bookingDate,
            sequenceNumber: nextSeq,
          });
          firstPayment.transactionId = createdReceipt.transactionId;
        }

        setPlatform((prev) => ({
          ...prev,
          globalTransactionSequence: Math.max(prev.globalTransactionSequence ?? 0, nextSeq),
          businesses: prev.businesses.map((biz) =>
            biz.id === activeBusiness.id
              ? {
                  ...biz,
                  data: {
                    ...biz.data,
                    bookings: [created, ...biz.data.bookings],
                    ...(createdReceipt
                      ? {
                          transactionReceipts: [
                            createdReceipt,
                            ...(biz.data.transactionReceipts ?? []),
                          ],
                        }
                      : {}),
                  },
                }
              : biz,
          ),
        }));
        appendAudit({
          action: "CREATE",
          entityType: "BOOKING",
          entityId: created.id,
          summary: createdReceipt
            ? `Created load L${String(nextLoadNumber).padStart(2, "0")} (${created.material}, ₹${created.totalAmount}) with receipt ${createdReceipt.transactionId}`
            : `Created load L${String(nextLoadNumber).padStart(2, "0")} (${created.loads} loads of ${created.material}, ₹${created.totalAmount})`,
          changes: {
            created: {
              loadNumber: nextLoadNumber,
              material: created.material,
              loads: created.loads,
              totalAmount: created.totalAmount,
              ...(createdReceipt ? { transactionId: createdReceipt.transactionId } : {}),
            },
          },
        });
        syncLiveCall(() =>
          apiPost("/bookings", {
            customerId: input.customerId,
            bookingDate: input.bookingDate,
            material: input.material,
            loads: input.loads,
            pricePerLoad: input.pricePerLoad,
            totalAmount: input.totalAmount,
            deliveryStatus: input.deliveryStatus,
            vehicleInfo: input.vehicleInfo ?? "",
            remarks: input.remarks ?? "",
            ...(input.initialPayment && input.initialPayment.amount > 0
              ? { initialPayment: input.initialPayment }
              : {}),
          }),
        );
        return created;
      },
      deleteBooking: (bookingId) => {
        const target = data.bookings.find((b) => b.id === bookingId);
        updateActiveBusinessData((prev) => ({
          ...prev,
          bookings: prev.bookings.filter((booking) => booking.id !== bookingId),
        }));
        appendAudit({
          action: "DELETE",
          entityType: "BOOKING",
          entityId: bookingId,
          summary: `Deleted load booking ${target ? `${target.material} (₹${target.totalAmount})` : bookingId}`,
        });
        syncLiveCall(() => apiDelete(`/bookings/${bookingId}`));
      },
      completeDelivery: (bookingId) => {
        const target = data.bookings.find((b) => b.id === bookingId);
        updateActiveBusinessData((prev) => ({
          ...prev,
          bookings: prev.bookings.map((booking) =>
            booking.id === bookingId ? { ...booking, deliveryStatus: "COMPLETED" } : booking,
          ),
        }));
        appendAudit({
          action: "COMPLETE_DELIVERY",
          entityType: "BOOKING",
          entityId: bookingId,
          summary: `Marked delivery COMPLETED for ${target?.material ?? bookingId}`,
          changes: { deliveryStatus: { old: target?.deliveryStatus ?? "PENDING", new: "COMPLETED" } },
        });
        syncLiveCall(() => apiPost(`/bookings/${bookingId}/complete`, {}));
      },
      addBookingPayment: (input) => {
        if (!activeBusiness) throw new Error("No active business session.");
        const bookingIndex = data.bookings.findIndex((item) => item.id === input.bookingId);
        const booking = bookingIndex >= 0 ? data.bookings[bookingIndex] : undefined;
        if (!booking) throw new Error("Booking not found.");
        const remaining = getRemainingAmount(booking);
        if (!Number.isFinite(input.amount) || input.amount <= 0) {
          throw new Error("Enter a payment amount above zero.");
        }
        if (input.amount > remaining) {
          throw new Error("Payment cannot exceed the booking's remaining balance.");
        }

        const loadNumber = booking.loadNumber ?? bookingIndex + 1;
        const seq = allocateNextSequence();
        const payment: Payment = {
          id: makeId("pay"),
          amount: input.amount,
          date: input.date,
          mode: input.mode,
          notes: input.notes.trim() || "Load payment",
          source: "booking",
        };
        const totalPaidAfterTx = getPaidAmount(booking) + payment.amount;
        const customer = data.customers.find((item) => item.id === booking.customerId);
        const receipt = buildImmutableTransactionReceipt({
          business: activeBusiness,
          booking: { ...booking, loadNumber },
          customer,
          payment,
          loadNumber,
          amountPaidThisTx: payment.amount,
          totalPaidAfterTx,
          paymentMode: payment.mode,
          txDate: payment.date,
          sequenceNumber: seq,
        });
        payment.transactionId = receipt.transactionId;

        setPlatform((prev) => ({
          ...prev,
          globalTransactionSequence: Math.max(prev.globalTransactionSequence ?? 0, seq),
          businesses: prev.businesses.map((biz) =>
            biz.id === activeBusiness.id
              ? {
                  ...biz,
                  data: {
                    ...biz.data,
                    bookings: biz.data.bookings.map((item) =>
                      item.id === input.bookingId
                        ? { ...item, loadNumber, payments: [...item.payments, payment] }
                        : item,
                    ),
                    transactionReceipts: [receipt, ...(biz.data.transactionReceipts ?? [])],
                  },
                }
              : biz,
          ),
        }));
        appendAudit({
          action: "CREATE",
          entityType: "PAYMENT",
          entityId: payment.id,
          summary: `Recorded ${payment.mode} payment of ₹${payment.amount} (${receipt.transactionId}) for ${booking.material}`,
        });
        syncLiveCall(() =>
          apiPost("/payments", {
            bookingId: input.bookingId,
            amount: input.amount,
            date: input.date,
            mode: input.mode,
            notes: input.notes,
          }),
        );
        return payment;
      },
      addBulkPayment: (input) => {
        if (!activeBusiness) throw new Error("No active business session.");
        const customerBookings = data.bookings.filter(
          (booking) => booking.customerId === input.customerId,
        );
        const allocations = calculateBulkAllocation(input.amount, customerBookings);
        const allocationMap = new Map(allocations.map((item) => [item.bookingId, item.amount]));
        const bulkId = makeId("bulk");
        const customer = data.customers.find((item) => item.id === input.customerId);

        const createdBulk: BulkPayment = {
          id: bulkId,
          customerId: input.customerId,
          amount: input.amount,
          date: input.date,
          mode: input.mode,
          notes: input.notes.trim() || "Bulk settlement",
          allocations,
        };

        const paymentByBookingId = new Map<string, Payment>();
        const createdReceipts: TransactionReceipt[] = [];
        let lastSeq = sequenceRef.current;

        data.bookings.forEach((booking, idx) => {
          const allocated = allocationMap.get(booking.id);
          if (!allocated) return;
          const loadNumber = booking.loadNumber ?? idx + 1;
          const seq = allocateNextSequence();
          lastSeq = seq;
          const payment: Payment = {
            id: makeId("pay"),
            amount: allocated,
            date: input.date,
            mode: input.mode,
            notes: input.notes.trim() || "Bulk payment allocation",
            source: "bulk",
          };
          const receipt = buildImmutableTransactionReceipt({
            business: activeBusiness,
            booking: { ...booking, loadNumber },
            customer,
            payment,
            loadNumber,
            amountPaidThisTx: allocated,
            totalPaidAfterTx: getPaidAmount(booking) + allocated,
            paymentMode: input.mode,
            txDate: input.date,
            sequenceNumber: seq,
          });
          payment.transactionId = receipt.transactionId;
          paymentByBookingId.set(booking.id, payment);
          createdReceipts.push(receipt);
        });

        setPlatform((prev) => ({
          ...prev,
          globalTransactionSequence: Math.max(prev.globalTransactionSequence ?? 0, lastSeq),
          businesses: prev.businesses.map((biz) =>
            biz.id === activeBusiness.id
              ? {
                  ...biz,
                  data: {
                    ...biz.data,
                    bookings: biz.data.bookings.map((booking, idx) => {
                      const payment = paymentByBookingId.get(booking.id);
                      if (!payment) return booking;
                      return {
                        ...booking,
                        loadNumber: booking.loadNumber ?? idx + 1,
                        payments: [...booking.payments, payment],
                      };
                    }),
                    bulkPayments: [createdBulk, ...biz.data.bulkPayments],
                    transactionReceipts: [
                      ...createdReceipts.slice().reverse(),
                      ...(biz.data.transactionReceipts ?? []),
                    ],
                  },
                }
              : biz,
          ),
        }));

        appendAudit({
          action: "CREATE",
          entityType: "BULK_PAYMENT",
          entityId: createdBulk.id,
          summary: `Recorded ${createdBulk.mode} bulk settlement of ₹${createdBulk.amount} across ${allocations.length} booking(s)`,
        });
        syncLiveCall(() =>
          apiPost("/payments/bulk", {
            customerId: input.customerId,
            amount: input.amount,
            date: input.date,
            mode: input.mode,
            notes: input.notes,
          }),
        );
        return createdBulk;
      },
      receipts,
      issueBookingReceipt: (bookingId) => {
        if (!activeBusiness) throw new Error("No active business session.");
        const bookingIndex = data.bookings.findIndex((item) => item.id === bookingId);
        const booking = bookingIndex >= 0 ? data.bookings[bookingIndex] : undefined;
        if (!booking) throw new Error("Booking not found.");

        const existingReceipts = (activeBusiness.data.transactionReceipts ?? []).filter(
          (item) => item.bookingId === bookingId && item.receiptStatus === "FINALIZED",
        );
        const latestPayment =
          booking.payments.length > 0
            ? (booking.payments[booking.payments.length - 1] ?? null)
            : null;
        if (latestPayment) {
          const matching = existingReceipts.find((item) => item.paymentId === latestPayment.id);
          if (matching) return matching;
        } else {
          const firstExisting = existingReceipts[0];
          if (firstExisting) return firstExisting;
        }

        const totalPaid = getPaidAmount(booking);
        if (totalPaid <= 0 && !latestPayment) {
          throw new Error("Receipt is generated only after a payment is recorded.");
        }
        const loadNumber = booking.loadNumber ?? bookingIndex + 1;
        const seq = allocateNextSequence();
        const customer = data.customers.find((item) => item.id === booking.customerId);
        const receipt = buildImmutableTransactionReceipt({
          business: activeBusiness,
          booking: { ...booking, loadNumber },
          customer,
          payment: latestPayment,
          loadNumber,
          amountPaidThisTx: latestPayment?.amount ?? 0,
          totalPaidAfterTx: totalPaid,
          paymentMode: latestPayment?.mode ?? "UNPAID",
          txDate: latestPayment?.date ?? booking.bookingDate,
          sequenceNumber: seq,
        });

        setPlatform((prev) => ({
          ...prev,
          globalTransactionSequence: Math.max(prev.globalTransactionSequence ?? 0, seq),
          businesses: prev.businesses.map((biz) =>
            biz.id === activeBusiness.id
              ? {
                  ...biz,
                  data: {
                    ...biz.data,
                    bookings: biz.data.bookings.map((item) => {
                      if (item.id !== bookingId) return item;
                      return {
                        ...item,
                        loadNumber,
                        payments: latestPayment
                          ? item.payments.map((p) =>
                              p.id === latestPayment.id
                                ? { ...p, transactionId: receipt.transactionId }
                                : p,
                            )
                          : item.payments,
                      };
                    }),
                    transactionReceipts: [receipt, ...(biz.data.transactionReceipts ?? [])],
                  },
                }
              : biz,
          ),
        }));
        appendAudit({
          action: "CREATE",
          entityType: "TRANSACTION_RECEIPT",
          entityId: receipt.id,
          summary: `Issued immutable receipt ${receipt.transactionId} (${receipt.receiptNumber})`,
        });
        return receipt;
      },
      getLatestReceiptForBooking: (bookingId) => {
        const matches = receipts.filter((item) => item.bookingId === bookingId);
        return matches.find((item) => item.receiptStatus === "FINALIZED") ?? matches[0];
      },
      addReceiptAmendment: (transactionId, reason, details) => {
        if (!activeBusiness || !session) throw new Error("No active business session.");
        const cleanReason = reason.trim();
        if (!cleanReason) throw new Error("Amendment reason is required.");
        const target = (activeBusiness.data.transactionReceipts ?? []).find(
          (item) => item.transactionId === transactionId,
        );
        if (!target) throw new Error("Transaction receipt not found.");

        const amendment: ReceiptAmendment = {
          id: makeId("amd"),
          originalTransactionId: target.transactionId,
          amendedByUserId: session.id,
          amendedByName: session.name,
          reason: cleanReason,
          ...(details?.trim() ? { amendmentDetails: details.trim() } : {}),
          createdAt: new Date().toISOString(),
        };

        updateActiveBusinessData((prev) => ({
          ...prev,
          transactionReceipts: (prev.transactionReceipts ?? []).map((item) =>
            item.transactionId === transactionId
              ? { ...item, amendments: [...(item.amendments ?? []), amendment] }
              : item,
          ),
        }));
        appendAudit({
          action: "UPDATE",
          entityType: "TRANSACTION_RECEIPT",
          entityId: target.id,
          summary: `Added amendment note to ${target.transactionId}: ${cleanReason}`,
        });
        return amendment;
      },
      cancelTransactionReceipt: (transactionId, reason) => {
        if (!activeBusiness || !session) throw new Error("No active business session.");
        const target = (activeBusiness.data.transactionReceipts ?? []).find(
          (item) => item.transactionId === transactionId,
        );
        if (!target) throw new Error("Transaction receipt not found.");
        if (target.receiptStatus === "CANCELLED") return target;

        const cleanReason = reason?.trim() || "Cancelled by business owner";
        const cancellationNote: ReceiptAmendment = {
          id: makeId("amd"),
          originalTransactionId: target.transactionId,
          amendedByUserId: session.id,
          amendedByName: session.name,
          reason: `Receipt Cancelled: ${cleanReason}`,
          createdAt: new Date().toISOString(),
        };
        const cancelled: TransactionReceipt = {
          ...target,
          receiptStatus: "CANCELLED",
          amendments: [...(target.amendments ?? []), cancellationNote],
        };

        updateActiveBusinessData((prev) => ({
          ...prev,
          transactionReceipts: (prev.transactionReceipts ?? []).map((item) =>
            item.transactionId === transactionId ? cancelled : item,
          ),
        }));
        appendAudit({
          action: "UPDATE",
          entityType: "TRANSACTION_RECEIPT",
          entityId: target.id,
          summary: `Cancelled receipt ${target.transactionId} (${cleanReason}); sequence retired permanently`,
        });
        return cancelled;
      },
      verifyReceiptPublic: (identifier, token) => {
        const cleanId = identifier.trim().toUpperCase();
        const allReceipts = platform.businesses.flatMap(
          (biz) => biz.data.transactionReceipts ?? [],
        );
        const match = allReceipts.find(
          (item) =>
            item.transactionId.toUpperCase() === cleanId ||
            item.verificationToken === identifier.trim(),
        );
        if (!match) {
          return {
            verificationStatus: "NOT FOUND",
            message: "No receipt matches this Transaction ID or verification token.",
            receipt: null,
            signatureValid: false,
          };
        }

        const expectedHash = computeCanonicalReceiptHash(match);
        const hashValid = expectedHash === match.receiptHash;
        const tokenValid = !token || token === match.verificationToken;

        if (!hashValid || !tokenValid) {
          return {
            verificationStatus: "MISMATCH DETECTED",
            message:
              "Verification token or canonical integrity hash does not match the original server record.",
            receipt: match,
            signatureValid: false,
          };
        }
        if (match.receiptStatus === "CANCELLED") {
          return {
            verificationStatus: "CANCELLED",
            message: "This receipt was cancelled by the tractor owner and is no longer valid.",
            receipt: match,
            signatureValid: true,
          };
        }
        return {
          verificationStatus: "VERIFIED",
          message: match.paymentConfirmed
            ? "Authentic receipt verified against original server records (Payment Confirmed)."
            : "Authentic booking receipt verified. Note: payment has not been confirmed yet (UNPAID).",
          receipt: match,
          signatureValid: true,
        };
      },
      saveExpense: (input) => {
        if (!Number.isFinite(input.amount) || input.amount <= 0) {
          throw new Error("Expense amount must be greater than zero.");
        }
        if (!input.description.trim()) throw new Error("Expense description is required.");

        if (input.id) {
          let updated: VehicleExpense | null = null;
          updateActiveBusinessData((prev) => ({
            ...prev,
            expenses: prev.expenses.map((expense) => {
              if (expense.id !== input.id) return expense;
              updated = {
                ...expense,
                date: input.date,
                type: input.type,
                amount: input.amount,
                description: input.description.trim(),
              };
              return updated;
            }),
          }));
          if (!updated) throw new Error("Expense not found.");
          appendAudit({
            action: "UPDATE",
            entityType: "EXPENSE",
            entityId: input.id,
            summary: `Updated ${input.type} expense (₹${input.amount})`,
          });
          syncLiveCall(() =>
            apiPut(`/expenses/${input.id}`, {
              date: input.date,
              type: input.type,
              amount: input.amount,
              description: input.description.trim(),
            }),
          );
          return updated;
        }

        const created: VehicleExpense = {
          id: makeId("exp"),
          date: input.date,
          type: input.type,
          amount: input.amount,
          description: input.description.trim(),
        };
        updateActiveBusinessData((prev) => ({ ...prev, expenses: [created, ...prev.expenses] }));
        appendAudit({
          action: "CREATE",
          entityType: "EXPENSE",
          entityId: created.id,
          summary: `Recorded ${created.type} expense of ₹${created.amount} (${created.description})`,
        });
        syncLiveCall(() =>
          apiPost("/expenses", {
            date: created.date,
            type: created.type,
            amount: created.amount,
            description: created.description,
          }),
        );
        return created;
      },
      deleteExpense: (expenseId) => {
        const target = data.expenses.find((e) => e.id === expenseId);
        updateActiveBusinessData((prev) => ({
          ...prev,
          expenses: prev.expenses.filter((expense) => expense.id !== expenseId),
        }));
        appendAudit({
          action: "DELETE",
          entityType: "EXPENSE",
          entityId: expenseId,
          summary: `Deleted expense ${target ? `${target.type} (₹${target.amount})` : expenseId}`,
        });
        syncLiveCall(() => apiDelete(`/expenses/${expenseId}`));
      },
      updateSettings: (settings) => {
        const cleanedMobile = normalizeMobile(settings.mobile);
        if (cleanedMobile.length !== 10) {
          throw new Error("Enter a valid 10-digit Business Mobile number.");
        }
        const oldMobile = data.settings.mobile;
        updateActiveBusinessData((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            mobile: cleanedMobile,
          },
        }));
        if (session) {
          setAccounts((prev) =>
            prev.map((acc) =>
              acc.id === session.id ? { ...acc, mobile: cleanedMobile } : acc,
            ),
          );
          setSessionState((prev) => (prev ? { ...prev, mobile: cleanedMobile } : null));
        }
        appendAudit({
          action: "UPDATE",
          entityType: "BUSINESS_SETTINGS",
          entityId: activeBusiness?.id ?? null,
          summary: `Updated business mobile (${oldMobile} -> ${cleanedMobile})`,
          changes: { mobile: { old: oldMobile, new: cleanedMobile } },
        });
        syncLiveCall(() => apiPut("/settings", { mobile: cleanedMobile }));
      },
      resetDemo: () => {
        const fresh = createDemoPlatformState();
        sequenceRef.current = fresh.globalTransactionSequence ?? 0;
        setPlatform(fresh);
        setAccounts(createDemoAccounts());
      },
    }),
    [
      accounts,
      activeBusiness,
      activeExpenseCategoryNames,
      activeLoadTypeNames,
      activeVillageNames,
      applyLiveLogin,
      auditLogs,
      businessExpenseCategories,
      businessLoadTypes,
      businessVillages,
      data,
      defaultExpenseCategories,
      globalLoadTypes,
      liveMode,
      pendingOtps,
      platform,
      ready,
      receipts,
      refreshLiveWorkspace,
      session,
      sessionReady,
      syncLiveCall,
    ],
  );

  return <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>;
}

export function useDemoStore(): DemoStoreValue {
  const value = useContext(DemoStoreContext);
  if (!value) throw new Error("useDemoStore must be used inside DemoStoreProvider.");
  return value;
}
