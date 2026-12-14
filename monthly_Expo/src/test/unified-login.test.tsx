import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DemoStoreProvider, useDemoStore } from "@/lib/tractor/demo-store";

function UnifiedLoginProbe() {
  const { data, loginWithCredentials, requestForgotPasswordOtp, resetPasswordWithOtp, updateSettings } =
    useDemoStore();
  const [result, setResult] = useState("");
  const [fpVerificationId, setFpVerificationId] = useState("");

  const tryLogin = (id: string, pass: string) => {
    try {
      const s = loginWithCredentials(id, pass);
      setResult(`${s.role}:${s.name}:${s.email}`);
    } catch (err) {
      setResult(`ERROR:${err instanceof Error ? err.message : "unknown"}`);
    }
  };

  return (
    <div>
      <button type="button" onClick={() => tryLogin("suradaganesh841@gmail.com", "admin1234")}>
        Login Admin
      </button>
      <button type="button" onClick={() => tryLogin("surya@suradatractors.in", "demo1234")}>
        Login Owner
      </button>
      <button type="button" onClick={() => tryLogin("prasad@godavarisupply.in", "demo1234")}>
        Login Inactive Owner
      </button>
      <button
        type="button"
        onClick={() => {
          const res = requestForgotPasswordOtp("suradaganesh841@gmail.com");
          setFpVerificationId(res.verificationId);
          setResult(`OTP:${res.email}:${res.demoOtp}`);
        }}
      >
        Admin Forgot OTP
      </button>
      <button
        type="button"
        onClick={() => {
          resetPasswordWithOtp(fpVerificationId, "123456", "newAdmin99");
          setResult("RESET_DONE");
        }}
      >
        Verify Admin Reset
      </button>
      <button type="button" onClick={() => tryLogin("suradaganesh841@gmail.com", "newAdmin99")}>
        Login New Admin Pass
      </button>
      <button
        type="button"
        onClick={() =>
          updateSettings({
            ...data.settings,
            businessName: "HACKED NAME",
            ownerName: "HACKED OWNER",
            email: "hack@bad.in",
            mobile: "9988776655",
          })
        }
      >
        Try Edit Settings
      </button>
      <div data-testid="login-result">{result}</div>
      <div data-testid="owner-settings">
        {`${data.settings.businessName}|${data.settings.ownerName}|${data.settings.email}|${data.settings.mobile}`}
      </div>
    </div>
  );
}

describe("Unified login, fixed Super Admin identity & settings lock", () => {
  it("authenticates Surada Ganesh (suradaganesh841@gmail.com), locks non-mobile settings, and allows mobile edit", async () => {
    render(
      <DemoStoreProvider>
        <UnifiedLoginProbe />
      </DemoStoreProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Login Admin" }));
    expect((await screen.findByTestId("login-result")).textContent).toBe(
      "SUPER_ADMIN:Surada Ganesh:suradaganesh841@gmail.com",
    );

    fireEvent.click(screen.getByRole("button", { name: "Login Owner" }));
    expect((await screen.findByTestId("login-result")).textContent).toBe(
      "BUSINESS_OWNER:Surya Rao:surya@suradatractors.in",
    );

    fireEvent.click(screen.getByRole("button", { name: "Try Edit Settings" }));
    expect((await screen.findByTestId("owner-settings")).textContent).toBe(
      "Surada Tractor & Earthmovers|Surya Rao|surya@suradatractors.in|9988776655",
    );

    fireEvent.click(screen.getByRole("button", { name: "Login Inactive Owner" }));
    expect((await screen.findByTestId("login-result")).textContent).toBe(
      "ERROR:User deactivated",
    );

    fireEvent.click(screen.getByRole("button", { name: "Admin Forgot OTP" }));
    expect((await screen.findByTestId("login-result")).textContent).toBe(
      "OTP:suradaganesh841@gmail.com:123456",
    );

    fireEvent.click(screen.getByRole("button", { name: "Verify Admin Reset" }));
    expect((await screen.findByTestId("login-result")).textContent).toBe("RESET_DONE");

    fireEvent.click(screen.getByRole("button", { name: "Login New Admin Pass" }));
    expect((await screen.findByTestId("login-result")).textContent).toBe(
      "SUPER_ADMIN:Surada Ganesh:suradaganesh841@gmail.com",
    );
  });
});
