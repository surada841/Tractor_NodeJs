import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, KeyRound, Lock, MailCheck, Save } from "lucide-react";
import { toast } from "sonner";

import { PlatformSupportCard } from "@/components/tractor/platform-support-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  extractApiError,
  isLiveApiMode,
  liveChangePassword,
  liveChangePasswordOtp,
} from "@/lib/api/live-sync";
import { exportAllOwnerDataCsv } from "@/lib/tractor/csv";
import { MobileInput } from "@/components/tractor/mobile-input";
import { PasswordInput } from "@/components/tractor/password-input";
import { useDemoStore } from "@/lib/tractor/demo-store";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [{ title: "Settings — Tractor Management" }],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const {
    data,
    session,
    updateSettings,
    requestChangePasswordOtp,
    changeOwnPassword,
  } = useDemoStore();

  const [mobile, setMobile] = useState(data.settings.mobile);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [cpVerificationId, setCpVerificationId] = useState<string | null>(null);
  const [cpOtp, setCpOtp] = useState("");

  useEffect(() => {
    setMobile(data.settings.mobile);
  }, [data.settings.mobile]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      updateSettings({
        ...data.settings,
        mobile: mobile.trim(),
      });
      toast.success("Business mobile number updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update mobile number");
    }
  };

  const handleSendPasswordOtp = async () => {
    try {
      if (isLiveApiMode()) {
        const res = await liveChangePasswordOtp();
        setCpVerificationId(res.verificationId);
        setCpOtp("");
        toast.success(`Vaartix Email OTP sent to ${res.email}. Enter the 6-digit OTP.`);
        return;
      }
      const res = requestChangePasswordOtp();
      setCpVerificationId(res.verificationId);
      setCpOtp(res.demoOtp);
      toast.success(`Vaartix Email OTP sent to ${res.email}: ${res.demoOtp}`);
    } catch (error) {
      toast.error(extractApiError(error, "Could not send Email OTP"));
    }
  };

  const handlePasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newPassword.trim() || !confirmPassword.trim()) {
      toast.error("New password cannot be blank.");
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      toast.error("New password and confirm password do not match.");
      return;
    }
    if (!cpVerificationId) {
      toast.error("Please click 'Send Email OTP' first to verify via Vaartix.");
      return;
    }
    try {
      if (isLiveApiMode()) {
        await liveChangePassword({
          currentPassword,
          newPassword,
          verificationId: cpVerificationId,
          otp: cpOtp.trim(),
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setCpVerificationId(null);
        setCpOtp("");
        toast.success("Password updated successfully");
        return;
      }
      changeOwnPassword(currentPassword, newPassword, {
        verificationId: cpVerificationId,
        otp: cpOtp,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setCpVerificationId(null);
      setCpOtp("");
      toast.success("Password updated successfully");
    } catch (error) {
      toast.error(extractApiError(error, "Could not update password"));
    }
  };

  const handleDownloadAllCsv = () => {
    const filename = exportAllOwnerDataCsv(data);
    toast.success(`Exported complete business backup: ${filename}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Business Settings</h1>
          <p className="text-sm text-slate-500">
            View your registered business details, update mobile number, manage password security,
            and download CSV backups.
          </p>
        </div>
        <Button onClick={handleDownloadAllCsv} className="w-full sm:w-auto">
          <Download className="mr-1.5 size-4" />
          Download All My Data (CSV)
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="size-4 text-slate-400" />
                Business Profile
              </CardTitle>
              <CardDescription>
                Registered details are locked after signup; only your Business Mobile number can be
                edited.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="set-bname">Business Name (Locked)</Label>
                    <Input
                      id="set-bname"
                      value={data.settings.businessName}
                      disabled
                      className="bg-slate-50 text-slate-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="set-owner">Owner Name (Locked)</Label>
                    <Input
                      id="set-owner"
                      value={data.settings.ownerName}
                      disabled
                      className="bg-slate-50 text-slate-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="set-mobile">Business Mobile (Editable)</Label>
                    <MobileInput
                      id="set-mobile"
                      value={mobile}
                      onChange={setMobile}
                      placeholder="10-digit mobile number"
                      required
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="set-email">Registered Email (Locked)</Label>
                    <Input
                      id="set-email"
                      type="email"
                      value={data.settings.email}
                      disabled
                      className="bg-slate-50 text-slate-600"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="set-addr">Yard / Office Address (Locked)</Label>
                    <Textarea
                      id="set-addr"
                      rows={2}
                      value={data.settings.address || "—"}
                      disabled
                      className="bg-slate-50 text-slate-600"
                    />
                  </div>
                </div>
                <Button type="submit">
                  <Save className="mr-1.5 size-4" />
                  Update Mobile Number
                </Button>
              </form>
            </CardContent>
          </Card>

          <PlatformSupportCard />
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="size-4 text-amber-600" />
                Change Password (Vaartix Email OTP)
              </CardTitle>
              <CardDescription>
                Requires old password + Email OTP sent to {session?.email || session?.mobile}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordReset} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="set-cur-pass">Old Password</Label>
                  <PasswordInput
                    id="set-cur-pass"
                    placeholder="Enter old password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-new-pass">New Password</Label>
                  <PasswordInput
                    id="set-new-pass"
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-conf-pass">Confirm New Password</Label>
                  <PasswordInput
                    id="set-conf-pass"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <MailCheck className="size-3.5 text-amber-600" />
                      Vaartix Email Verification
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={handleSendPasswordOtp}
                    >
                      {cpVerificationId ? "Resend OTP" : "Send Email OTP"}
                    </Button>
                  </div>
                  {cpVerificationId && (
                    <div className="space-y-1">
                      <Input
                        placeholder="Enter 6-digit OTP"
                        value={cpOtp}
                        onChange={(e) => setCpOtp(e.target.value)}
                        maxLength={6}
                        required
                      />
                    </div>
                  )}
                </div>

                <Button type="submit" className="w-full">
                  <KeyRound className="mr-1.5 size-4" />
                  Verify OTP & Update Password
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
