import { useEffect, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DEMO_OTP_CODE, createDemoAccounts, createDemoPlatformState } from "@/lib/tractor/demo-data";
import {
  DemoStoreProvider,
  reconcileExpiredSubscriptions,
  useDemoStore,
} from "@/lib/tractor/demo-store";
import { daysRemainingUntil, todayISO } from "@/lib/tractor/format";

function SubscriptionAdminProbe() {
  const {
    accounts,
    businesses,
    loginAsDemoAccount,
    adminChangeSubscriptionPlan,
    adminExtendSubscription,
    session,
  } = useDemoStore();

  useEffect(() => {
    if (!session) {
      loginAsDemoAccount("usr-super-admin");
    }
  }, [loginAsDemoAccount, session]);

  const biz4 = businesses.find((b) => b.id === "biz-4");
  const owner4 = accounts.find((a) => a.id === "usr-owner-4");

  return (
    <div>
      <div data-testid="biz4-state">
        {`${biz4?.status}|${owner4?.status}|${biz4?.subscription?.planCode}|${biz4?.subscription?.status}|${biz4?.subscription?.expiresAt}`}
      </div>
      <button
        type="button"
        onClick={() =>
          adminChangeSubscriptionPlan({
            businessId: "biz-4",
            planCode: "1Y",
            expiresAt: "2099-12-31",
          })
        }
      >
        Upgrade Biz4
      </button>
      <button
        type="button"
        onClick={() =>
          adminExtendSubscription({
            businessId: "biz-4",
            expiresAt: "2020-01-01",
          })
        }
      >
        Expire Biz4
      </button>
    </div>
  );
}

function RegistrationTrialProbe() {
  const {
    businesses,
    accounts,
    registerDemoAccount,
    verifyDemoOtp,
    purchaseSubscription,
    loginAsDemoAccount,
    createOwnerBySuperAdmin,
  } = useDemoStore();
  const [verId, setVerId] = useState("");
  const [purchasedMeta, setPurchasedMeta] = useState("");

  const selfBiz = businesses.find((b) => b.data.settings.email === "newowner@tractorexpo.in");
  const adminBiz = businesses.find((b) => b.data.settings.email === "admincreated@tractorexpo.in");

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          const { verificationId } = registerDemoAccount({
            fullName: "Ramesh Kumar",
            businessName: "Ramesh Tractors",
            mobile: "9988776655",
            email: "newowner@tractorexpo.in",
            password: "pass1234",
          });
          setVerId(verificationId);
        }}
      >
        Self Register Owner
      </button>
      <button
        type="button"
        onClick={() => {
          verifyDemoOtp(verId, DEMO_OTP_CODE);
        }}
      >
        Verify Register OTP
      </button>
      <button
        type="button"
        onClick={() => {
          const sub = purchaseSubscription({
            planCode: "3M",
            razorpayOrderId: "order_test_3m",
            razorpayPaymentId: "pay_test_3m",
          });
          setPurchasedMeta(
            `${sub.startsAt}|${sub.planCode}|${daysRemainingUntil(sub.expiresAt, todayISO())}`,
          );
        }}
      >
        Upgrade Registered Owner To 3M
      </button>
      <button
        type="button"
        onClick={() => {
          loginAsDemoAccount("usr-super-admin");
        }}
      >
        Switch Super Admin
      </button>
      <button
        type="button"
        onClick={() => {
          createOwnerBySuperAdmin({
            fullName: "Suresh Babu",
            businessName: "Suresh Earthmovers",
            email: "admincreated@tractorexpo.in",
            mobile: "9911223344",
            password: "pass1234",
            freeTrial: true,
          });
        }}
      >
        Admin Register Free Owner
      </button>
      <div data-testid="self-reg-sub">
        {selfBiz?.subscription
          ? `${selfBiz.status}|${selfBiz.subscription.planCode}|${selfBiz.subscription.planLabel}|${selfBiz.subscription.amountInr}|${daysRemainingUntil(selfBiz.subscription.expiresAt, todayISO())}|${selfBiz.subscription.expiresAt}|${selfBiz.subscription.startsAt}`
          : "none"}
      </div>
      <div data-testid="upgraded-sub">{purchasedMeta}</div>
      <div data-testid="admin-reg-sub">
        {adminBiz?.subscription
          ? `${adminBiz.status}|${adminBiz.subscription.planCode}|${adminBiz.subscription.amountInr}|${daysRemainingUntil(adminBiz.subscription.expiresAt, todayISO())}|${accounts.find((a) => a.id === adminBiz.ownerUserId)?.status}`
          : "none"}
      </div>
    </div>
  );
}

