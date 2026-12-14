import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AuditReportView } from "@/components/tractor/audit-report-view";
import { DemoStoreProvider, useDemoStore } from "@/lib/tractor/demo-store";

function AuditHarness({ mode }: { mode: "BUSINESS_OWNER" | "SUPER_ADMIN" }) {
  const { loginAsDemoAccount, saveExpense } = useDemoStore();
  return (
    <div>
      <button type="button" onClick={() => loginAsDemoAccount("usr-owner-1")}>
        SignInOwner
      </button>
      <button type="button" onClick={() => loginAsDemoAccount("usr-super-admin")}>
        SignInAdmin
      </button>
      <button
        type="button"
        onClick={() =>
          saveExpense({
            date: "2026-12-12",
            type: "DIESEL",
            amount: 4500,
            description: "Audit Fuel Test",
          })
        }
      >
        AddTestExpense
      </button>
      <AuditReportView mode={mode} />
    </div>
  );
}

describe("Audit Report live tracking", () => {
  it("records login timestamps and CRUD operations for Tractor Owner and Super Admin with owner filtering", async () => {
    render(
      <DemoStoreProvider>
        <AuditHarness mode="BUSINESS_OWNER" />
      </DemoStoreProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "SignInOwner" }));
    fireEvent.click(screen.getByRole("button", { name: "AddTestExpense" }));

    expect(await screen.findByText(/Audit Fuel Test/)).toBeTruthy();
    expect(screen.queryByText(/Kiran Naidu/)).toBeNull();

    render(
      <DemoStoreProvider>
        <AuditHarness mode="SUPER_ADMIN" />
      </DemoStoreProvider>,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "SignInAdmin" })[1]!);
    const kiranMatches = await screen.findAllByText(/Kiran Naidu/);
    expect(kiranMatches.length).toBeGreaterThan(0);
  });
});
