import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
  Sparkles,
  Tractor,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  extractApiError,
  isLiveApiMode,
  liveForgotPassword,
  liveLogin,
  liveRegister,
  liveResetPassword,
  liveVerifyRegister,
} from "@/lib/api/live-sync";
import { MobileInput } from "@/components/tractor/mobile-input";
import { useDemoStore, type DemoSession } from "@/lib/tractor/demo-store";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [{ title: "Sign In — monthly_Expo" }],
  }),
  component: LoginPage,
});

function LoginPage() {
  const {
    platformSettings,
    session,
    sessionReady,
    loginWithCredentials,
    applyLiveLogin,
    registerDemoAccount,
    verifyDemoOtp,
    requestForgotPasswordOtp,
    resetPasswordWithOtp,
  } = useDemoStore();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [regMobile, setRegMobile] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");

  // Forgot Password state (Vaartix Email OTP)
  const [forgotOpen, setForgotOpen] = useState(false);
  const [fpEmail, setFpEmail] = useState("");
  const [fpVerificationId, setFpVerificationId] = useState<string | null>(null);
  const [fpOtp, setFpOtp] = useState("");
  const [fpNewPassword, setFpNewPassword] = useState("");
  const [fpConfirmPassword, setFpConfirmPassword] = useState("");
  const [showFpPassword, setShowFpPassword] = useState(false);

  const redirectForSession = (nextSession: DemoSession) => {
    if (nextSession.role === "SUPER_ADMIN") {
      void navigate({ to: "/super-admin/dashboard" });
    } else {
      void navigate({ to: "/dashboard" });
    }
  };

  useEffect(() => {
    if (sessionReady && session) {
      redirectForSession(session);
    }
  }, [session, sessionReady]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoginError(null);
    try {
      if (isLiveApiMode()) {
        const user = await liveLogin(identifier, password);
        const signed = await applyLiveLogin(user);
        toast.success(`Signed in as ${signed.name} (${signed.roleLabel})`);
        redirectForSession(signed);
        return;
      }
      const signed = loginWithCredentials(identifier, password);
      toast.success(`Signed in as ${signed.name} (${signed.roleLabel})`);
      redirectForSession(signed);
    } catch (error) {
      const msg = extractApiError(error, "Sign in failed");
      setLoginError(msg);
      toast.error(msg);
    }
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (isLiveApiMode()) {
        const payload = {
          fullName: fullName.trim(),
          ...(businessName.trim() ? { businessName: businessName.trim() } : {}),
          mobile: regMobile.trim(),
          email: regEmail.trim(),
          password: regPassword,
        };
        const res = await liveRegister(payload);
        setVerificationId(res.verificationId);
        setOtp("");
        toast.success(`Vaartix Email OTP sent to ${res.email}. Enter the 6-digit OTP to verify.`);
        return;
      }
      const res = registerDemoAccount({
        fullName,
        businessName,
        mobile: regMobile,
        email: regEmail,
        password: regPassword,
      });
      setVerificationId(res.verificationId);
      setOtp(res.demoOtp);
      toast.success(`Vaartix Email OTP sent to ${regEmail}: ${res.demoOtp}`);
    } catch (error) {
      toast.error(extractApiError(error, "Registration failed"));
    }
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!verificationId) return;
    try {
      if (isLiveApiMode()) {
        const user = await liveVerifyRegister(verificationId, otp.trim());
        const signed = await applyLiveLogin(user);
        toast.success(`Welcome, ${signed.name}! Your business workspace is saved in PostgreSQL.`);
        redirectForSession(signed);
        return;
      }
      const signed = verifyDemoOtp(verificationId, otp);
      toast.success(`Welcome, ${signed.name}! Your business workspace is ready.`);
      redirectForSession(signed);
    } catch (error) {
      toast.error(extractApiError(error, "OTP verification failed"));
    }
  };

  const handleSendForgotOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (isLiveApiMode()) {
        const res = await liveForgotPassword(fpEmail.trim());
        setFpVerificationId(res.verificationId);
        setFpOtp("");
        toast.success(`Vaartix Email OTP sent to ${res.email}. Enter the 6-digit OTP.`);
        return;
      }
      const res = requestForgotPasswordOtp(fpEmail);
      setFpVerificationId(res.verificationId);
      setFpOtp(res.demoOtp);
      toast.success(`Vaartix Email OTP sent to ${res.email}: ${res.demoOtp}`);
    } catch (error) {
      toast.error(extractApiError(error, "Could not send Email OTP"));
    }
  };

  const handleResetForgotPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!fpVerificationId) return;
    if (fpNewPassword !== fpConfirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    try {
      if (isLiveApiMode()) {
        await liveResetPassword(fpVerificationId, fpOtp.trim(), fpNewPassword);
        toast.success("Password reset successfully. Sign in with your new password.");
        setForgotOpen(false);
        setFpVerificationId(null);
        setFpOtp("");
        setFpNewPassword("");
        setFpConfirmPassword("");
        return;
      }
      resetPasswordWithOtp(fpVerificationId, fpOtp, fpNewPassword);
      toast.success("Password reset successfully. Sign in with your new password.");
      setForgotOpen(false);
      setFpVerificationId(null);
      setFpOtp("");
      setFpNewPassword("");
      setFpConfirmPassword("");
    } catch (error) {
      toast.error(extractApiError(error, "Password reset failed"));
    }
  };

  const darkInputClass =
    "border-slate-700/80 bg-slate-950/75 text-white placeholder:text-slate-500 focus-visible:border-amber-400 focus-visible:ring-amber-400/30";

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-gradient-to-br from-slate-950 via-[#0d1229] to-slate-900 px-3 py-6 text-slate-100 sm:px-6 sm:py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-amber-500/5"
      />

      <div className="relative z-10 w-full max-w-md space-y-4">
        <div className="flex items-center justify-center gap-3 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25">
            <Tractor className="size-5" />
          </div>
          <div className="text-left">
            <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
              {platformSettings.platformName}
            </h1>
            <p className="text-[11px] text-slate-400">
              Fleet Operations, Ledgers & Multi-Business Admin
            </p>
          </div>
        </div>

        <Card className="overflow-hidden border-amber-500/40 bg-slate-900/95 text-slate-100 shadow-xl ring-1 ring-amber-400/20">
          <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-amber-400 to-indigo-500" />
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg text-white sm:text-xl">
              <Sparkles className="size-4 text-amber-400" />
              Sign in to Workspace
            </CardTitle>
            <CardDescription className="text-xs text-slate-400">
              Sign in with registered email.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {loginError && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2.5 text-xs font-medium text-rose-200">
                <AlertCircle className="size-4 shrink-0 text-rose-400" />
                <span>{loginError}</span>
              </div>
            )}

            <Tabs
              value={platformSettings.allowSelfRegistration ? activeTab : "login"}
              onValueChange={(v) => setActiveTab(v as "login" | "register")}
              className="w-full"
            >
              {platformSettings.allowSelfRegistration && (
                <TabsList className="grid w-full grid-cols-2 border border-slate-800 bg-slate-950/90 p-1 text-slate-400">
                  <TabsTrigger
                    value="login"
                    className="gap-1.5 text-xs data-[state=active]:bg-amber-500 data-[state=active]:font-semibold data-[state=active]:text-slate-950 sm:text-sm"
                  >
                    <KeyRound className="size-3.5" />
                    Login
                  </TabsTrigger>
                  <TabsTrigger
                    value="register"
                    className="gap-1.5 text-xs data-[state=active]:bg-amber-500 data-[state=active]:font-semibold data-[state=active]:text-slate-950 sm:text-sm"
                  >
                    <UserPlus className="size-3.5" />
                    Registration
                  </TabsTrigger>
                </TabsList>
              )}

              <TabsContent value="login" className="mt-4">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-identifier" className="text-xs text-slate-300">
                      Registered Email
                    </Label>
                    <Input
                      id="login-identifier"
                      type="email"
                      autoComplete="username"
                      placeholder="Enter registered email"
                      className={darkInputClass}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password" className="text-xs text-slate-300">
                        Password
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setFpEmail(identifier.includes("@") ? identifier : "");
                          setFpVerificationId(null);
                          setForgotOpen(true);
                        }}
                        className="text-[11px] font-medium text-amber-400 hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        id="login-password"
                        type={showLoginPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter password"
                        className={`${darkInputClass} pr-10`}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((prev) => !prev)}
                        aria-label={showLoginPassword ? "Hide password" : "Show password"}
                        title={showLoginPassword ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-amber-400"
                      >
                        {showLoginPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="w-full bg-amber-500 font-semibold text-slate-950 shadow-md shadow-amber-500/20 hover:bg-amber-400"
                  >
                    Sign In
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="register" className="mt-4">
                {verificationId ? (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="flex items-start gap-2.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                      <div>
                        <p className="font-semibold text-white">Vaartix Email OTP Sent</p>
                        <p>
                          Sent from <span className="font-mono">{platformSettings.vaartixSenderEmail}</span>{" "}
                          to <span className="font-mono">{regEmail}</span>. Enter the 6-digit code
                          from your inbox.
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-otp" className="text-xs text-slate-300">
                        6-Digit Email OTP
                      </Label>
                      <Input
                        id="reg-otp"
                        className={darkInputClass}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        maxLength={6}
                        required
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1 border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800 hover:text-white"
                        onClick={() => setVerificationId(null)}
                      >
                        Back
                      </Button>
                      <Button
                        type="submit"
                        className="flex-1 bg-amber-500 font-semibold text-slate-950 hover:bg-amber-400"
                      >
                        Verify Email & Sign In
                      </Button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleRegister} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-bname" className="text-xs text-slate-300">
                        Business Name
                      </Label>
                      <Input
                        id="reg-bname"
                        placeholder="e.g., Sri Venkateswara Earthmovers"
                        className={darkInputClass}
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-name" className="text-xs text-slate-300">
                        Owner Full Name
                      </Label>
                      <Input
                        id="reg-name"
                        placeholder="e.g., Venkat Rao"
                        className={darkInputClass}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-email" className="text-xs text-slate-300">
                          Registered Email (Username)
                        </Label>
                        <Input
                          id="reg-email"
                          type="email"
                          placeholder="owner@company.in"
                          className={darkInputClass}
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-mobile" className="text-xs text-slate-300">
                          Mobile Number
                        </Label>
                        <MobileInput
                          id="reg-mobile"
                          placeholder="10-digit mobile"
                          className={darkInputClass}
                          prefixClassName="border-slate-700/80 bg-slate-900 text-slate-300"
                          value={regMobile}
                          onChange={setRegMobile}
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-password" className="text-xs text-slate-300">
                        Password
                      </Label>
                      <div className="relative">
                        <Input
                          id="reg-password"
                          type={showRegPassword ? "text" : "password"}
                          placeholder="Create password"
                          className={`${darkInputClass} pr-10`}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          minLength={4}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword((prev) => !prev)}
                          aria-label={showRegPassword ? "Hide password" : "Show password"}
                          title={showRegPassword ? "Hide password" : "Show password"}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-amber-400"
                        >
                          {showRegPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                    </div>
                    <Button
                      type="submit"
                      className="w-full bg-amber-500 font-semibold text-slate-950 hover:bg-amber-400"
                    >
                      Send Email OTP & Register
                    </Button>
                  </form>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {(platformSettings.supportEmail || platformSettings.supportPhone) && (
          <div className="rounded-lg border border-white/10 bg-slate-900/40 px-3 py-2 text-center text-[11px] text-slate-300 backdrop-blur-sm">
            <span className="text-slate-400">
              {platformSettings.platformName} Support (App Help / Manual Subscription):{" "}
            </span>
            {platformSettings.supportEmail && (
              <a
                href={`mailto:${platformSettings.supportEmail}`}
                className="font-medium text-amber-300 hover:underline"
              >
                {platformSettings.supportEmail}
              </a>
            )}
            {platformSettings.supportEmail && platformSettings.supportPhone && (
              <span className="mx-1.5 text-slate-500">•</span>
            )}
            {platformSettings.supportPhone && (
              <a
                href={`tel:${platformSettings.supportPhone.replace(/\s+/g, "")}`}
                className="font-mono font-medium text-amber-300 hover:underline"
              >
                {platformSettings.supportPhone}
              </a>
            )}
          </div>
        )}
      </div>

      {/* Forgot Password Dialog (Vaartix Email OTP) */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MailCheck className="size-4 text-amber-600" />
              Forgot Password (Vaartix Email OTP)
            </DialogTitle>
            <DialogDescription>
              Verify your registered email via Vaartix Free Plan OTP to set a new password.
            </DialogDescription>
          </DialogHeader>
          {!fpVerificationId ? (
            <form onSubmit={handleSendForgotOtp} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="fp-email">Registered Email</Label>
                <Input
                  id="fp-email"
                  type="email"
                  placeholder="suradaganesh841@gmail.com or owner@company.in"
                  value={fpEmail}
                  onChange={(e) => setFpEmail(e.target.value)}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Send Email OTP</Button>
              </DialogFooter>
            </form>
          ) : (
            <form onSubmit={handleResetForgotPassword} className="space-y-3">
              <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                Vaartix Email OTP sent to <strong>{fpEmail}</strong>. Enter the 6-digit code from
                your email.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="fp-otp">6-Digit Email OTP</Label>
                <Input
                  id="fp-otp"
                  value={fpOtp}
                  onChange={(e) => setFpOtp(e.target.value)}
                  maxLength={6}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fp-new-pass">New Password</Label>
                <div className="relative">
                  <Input
                    id="fp-new-pass"
                    type={showFpPassword ? "text" : "password"}
                    className="pr-10"
                    minLength={4}
                    value={fpNewPassword}
                    onChange={(e) => setFpNewPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowFpPassword((prev) => !prev)}
                    aria-label={showFpPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-900"
                  >
                    {showFpPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fp-conf-pass">Confirm Password</Label>
                <Input
                  id="fp-conf-pass"
                  type={showFpPassword ? "text" : "password"}
                  minLength={4}
                  value={fpConfirmPassword}
                  onChange={(e) => setFpConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setFpVerificationId(null)}>
                  Back
                </Button>
                <Button type="submit">Reset Password</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
