import type {
  BusinessStatus,
  BusinessSubscription,
  DemoAccount,
  OwnerModuleKey,
  PlatformSettings,
  RegisteredBusiness,
  SubscriptionPlanCode,
} from "@/lib/tractor/types";
import { apiGet, apiPost, apiPut } from "./client";

export interface SuperAdminChangePlanInput {
  planCode: SubscriptionPlanCode;
  expiresAt?: string;
  notes?: string;
}

export interface SuperAdminExtendSubscriptionInput {
  addDays?: number;
  expiresAt?: string;
  notes?: string;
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

export interface PublicPlatformSupport {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  allowSelfRegistration: boolean;
}

export interface PlatformDashboardMetrics {
  totalBusinesses: number;
  activeBusinesses: number;
  inactiveBusinesses: number;
  totalUsers: number;
  totalCustomers: number;
  totalBookings: number;
  totalIncome: number;
  totalExpenses: number;
  totalReceivables: number;
}

export const superAdminService = {
  dashboard: () => apiGet<PlatformDashboardMetrics>("/super-admin/dashboard"),
  listBusinesses: () => apiGet<RegisteredBusiness[]>("/super-admin/businesses"),
  getBusiness: (businessId: string) =>
    apiGet<RegisteredBusiness>(`/super-admin/businesses/${businessId}`),
  activateBusiness: (businessId: string) =>
    apiPost<{ status: BusinessStatus }, Record<string, never>>(
      `/super-admin/businesses/${businessId}/activate`,
      {},
    ),
  deactivateBusiness: (businessId: string) =>
    apiPost<{ status: BusinessStatus }, Record<string, never>>(
      `/super-admin/businesses/${businessId}/deactivate`,
      {},
    ),
  updateOwnerModules: (ownerAllowedModules: OwnerModuleKey[]) =>
    apiPut<{ ownerAllowedModules: OwnerModuleKey[] }, { ownerAllowedModules: OwnerModuleKey[] }>(
      "/super-admin/owner-modules",
      { ownerAllowedModules },
    ),
  createOwner: (input: SuperAdminCreateOwnerInput) =>
    apiPost<DemoAccount, SuperAdminCreateOwnerInput>("/super-admin/users", input),
  resetUserPassword: (userId: string, newPassword: string) =>
    apiPost<{ success: boolean }, { newPassword: string }>(
      `/super-admin/users/${userId}/reset-password`,
      { newPassword },
    ),
  getPublicSupport: () => apiGet<PublicPlatformSupport>("/platform/support"),
  getSettings: () => apiGet<PlatformSettings>("/super-admin/settings"),
  updateSettings: (settings: PlatformSettings) =>
    apiPut<PlatformSettings, PlatformSettings>("/super-admin/settings", settings),
  changeBusinessPlan: (businessId: string, input: SuperAdminChangePlanInput) =>
    apiPost<BusinessSubscription, SuperAdminChangePlanInput>(
      `/super-admin/subscriptions/${businessId}/change-plan`,
      input,
    ),
  extendBusinessSubscription: (businessId: string, input: SuperAdminExtendSubscriptionInput) =>
    apiPost<BusinessSubscription, SuperAdminExtendSubscriptionInput>(
      `/super-admin/subscriptions/${businessId}/extend`,
      input,
    ),
  runExpirySweep: () =>
    apiPost<{ expiredCount: number }, Record<string, never>>(
      "/super-admin/subscriptions/run-expiry-sweep",
      {},
    ),
};
