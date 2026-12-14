import { useEffect, useState } from "react";
import {
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  EyeOff,
  History,
  KeyRound,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MobileInput } from "@/components/tractor/mobile-input";
import { PasswordInput } from "@/components/tractor/password-input";
import { getAllowedOwnerModules, useDemoStore } from "@/lib/tractor/demo-store";
import { formatDate, formatINR, todayISO } from "@/lib/tractor/format";
import {
  OWNER_MODULES,
  type DemoAccount,
  type OwnerModuleKey,
  type RegisteredBusiness,
  type SubscriptionPlanCode,
} from "@/lib/tractor/types";

interface ResetOwnerPasswordDialogProps {
  business: RegisteredBusiness | null;
  owner: DemoAccount | undefined;
  onClose: () => void;
}

export function ResetOwnerPasswordDialog({
  business,
  owner,
  onClose,
}: ResetOwnerPasswordDialogProps) {
  const { adminResetUserPassword } = useDemoStore();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    setNewPassword("");
    setConfirmPassword("");
  }, [business]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!business) return;
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    try {
      adminResetUserPassword(owner?.id ?? business.ownerUserId, newPassword);
      toast.success(
        `Password reset for ${owner?.name ?? business.data.settings.ownerName} (${business.data.settings.businessName})`,
      );
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reset password");
    }
  };

  return (
    <Dialog open={Boolean(business)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-4 text-indigo-600" />
            Reset Owner Password
          </DialogTitle>
          <DialogDescription>
            Set a new login password for{" "}
            <strong>{owner?.name ?? business?.data.settings.ownerName}</strong> (
            {owner?.email ?? business?.data.settings.email}) without requiring the old password.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="biz-reset-pass">New Password</Label>
            <Input
              id="biz-reset-pass"
              type="password"
              minLength={4}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 4 characters"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="biz-reset-confirm">Confirm Password</Label>
            <Input
              id="biz-reset-confirm"
              type="password"
              minLength={4}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
              Reset Password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface ManageSubscriptionDialogProps {
  business: RegisteredBusiness | null;
  onClose: () => void;
}

export function ManageSubscriptionDialog({ business, onClose }: ManageSubscriptionDialogProps) {
  const { platformSettings, adminChangeSubscriptionPlan, adminExtendSubscription } = useDemoStore();
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanCode>("1M");
  const [customPlanExpiry, setCustomPlanExpiry] = useState("");
  const [extendDate, setExtendDate] = useState(todayISO());

  const today = todayISO();

  useEffect(() => {
    if (!business) return;
    setSelectedPlan(business.subscription?.planCode ?? "1M");
    setCustomPlanExpiry("");
    setExtendDate(business.subscription?.expiresAt ?? today);
  }, [business, today]);

  const handlePlanChange = (event: React.FormEvent) => {
    event.preventDefault();
    if (!business) return;
    try {
      const updated = adminChangeSubscriptionPlan({
        businessId: business.id,
        planCode: selectedPlan,
        ...(customPlanExpiry.trim() ? { expiresAt: customPlanExpiry.trim() } : {}),
      });
      toast.success(
        `${business.data.settings.businessName} switched to ${updated.planCode} (${updated.status}). Business & owner ${updated.status === "ACTIVE" ? "activated" : "deactivated"}.`,
      );
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update subscription plan");
    }
  };

  const handleQuickExtend = (addDays: number) => {
    if (!business) return;
    try {
      const updated = adminExtendSubscription({ businessId: business.id, addDays });
      toast.success(
        `Expiry extended to ${formatDate(updated.expiresAt)}. Status: ${updated.status}.`,
      );
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not extend subscription");
    }
  };

  const handleCustomExpiry = (event: React.FormEvent) => {
    event.preventDefault();
    if (!business || !extendDate) return;
    try {
      const updated = adminExtendSubscription({ businessId: business.id, expiresAt: extendDate });
      toast.success(
        `Expiry / deactivation date set to ${formatDate(updated.expiresAt)} (${updated.status}).`,
      );
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update expiry date");
    }
  };

  const sub = business?.subscription;

  return (
    <Dialog open={Boolean(business)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="size-4 text-indigo-600" />
            Manage Subscription — {business?.data.settings.businessName}
          </DialogTitle>
          <DialogDescription>
            Expired plans automatically deactivate business & owner access. Extending past today (
            {today}) or changing the plan automatically reactivates access.
          </DialogDescription>
        </DialogHeader>

        {business && (
          <div className="space-y-5">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">
                    Current Plan: {sub ? `${sub.planLabel} (${sub.planCode})` : "No Active Plan"}
                  </p>
                  <p className="mt-0.5 text-slate-600">
                    {sub
                      ? `${formatINR(sub.amountInr)} • Valid ${formatDate(sub.startsAt)} → ${formatDate(sub.expiresAt)}`
                      : "Assign a plan or extend expiry below."}
                  </p>
                </div>
                <Badge
                  className={
                    sub?.status === "ACTIVE" && sub.expiresAt >= today
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                  }
                >
                  {sub?.status === "ACTIVE" && sub.expiresAt >= today ? "ACTIVE" : "EXPIRED"}
                </Badge>
              </div>
            </div>

            <form onSubmit={handlePlanChange} className="space-y-3 rounded-lg border p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Sparkles className="size-4 text-indigo-600" />
                Change Subscription Plan
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Select Plan</Label>
                  <Select
                    value={selectedPlan}
                    onValueChange={(v) => setSelectedPlan(v as SubscriptionPlanCode)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {platformSettings.subscriptionPlans.map((plan) => (
                        <SelectItem key={plan.code} value={plan.code}>
                          {plan.label} ({formatINR(plan.amountInr)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sub-plan-expiry" className="text-xs">
                    Custom Expiry (Optional)
                  </Label>
                  <Input
                    id="sub-plan-expiry"
                    type="date"
                    value={customPlanExpiry}
                    onChange={(e) => setCustomPlanExpiry(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" size="sm" className="bg-indigo-600 hover:bg-indigo-700">
                Apply Plan & Auto-Sync Status
              </Button>
            </form>

            <div className="space-y-3 rounded-lg border p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <CalendarPlus className="size-4 text-amber-600" />
                Extend or Set Deactivation Date
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[7, 15, 30, 90, 365].map((days) => (
                  <Button
                    key={days}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => handleQuickExtend(days)}
                  >
                    +{days === 365 ? "1 Year" : `${days}d`}
                  </Button>
                ))}
              </div>
              <form onSubmit={handleCustomExpiry} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  type="date"
                  value={extendDate}
                  onChange={(e) => setExtendDate(e.target.value)}
                  required
                />
                <Button type="submit" size="sm" variant="secondary" className="shrink-0">
                  Set Exact Expiry
                </Button>
              </form>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <History className="size-3.5" />
                Payment & Override History ({(business.subscriptionHistory ?? []).length})
              </p>
              <div className="max-h-40 space-y-1.5 overflow-y-auto">
                {(business.subscriptionHistory ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {item.planCode} • {item.planLabel}
                      </span>
                      <p className="font-mono text-[11px] text-slate-500">
                        {formatDate(item.startsAt)} → {formatDate(item.expiresAt)} •{" "}
                        {item.razorpayPaymentId}
                      </p>
                    </div>
                    <Badge
                      className={
                        item.status === "ACTIVE"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface ModuleAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ModuleAccessDialog({ open, onOpenChange }: ModuleAccessDialogProps) {
  const { platformSettings, updateOwnerRoleModules } = useDemoStore();
  const [selected, setSelected] = useState<OwnerModuleKey[]>([]);

  useEffect(() => {
    if (!open) return;
    setSelected(getAllowedOwnerModules(platformSettings));
  }, [open, platformSettings]);

  const toggleModule = (key: OwnerModuleKey) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      updateOwnerRoleModules(selected);
      toast.success(
        selected.length === 0
          ? "All Tractor Owner modules are now hidden."
          : `Updated Tractor Owner role access (${selected.length}/${OWNER_MODULES.length} modules enabled).`,
      );
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update module access");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-indigo-600" />
            Tractor Owner Module Access
          </DialogTitle>
          <DialogDescription>
            Applies to the entire Tractor Owner role (`BUSINESS_OWNER`). Only checked modules will
            be visible across Tractor Owner logins.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-rose-700 hover:bg-rose-50"
              onClick={() => setSelected([])}
            >
              <EyeOff className="mr-1.5 size-3.5" />
              Hide All Modules
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-emerald-700 hover:bg-emerald-50"
              onClick={() => setSelected(OWNER_MODULES.map((m) => m.key))}
            >
              <CheckCircle2 className="mr-1.5 size-3.5" />
              Show All Modules
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {OWNER_MODULES.map((mod) => {
              const checked = selected.includes(mod.key);
              return (
                <label
                  key={mod.key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
                >
                  <Checkbox checked={checked} onCheckedChange={() => toggleModule(mod.key)} />
                  <span className="font-medium text-slate-800">{mod.label}</span>
                </label>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">
            Selected: <strong>{selected.length}</strong> of {OWNER_MODULES.length} modules visible
            for all Tractor Owners.
          </p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
              Save Role Access
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface RegisterOwnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RegisterOwnerDialog({ open, onOpenChange }: RegisterOwnerDialogProps) {
  const { platformSettings, createOwnerBySuperAdmin } = useDemoStore();
  const [ownerFullName, setOwnerFullName] = useState("");
  const [ownerBizName, setOwnerBizName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerMobile, setOwnerMobile] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [ownerPlanChoice, setOwnerPlanChoice] = useState<"FREE_1M" | SubscriptionPlanCode>("FREE_1M");
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);

  useEffect(() => {
    if (open) setCreatedCredentials(null);
  }, [open]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const created = createOwnerBySuperAdmin({
        fullName: ownerFullName,
        businessName: ownerBizName,
        email: ownerEmail,
        mobile: ownerMobile,
        password: ownerPassword,
        ...(ownerPlanChoice === "FREE_1M"
          ? { planCode: "1M", freeTrial: true }
          : { planCode: ownerPlanChoice, freeTrial: false }),
      });
      setCreatedCredentials({ email: created.email, password: ownerPassword.trim() });
      toast.success(`Registered Tractor Owner ${created.name} (${created.email}) without OTP`);
      setOwnerFullName("");
      setOwnerBizName("");
      setOwnerEmail("");
      setOwnerMobile("");
      setOwnerPassword("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not register Tractor Owner");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-4 text-indigo-600" />
            Register Tractor Owner (No Email OTP)
          </DialogTitle>
          <DialogDescription>
            Directly create a Tractor Owner account with registered email (username) & password,
            and assign their initial subscription plan.
          </DialogDescription>
        </DialogHeader>

        {createdCredentials && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <p className="font-semibold">Owner Registered! Share these login credentials:</p>
            <p className="mt-1 font-mono">
              Username (Email): <strong>{createdCredentials.email}</strong>
            </p>
            <p className="font-mono">
              Password: <strong>{createdCredentials.password}</strong>
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sa-owner-name">Owner Name</Label>
              <Input
                id="sa-owner-name"
                value={ownerFullName}
                onChange={(e) => setOwnerFullName(e.target.value)}
                placeholder="e.g., Srinivas Rao"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sa-owner-mobile">Mobile Number</Label>
              <MobileInput
                id="sa-owner-mobile"
                value={ownerMobile}
                onChange={setOwnerMobile}
                placeholder="10-digit mobile"
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sa-owner-biz">Business Name</Label>
            <Input
              id="sa-owner-biz"
              value={ownerBizName}
              onChange={(e) => setOwnerBizName(e.target.value)}
              placeholder="e.g., Sri Venkateswara Tractors"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sa-owner-email">Registered Email (Login Username)</Label>
            <Input
              id="sa-owner-email"
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@business.in"
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sa-owner-pass">Initial Password</Label>
              <PasswordInput
                id="sa-owner-pass"
                minLength={4}
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="Share with owner"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Initial Access / Plan</Label>
              <Select
                value={ownerPlanChoice}
                onValueChange={(v) => setOwnerPlanChoice(v as "FREE_1M" | SubscriptionPlanCode)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FREE_1M">1 Month Free Trial (₹0 • 30 days)</SelectItem>
                  {platformSettings.subscriptionPlans.map((p) => (
                    <SelectItem key={p.code} value={p.code}>
                      {p.label} ({formatINR(p.amountInr)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
              Create Owner Account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
