import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, CreditCard, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { PlatformSupportCard } from "@/components/tractor/platform-support-card";
import { Badge } from "@/components/ui/badge";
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
import { apiPost } from "@/lib/api/client";
import { extractApiError, isLiveApiMode } from "@/lib/api/live-sync";
import { useDemoStore } from "@/lib/tractor/demo-store";
import { daysRemainingUntil, formatDate, formatINR, todayISO } from "@/lib/tractor/format";
import type { SubscriptionPlan } from "@/lib/tractor/types";

export const Route = createFileRoute("/_app/subscription")({
  head: () => ({
    meta: [{ title: "Subscription & Razorpay — Tractor Management" }],
  }),
  component: SubscriptionPage,
});

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function SubscriptionPage() {
  const {
    activeBusiness,
    platformSettings,
    session,
    purchaseSubscription,
    refreshLiveWorkspace,
  } = useDemoStore();
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);

  const currentSub = activeBusiness?.subscription;
  const history = activeBusiness?.subscriptionHistory ?? [];
  const today = todayISO();
  const remainingActiveDays =
    currentSub && currentSub.status === "ACTIVE" && currentSub.expiresAt >= today
      ? daysRemainingUntil(currentSub.expiresAt, today)
      : 0;

  const handleStartCheckout = async (plan: SubscriptionPlan) => {
    if (isLiveApiMode()) {
      try {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          toast.error("Could not load Razorpay Checkout SDK. Check your internet connection.");
          return;
        }
        const order = await apiPost<
          { orderId: string; amountPaise: number; currency: string; razorpayKeyId: string },
          { planCode: string }
        >("/subscriptions/checkout", { planCode: plan.code });

        const rzp = new window.Razorpay({
          key: order.razorpayKeyId,
          amount: order.amountPaise,
          currency: order.currency,
          name: platformSettings.razorpayAccountName || platformSettings.platformName,
          description: `${plan.label} (${plan.code})`,
          order_id: order.orderId,
          prefill: {
            name: session?.name ?? "",
            email: session?.email ?? "",
            contact: session?.mobile ?? "",
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await apiPost("/subscriptions/verify", {
                planCode: plan.code,
                razorpayOrderId: response.razorpay_order_id || order.orderId,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              await refreshLiveWorkspace();
              toast.success(`${plan.label} activated via Razorpay`);
            } catch (err) {
              toast.error(extractApiError(err, "Razorpay signature verification failed."));
            }
          },
        });
        rzp.open();
      } catch (err) {
        toast.error(extractApiError(err, "Could not start Razorpay checkout."));
      }
      return;
    }

    setCheckoutPlan(plan);
  };

  const handleConfirmDemoRazorpay = () => {
    if (!checkoutPlan) return;
    const sub = purchaseSubscription({
      planCode: checkoutPlan.code,
      razorpayOrderId: `order_rzp_${Date.now().toString(36)}`,
      razorpayPaymentId: `pay_rzp_${Date.now().toString(36)}`,
    });
    toast.success(
      `Payment ${formatINR(sub.amountInr)} settled to ${platformSettings.razorpayAccountName}. Valid until ${formatDate(sub.expiresAt)}.`,
    );
    setCheckoutPlan(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Subscription & Razorpay Billing
          </h1>
          <p className="text-sm text-slate-500">
            Choose a plan (1M, 3M, 6M, or 1Y). All payments settle directly to{" "}
            <span className="font-medium text-slate-700">
              {platformSettings.razorpayAccountName}
            </span>
            .
          </p>
        </div>
        <Badge className="w-fit border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-50">
          <ShieldCheck className="mr-1 size-3.5" />
          Razorpay Merchant: {platformSettings.razorpayKeyId}
        </Badge>
      </div>

      {/* Active Subscription Banner */}
      <Card className="border-amber-200 bg-amber-50/40">
        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Current Plan: {currentSub?.planLabel ?? "No Active Plan"}
              </span>
              <Badge
                className={
                  currentSub?.status === "ACTIVE" && currentSub.expiresAt >= today
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }
              >
                {currentSub && currentSub.status === "ACTIVE" && currentSub.expiresAt >= today
                  ? "ACTIVE"
                  : "EXPIRED"}
              </Badge>
            </div>
            <p className="text-xs text-slate-600">
              {currentSub
                ? `Active from ${formatDate(currentSub.startsAt)} until ${formatDate(currentSub.expiresAt)} (${remainingActiveDays} ${remainingActiveDays === 1 ? "day" : "days"} left) • Payment ID: ${currentSub.razorpayPaymentId}`
                : "Select a subscription plan below to activate your workspace."}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Plans Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {platformSettings.subscriptionPlans
          .filter((p) => p.isActive)
          .map((plan) => {
            const isPopular = plan.code === "1Y";
            return (
              <Card
                key={plan.code}
                className={
                  isPopular ? "border-amber-400 shadow-sm ring-1 ring-amber-300/60" : undefined
                }
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="font-mono text-xs">
                      {plan.code}
                    </Badge>
                    {isPopular && (
                      <Badge className="bg-amber-500 text-slate-950 hover:bg-amber-500">
                        <Sparkles className="mr-1 size-3" />
                        Best Value
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="pt-2 text-lg">{plan.label}</CardTitle>
                  <CardDescription>{plan.durationDays} days access</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-2xl font-bold text-slate-900">{formatINR(plan.amountInr)}</p>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5 text-emerald-600" />
                      Unlimited bookings & ledgers
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5 text-emerald-600" />
                      1-click full CSV backup
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5 text-emerald-600" />
                      Vaartix email OTP security
                    </li>
                  </ul>
                  <Button className="w-full" onClick={() => handleStartCheckout(plan)}>
                    <CreditCard className="mr-1.5 size-4" />
                    Pay with Razorpay
                  </Button>
                </CardContent>
              </Card>
            );
          })}
      </div>

      {/* Platform Support Contact for Manual Subscription / Issues */}
      <PlatformSupportCard />

      {/* Subscription Payment History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Razorpay Subscription History</CardTitle>
          <CardDescription>
            Payments credited to Super Admin account ({platformSettings.razorpayAccountName})
          </CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">No subscription payments recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {item.planLabel} ({item.planCode})
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      Order: {item.razorpayOrderId} • Payment: {item.razorpayPaymentId}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-bold text-emerald-700">{formatINR(item.amountInr)}</p>
                    <p className="text-xs text-slate-500">
                      {formatDate(item.startsAt)} → {formatDate(item.expiresAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Demo Razorpay Checkout Sheet */}
      <Dialog
        open={Boolean(checkoutPlan)}
        onOpenChange={(open) => {
          if (!open) setCheckoutPlan(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="size-4 text-indigo-600" />
              Razorpay Checkout (Super Admin Account)
            </DialogTitle>
            <DialogDescription>
              Settling directly to <strong>{platformSettings.razorpayAccountName}</strong> (Key:{" "}
              <span className="font-mono">{platformSettings.razorpayKeyId}</span>)
            </DialogDescription>
          </DialogHeader>
          {checkoutPlan && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Plan</span>
                <span className="font-semibold">
                  {checkoutPlan.label} ({checkoutPlan.durationDays} days)
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Starts On</span>
                <span className="font-medium text-slate-900">{formatDate(today)}</span>
              </div>
              {remainingActiveDays > 0 && (
                <div className="flex justify-between text-xs text-emerald-700">
                  <span>Remaining Current Days Carried Over</span>
                  <span className="font-semibold">
                    +{remainingActiveDays} days ({checkoutPlan.durationDays + remainingActiveDays} total
                    days)
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-600">Amount Payable</span>
                <span className="text-lg font-bold text-slate-900">
                  {formatINR(checkoutPlan.amountInr)}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCheckoutPlan(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-indigo-600 hover:bg-indigo-700"
              onClick={handleConfirmDemoRazorpay}
            >
              Complete Razorpay Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
