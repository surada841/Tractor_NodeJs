import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CreditCard, KeyRound, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { MobileInput } from "@/components/tractor/mobile-input";
import { PasswordInput } from "@/components/tractor/password-input";
import { useDemoStore } from "@/lib/tractor/demo-store";

export const Route = createFileRoute("/super-admin/settings")({
  head: () => ({
    meta: [{ title: "Platform Settings — Super Admin" }],
  }),
  component: SuperAdminSettingsPage,
});

function SuperAdminSettingsPage() {
  const { platformSettings, session, updatePlatformSettings, changeOwnPassword } =
    useDemoStore();
  const [platformName, setPlatformName] = useState(platformSettings.platformName);
  const [supportEmail, setSupportEmail] = useState(platformSettings.supportEmail);
  const [supportPhone, setSupportPhone] = useState(platformSettings.supportPhone);
  const [allowSelfRegistration, setAllowSelfRegistration] = useState(
    platformSettings.allowSelfRegistration,
  );
  const [razorpayKeyId, setRazorpayKeyId] = useState(platformSettings.razorpayKeyId);
  const [razorpayAccountName, setRazorpayAccountName] = useState(
    platformSettings.razorpayAccountName,
  );
  const [vaartixSenderEmail, setVaartixSenderEmail] = useState(
    platformSettings.vaartixSenderEmail,
  );
  const [subscriptionPlans, setSubscriptionPlans] = useState(platformSettings.subscriptionPlans);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    setPlatformName(platformSettings.platformName);
    setSupportEmail(platformSettings.supportEmail);
    setSupportPhone(platformSettings.supportPhone);
    setAllowSelfRegistration(platformSettings.allowSelfRegistration);
    setRazorpayKeyId(platformSettings.razorpayKeyId);
    setRazorpayAccountName(platformSettings.razorpayAccountName);
    setVaartixSenderEmail(platformSettings.vaartixSenderEmail);
    setSubscriptionPlans(platformSettings.subscriptionPlans);
  }, [platformSettings]);

  const handleSavePlatformSupport = (event: React.FormEvent) => {
    event.preventDefault();
    if (!platformName.trim()) {
      toast.error("Platform name is required");
      return;
    }
    updatePlatformSettings({
      ...platformSettings,
      platformName: platformName.trim(),
      supportEmail: supportEmail.trim(),
      supportPhone: supportPhone.trim(),
      allowSelfRegistration,
      defaultCurrency: "INR",
    });
    toast.success("Platform name & support contact details saved");
  };

  const handleSavePaymentOtp = (event: React.FormEvent) => {
    event.preventDefault();
    updatePlatformSettings({
      ...platformSettings,
      razorpayKeyId: razorpayKeyId.trim() || "rzp_test_superadmin_demo",
      razorpayAccountName: razorpayAccountName.trim() || platformSettings.platformName,
      vaartixSenderEmail: vaartixSenderEmail.trim() || "noreply@tractorsaas.in",
      subscriptionPlans,
    });
    toast.success("Razorpay merchant, Vaartix OTP & subscription plans saved");
  };

  const handlePasswordReset = (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password do not match.");
      return;
    }
    try {
      changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Super Admin password updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update password");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Platform Settings
        </h1>
        <p className="text-xs text-slate-500 sm:text-sm">
          Global SaaS branding, registration policy, and demo environment controls.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-4 text-indigo-600" />
                Platform &amp; Support Details
              </CardTitle>
              <CardDescription>
                Visible to Tractor Owners for technical support and manual subscription inquiries
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSavePlatformSupport} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="plat-name">Platform Name</Label>
                  <Input
                    id="plat-name"
                    value={platformName}
                    onChange={(e) => setPlatformName(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="plat-email">Support Email</Label>
                    <Input
                      id="plat-email"
                      type="email"
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="plat-phone">Support Mobile</Label>
                    <MobileInput
                      id="plat-phone"
                      value={supportPhone}
                      onChange={setSupportPhone}
                      placeholder="10-digit mobile number"
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5">
                  <div className="space-y-0.5 pr-4">
                    <Label htmlFor="plat-reg" className="text-sm font-medium">
                      Allow New Business Registration
                    </Label>
                    <p className="text-xs text-slate-500">
                      Controls whether new Business Owners can self-register on the login page.
                    </p>
                  </div>
                  <Switch
                    id="plat-reg"
                    checked={allowSelfRegistration}
                    onCheckedChange={setAllowSelfRegistration}
                  />
                </div>

                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                  <Save className="mr-1.5 size-4" />
                  Save Platform &amp; Support Details
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-indigo-200/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="size-4 text-indigo-600" />
                Super Admin Razorpay Merchant &amp; Vaartix Email OTP
              </CardTitle>
              <CardDescription>
                Configure Razorpay merchant payout credentials, OTP sender, and plan pricing
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSavePaymentOtp} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="rzp-key" className="text-xs">
                      Razorpay Key ID (Super Admin Account)
                    </Label>
                    <Input
                      id="rzp-key"
                      value={razorpayKeyId}
                      onChange={(e) => setRazorpayKeyId(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rzp-acc" className="text-xs">
                      Razorpay Account Name
                    </Label>
                    <Input
                      id="rzp-acc"
                      value={razorpayAccountName}
                      onChange={(e) => setRazorpayAccountName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="vaartix-from" className="text-xs">
                      Vaartix Free Plan Sender Email (5,000 emails/mo)
                    </Label>
                    <Input
                      id="vaartix-from"
                      type="email"
                      value={vaartixSenderEmail}
                      onChange={(e) => setVaartixSenderEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-2 pt-1 sm:grid-cols-4">
                  {subscriptionPlans.map((plan, idx) => (
                    <div key={plan.code} className="space-y-1">
                      <Label className="text-[11px]">{plan.label} (INR)</Label>
                      <Input
                        type="number"
                        min="1"
                        value={plan.amountInr}
                        onChange={(e) => {
                          const amount = Math.max(1, Number(e.target.value) || 0);
                          setSubscriptionPlans((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, amountInr: amount } : item)),
                          );
                        }}
                      />
                    </div>
                  ))}
                </div>

                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                  <Save className="mr-1.5 size-4" />
                  Save Razorpay &amp; OTP Settings
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="size-4 text-indigo-600" />
                Reset Super Admin Password
              </CardTitle>
              <CardDescription>
                Change password for {session?.name} ({session?.email})
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordReset} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sa-cur-pass">Current Password</Label>
                  <PasswordInput
                    id="sa-cur-pass"
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sa-new-pass">New Password</Label>
                  <PasswordInput
                    id="sa-new-pass"
                    placeholder="Minimum 4 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={4}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sa-conf-pass">Confirm New Password</Label>
                  <PasswordInput
                    id="sa-conf-pass"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    minLength={4}
                    required
                  />
                </div>
                <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700">
                  <KeyRound className="mr-1.5 size-4" />
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
