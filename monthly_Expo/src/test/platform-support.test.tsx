import { useEffect } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PlatformSupportCard } from "@/components/tractor/platform-support-card";
import { DemoStoreProvider, useDemoStore } from "@/lib/tractor/demo-store";

function PlatformSupportProbe() {
  const { platformSettings, session, loginAsDemoAccount, updatePlatformSettings } = useDemoStore();

  useEffect(() => {
    if (!session) {
      loginAsDemoAccount("usr-super-admin");
    }
  }, [loginAsDemoAccount, session]);

  return (
    <div>
      <button
        type="button"
        onClick={() =>
          updatePlatformSettings({
            ...platformSettings,
            platformName: "Surada Tractor Cloud",
            supportEmail: "help@suradacloud.in",
            supportPhone: "+91 98765 00099",
          })
        }
      >
        Save Platform Support Only
      </button>
      <button
        type="button"
        onClick={() =>
          updatePlatformSettings({
            ...platformSettings,
            razorpayKeyId: "rzp_live_updated",
          })
        }
      >
        Save Razorpay Only
      </button>
      <div data-testid="payment-key">{platformSettings.razorpayKeyId}</div>
      <div data-testid="session-role">{session?.role ?? "none"}</div>
      <PlatformSupportCard />
    </div>
  );
}

describe("Separate platform support settings & owner visibility", () => {
  it("saves platform/support details independently from Razorpay/OTP and surfaces them to Tractor Owners", async () => {
    render(
      <DemoStoreProvider>
        <PlatformSupportProbe />
      </DemoStoreProvider>,
    );

    expect((await screen.findByTestId("session-role")).textContent).toBe("SUPER_ADMIN");
    fireEvent.click(screen.getByRole("button", { name: "Save Platform Support Only" }));
    expect((await screen.findAllByText("Surada Tractor Cloud")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: "help@suradacloud.in" })).toHaveAttribute(
      "href",
      "mailto:help@suradacloud.in",
    );
    expect(screen.getByRole("link", { name: "+91 98765 00099" })).toHaveAttribute(
      "href",
      "tel:+919876500099",
    );
    expect(screen.getByTestId("payment-key").textContent).toBe("rzp_test_superadmin_demo");

    fireEvent.click(screen.getByRole("button", { name: "Save Razorpay Only" }));
    expect((await screen.findByTestId("payment-key")).textContent).toBe("rzp_live_updated");
    expect(screen.getAllByText("Surada Tractor Cloud").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: "help@suradacloud.in" })).toBeInTheDocument();
  });
});
