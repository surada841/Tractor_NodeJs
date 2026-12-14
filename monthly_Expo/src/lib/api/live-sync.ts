import axios from "axios";

import type {
  AuditLogEntry,
  DemoAccount,
  MasterLoadType,
  PlatformSettings,
  RegisteredBusiness,
} from "@/lib/tractor/types";
import { apiClient, apiGet, apiPost, configureApiClientAuth } from "./client";

const TOKEN_KEY = "tractor_access_token";

export function isLiveApiMode(): boolean {
  return import.meta.env.MODE !== "test" && Boolean(import.meta.env["VITE_API_BASE_URL"]);
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
    else window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage quota / privacy mode failures.
  }
}

export function extractApiError(error: unknown, fallback = "Request failed."): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { detail?: string; message?: string; title?: string } | undefined;
    if (data?.detail) return data.detail;
    if (data?.message) return data.message;
    if (error.message) return error.message;
  }
  return error instanceof Error ? error.message : fallback;
}

export interface LiveUserDto {
  id: string;
  name: string;
  role: "SUPER_ADMIN" | "BUSINESS_OWNER";
  status: "ACTIVE" | "INACTIVE";
  email: string;
  mobile: string;
  businessId: string | null;
}

export interface LiveOwnerWorkspaceDto {
  business: RegisteredBusiness;
  platformSettings: PlatformSettings;
  globalLoadTypes: MasterLoadType[];
  auditLogs: AuditLogEntry[];
}

export interface LiveSuperAdminWorkspaceDto {
  businesses: RegisteredBusiness[];
  accounts: DemoAccount[];
  platformSettings: PlatformSettings;
  globalLoadTypes: MasterLoadType[];
  auditLogs: AuditLogEntry[];
}

export function initLiveApiAuth(onUnauthorized: () => void): void {
  configureApiClientAuth({
    getToken: () => getStoredToken(),
    onUnauthorized: () => {
      setStoredToken(null);
      onUnauthorized();
    },
  });
}

export async function fetchPublicSupport(): Promise<{
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  allowSelfRegistration: boolean;
}> {
  return apiGet("/platform/support");
}

export async function liveLogin(identifier: string, password: string): Promise<LiveUserDto> {
  const res = await apiPost<{ accessToken: string; user: LiveUserDto }, { identifier: string; password: string }>(
    "/auth/login",
    { identifier, password },
  );
  setStoredToken(res.accessToken);
  return res.user;
}

export interface LiveOtpSentDto {
  verificationId: string;
  email: string;
  provider: string;
}

export async function liveRegister(input: {
  fullName: string;
  businessName?: string;
  mobile: string;
  email: string;
  password: string;
}): Promise<LiveOtpSentDto> {
  return apiPost<LiveOtpSentDto, typeof input>("/auth/register", input);
}

export async function liveVerifyRegister(
  verificationId: string,
  otp: string,
): Promise<LiveUserDto> {
  const res = await apiPost<
    { accessToken: string; user: LiveUserDto },
    { verificationId: string; otp: string }
  >("/auth/verify", { verificationId, otp });
  setStoredToken(res.accessToken);
  return res.user;
}

export async function liveForgotPassword(email: string): Promise<LiveOtpSentDto> {
  return apiPost<LiveOtpSentDto, { email: string }>("/auth/forgot-password", { email });
}

export async function liveResetPassword(
  verificationId: string,
  otp: string,
  newPassword: string,
): Promise<void> {
  await apiPost("/auth/reset-password", { verificationId, otp, newPassword });
}

export async function liveChangePasswordOtp(): Promise<LiveOtpSentDto> {
  return apiPost<LiveOtpSentDto, Record<string, never>>("/auth/change-password/otp", {});
}

export async function liveChangePassword(input: {
  currentPassword: string;
  newPassword: string;
  verificationId?: string;
  otp?: string;
}): Promise<void> {
  await apiPost("/auth/change-password", input);
}

export async function liveFetchMe(): Promise<LiveUserDto> {
  return apiGet<LiveUserDto>("/auth/me");
}

export async function liveFetchOwnerWorkspace(): Promise<LiveOwnerWorkspaceDto> {
  return apiGet<LiveOwnerWorkspaceDto>("/workspace");
}

export async function liveFetchSuperAdminWorkspace(): Promise<LiveSuperAdminWorkspaceDto> {
  return apiGet<LiveSuperAdminWorkspaceDto>("/super-admin/workspace");
}

export async function liveMutate<T>(
  request: () => Promise<T>,
  onSuccess?: () => Promise<void>,
): Promise<T> {
  const result = await request();
  if (onSuccess) {
    await onSuccess();
  }
  return result;
}

export { apiClient };