describe("Subscription expiry automation & Super Admin overrides", () => {
  it("grants 1-month (30-day) free trial on self-registration and Super Admin registration and auto-deactivates on expiry", async () => {
    render(
      <DemoStoreProvider>
        <RegistrationTrialProbe />
      </DemoStoreProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Self Register Owner" }));
    fireEvent.click(screen.getByRole("button", { name: "Verify Register OTP" }));
    const selfOut = await screen.findByTestId("self-reg-sub");
    const [status, planCode, planLabel, amountInr, daysLeft, expiresAt, startsAt] = (
      selfOut.textContent ?? ""
    ).split("|");
    expect(status).toBe("ACTIVE");
    expect(planCode).toBe("1M");
    expect(planLabel).toBe("1 Month Free Trial");
    expect(amountInr).toBe("0");
    expect(daysLeft).toBe("30");
    expect(startsAt).toBe(todayISO());
    expect(expiresAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(daysRemainingUntil(expiresAt ?? "", expiresAt ?? "")).toBe(0);

    // Subscribing to 3M (90 days) before expiry starts today and carries over all 30 remaining days -> 120 days
    fireEvent.click(screen.getByRole("button", { name: "Upgrade Registered Owner To 3M" }));
    const upgradedOut = await screen.findByTestId("upgraded-sub");
    expect(upgradedOut.textContent).toBe(`${todayISO()}|3M|120`);

    fireEvent.click(screen.getByRole("button", { name: "Switch Super Admin" }));
    fireEvent.click(screen.getByRole("button", { name: "Admin Register Free Owner" }));
    const adminOut = await screen.findByTestId("admin-reg-sub");
    expect(adminOut.textContent).toBe("ACTIVE|1M|0|30|ACTIVE");
  });

  it("automatically expires past-due plans and deactivates owning business and user", () => {
    const platform = createDemoPlatformState();
    const accounts = createDemoAccounts();

    // Seeded 1M/3M/6M plans match exact durationDays (30/90/180 days from 2026-12-01)
    expect(platform.businesses.find((b) => b.id === "biz-1")?.subscription?.expiresAt).toBe(
      "2026-12-31",
    );
    expect(platform.businesses.find((b) => b.id === "biz-2")?.subscription?.expiresAt).toBe(
      "2027-03-01",
    );
    expect(platform.businesses.find((b) => b.id === "biz-3")?.subscription?.expiresAt).toBe(
      "2027-05-30",
    );

    // Pick biz-1 (usr-owner-1, currently ACTIVE) and move referenceDate past its expiry
    const result = reconcileExpiredSubscriptions(platform.businesses, accounts, "2099-01-01");
    expect(result.changed).toBe(true);

    const biz1 = result.businesses.find((b) => b.id === "biz-1");
    const owner1 = result.accounts.find((a) => a.id === "usr-owner-1");
    expect(biz1?.subscription?.status).toBe("EXPIRED");
    expect(biz1?.status).toBe("INACTIVE");
    expect(owner1?.status).toBe("INACTIVE");
  });

  it("allows Super Admin to change plan and extend/expire dates with automatic status sync", async () => {
    render(
      <DemoStoreProvider>
        <SubscriptionAdminProbe />
      </DemoStoreProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Upgrade Biz4" }));
    const upgraded = await screen.findByTestId("biz4-state");
    expect(upgraded.textContent).toBe("ACTIVE|ACTIVE|1Y|ACTIVE|2099-12-31");

    fireEvent.click(screen.getByRole("button", { name: "Expire Biz4" }));
    const expired = await screen.findByTestId("biz4-state");
    expect(expired.textContent).toBe("INACTIVE|INACTIVE|1Y|EXPIRED|2020-01-01");
  });
});
