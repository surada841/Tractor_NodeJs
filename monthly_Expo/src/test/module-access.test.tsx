import { useEffect } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  DemoStoreProvider,
  getAllowedOwnerModules,
  useDemoStore,
} from "@/lib/tractor/demo-store";

function RoleModuleAccessProbe() {
  const { platformSettings, loginAsDemoAccount, session, updateOwnerRoleModules } = useDemoStore();

  useEffect(() => {
    if (!session) {
      loginAsDemoAccount("usr-super-admin");
    }
  }, [loginAsDemoAccount, session]);

  const allowed = getAllowedOwnerModules(platformSettings);

  return (
    <div>
      <div data-testid="allowed-modules">{allowed.join("|") || "NONE"}</div>
      <button type="button" onClick={() => updateOwnerRoleModules([])}>
        Hide All
      </button>
      <button type="button" onClick={() => updateOwnerRoleModules(["bookings", "expenses"])}>
        Grant Bookings Expenses
      </button>
    </div>
  );
}

describe("Super Admin role-wide Tractor Owner module visibility", () => {
  it("hides all modules or restricts the BUSINESS_OWNER role strictly to granted modules", async () => {
    render(
      <DemoStoreProvider>
        <RoleModuleAccessProbe />
      </DemoStoreProvider>,
    );

    const initial = await screen.findByTestId("allowed-modules");
    expect(initial.textContent).toBe(
      "dashboard|bookings|customers|expenses|reports|master-data|subscription|audit-logs|settings",
    );

    fireEvent.click(screen.getByRole("button", { name: "Hide All" }));
    expect((await screen.findByTestId("allowed-modules")).textContent).toBe("NONE");

    fireEvent.click(screen.getByRole("button", { name: "Grant Bookings Expenses" }));
    expect((await screen.findByTestId("allowed-modules")).textContent).toBe("bookings|expenses");
  });
});
