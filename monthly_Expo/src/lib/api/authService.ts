import type { DemoRole } from "@/lib/tractor/types";
import { apiPost } from "./client";

export interface AuthPayload {
  identifier: string;
  mobile?: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    name: string;
    mobile: string;
    email: string;
    role: DemoRole;
    businessId: string | null;
  };
}

export interface RegistrationPayload {
  fullName: string;
  businessName?: string;
  mobile: string;
  email: string;
  password: string;
}

export const authService = {
  login: (payload: AuthPayload) => apiPost<AuthResponse, AuthPayload>("/auth/login", payload),
  register: (payload: RegistrationPayload) =>
    apiPost<{ verificationId: string }, RegistrationPayload>("/auth/register", payload),
  verifyOtp: (verificationId: string, otp: string) =>
    apiPost<AuthResponse, { verificationId: string; otp: string }>("/auth/verify", {
      verificationId,
      otp,
    }),
  forgotPassword: (email: string) =>
    apiPost<{ verificationId: string }, { email: string }>("/auth/forgot-password", { email }),
  resetPasswordWithOtp: (verificationId: string, otp: string, newPassword: string) =>
    apiPost<{ success: boolean }, { verificationId: string; otp: string; newPassword: string }>(
      "/auth/reset-password",
      { verificationId, otp, newPassword },
    ),
  requestChangePasswordOtp: () =>
    apiPost<{ verificationId: string }, Record<string, never>>("/auth/change-password/otp", {}),
  changePassword: (
    currentPassword: string,
    newPassword: string,
    verificationId?: string,
    otp?: string,
  ) =>
    apiPost<
      { success: boolean },
      { currentPassword: string; newPassword: string; verificationId?: string; otp?: string }
    >("/auth/change-password", {
      currentPassword,
      newPassword,
      ...(verificationId !== undefined ? { verificationId } : {}),
      ...(otp !== undefined ? { otp } : {}),
    }),
};
