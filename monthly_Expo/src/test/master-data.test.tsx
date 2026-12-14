import { useEffect, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BookingFormDialog } from "@/components/tractor/booking-modals";
import { formatExpenseType } from "@/components/tractor/status-badges";
import { DemoStoreProvider, useDemoStore } from "@/lib/tractor/demo-store";

function MasterDataBookingProbe() {
  const {
    activeExpenseCategoryNames,
    activeLoadTypeNames,
    loginAsDemoAccount,
    saveMasterExpenseCategory,
    saveMasterLoadType,
    session,
  } = useDemoStore();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!session) {
      loginAsDemoAccount("usr-owner-1");
    }
  }, [loginAsDemoAccount, session]);

  return (
    <div>
      <button type="button" onClick={() => saveMasterLoadType({ name: "Fly Ash" })}>
        Add Fly Ash
      </button>
      <button type="button" onClick={() => saveMasterExpenseCategory({ name: "Toll Fees" })}>
        Add Toll Fees
      </button>
      <button type="button" onClick={() => setOpen(true)}>
        Open New Booking
      </button>
      <div data-testid="active-materials">{activeLoadTypeNames.join("|")}</div>
      <div data-testid="active-expenses">{activeExpenseCategoryNames.join("|")}</div>
      <BookingFormDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

describe("Owner Master Data sync to New Load Booking and Add Expense", () => {
  it("reflects custom load types in New Load Booking and custom expense categories cleanly", async () => {
    render(
      <DemoStoreProvider>
        <MasterDataBookingProbe />
      </DemoStoreProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Add Fly Ash" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Toll Fees" }));

    const activeMaterials = await screen.findByTestId("active-materials");
    expect(activeMaterials.textContent?.startsWith("FLY ASH|")).toBe(true);

    const activeExpenses = await screen.findByTestId("active-expenses");
    expect(activeExpenses.textContent?.startsWith("TOLL FEES|")).toBe(true);
    expect(formatExpenseType("TOLL FEES")).toBe("Toll Fees");

    fireEvent.click(screen.getByRole("button", { name: "Open New Booking" }));
    expect(await screen.findByText("New Load Booking")).toBeTruthy();

    const flyAshOptions = document.querySelectorAll('option[value="FLY ASH"]');
    expect(flyAshOptions.length).toBeGreaterThan(0);
  });
});
