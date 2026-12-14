import { describe, expect, it } from "vitest";

import { buildCsvContent, sanitizeCsvCell } from "@/lib/tractor/csv";
import { createDemoData, createDemoPlatformState } from "@/lib/tractor/demo-data";
import {
  calculateBulkAllocation,
  getBusinessSummary,
  getCustomerTotals,
  getMonthlyReport,
  getPaidAmount,
  getPaymentStatus,
  getPlatformMonthlySeries,
  getPlatformRegistrationGrowth,
  getRemainingAmount,
} from "@/lib/tractor/finance";
import type { Booking } from "@/lib/tractor/types";

describe("Tractor financial rules", () => {
  it("computes paid, remaining, and payment status accurately", () => {
    const unpaid: Booking = {
      id: "b1",
      customerId: "c1",
      bookingDate: "2026-10-01",
      material: "SAND",
      loads: 2,
      pricePerLoad: 10000,
      totalAmount: 20000,
      deliveryStatus: "PENDING",
      remarks: "",
      payments: [],
    };
    expect(getPaidAmount(unpaid)).toBe(0);
    expect(getRemainingAmount(unpaid)).toBe(20000);
    expect(getPaymentStatus(unpaid)).toBe("UNPAID");

    const partial: Booking = {
      ...unpaid,
      payments: [
        { id: "p1", amount: 5000, date: "2026-10-01", mode: "CASH", notes: "", source: "booking" },
      ],
    };
    expect(getPaidAmount(partial)).toBe(5000);
    expect(getRemainingAmount(partial)).toBe(15000);
    expect(getPaymentStatus(partial)).toBe("PARTIAL");

    const paid: Booking = {
      ...unpaid,
      payments: [
        { id: "p1", amount: 20000, date: "2026-10-01", mode: "UPI", notes: "", source: "booking" },
      ],
    };
    expect(getRemainingAmount(paid)).toBe(0);
    expect(getPaymentStatus(paid)).toBe("PAID");
  });

  it("allocates bulk payments oldest-first prioritizing UNPAID before PARTIAL", () => {
    const bookings: Booking[] = [
      {
        id: "b-partial-old",
        customerId: "c1",
        bookingDate: "2026-10-01",
        material: "MATTI",
        loads: 1,
        pricePerLoad: 10000,
        totalAmount: 10000,
        deliveryStatus: "COMPLETED",
        remarks: "",
        payments: [
          {
            id: "p1",
            amount: 4000,
            date: "2026-10-01",
            mode: "CASH",
            notes: "",
            source: "booking",
          },
        ],
      },
      {
        id: "b-unpaid-new",
        customerId: "c1",
        bookingDate: "2026-10-15",
        material: "SAND",
        loads: 1,
        pricePerLoad: 10000,
        totalAmount: 10000,
        deliveryStatus: "COMPLETED",
        remarks: "",
        payments: [],
      },
    ];

    const allocations = calculateBulkAllocation(12000, bookings);
    expect(allocations).toEqual([
      { bookingId: "b-unpaid-new", amount: 10000 },
      { bookingId: "b-partial-old", amount: 2000 },
    ]);
  });

  it("rejects invalid bulk payment amounts", () => {
    const data = createDemoData();
    const customerBookings = data.bookings.filter((b) => b.customerId === "cus-1");
    const totals = getCustomerTotals(customerBookings);

    expect(() => calculateBulkAllocation(0, customerBookings)).toThrow();
    expect(() => calculateBulkAllocation(totals.remaining + 1, customerBookings)).toThrow();
  });

  it("summarizes monthly report metrics from demo data", () => {
    const data = createDemoData();
    const report = getMonthlyReport(data, "2026-12");

    expect(report.month).toBe("2026-12");
    expect(report.deliveredLoads).toBe(2);
    expect(report.billed).toBe(135000);
    expect(report.collected).toBe(53000);
    expect(report.expenses).toBe(31800);
    expect(report.netProfit).toBe(21200);
  });

  it("computes multi-business and global platform summaries", () => {
    const platform = createDemoPlatformState();
    expect(platform.businesses.length).toBe(4);

    const biz1Summary = getBusinessSummary(platform.businesses[0]!.data);
    expect(biz1Summary.customerCount).toBe(8);
    expect(biz1Summary.bookingCount).toBe(12);
    expect(biz1Summary.completedDeliveries).toBe(9);
    expect(biz1Summary.pendingDeliveries).toBe(3);

    const series = getPlatformMonthlySeries(platform.businesses, 6);
    expect(series.length).toBe(6);

    const growth = getPlatformRegistrationGrowth(platform.businesses, 6);
    expect(growth.at(-1)?.totalBusinesses).toBe(4);
    expect(platform.platformSettings.subscriptionPlans.map((p) => p.code)).toEqual([
      "1M",
      "3M",
      "6M",
      "1Y",
    ]);
  });

  it("sanitizes CSV formula injection prefixes and quotes special characters", () => {
    expect(sanitizeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(sanitizeCsvCell("+1234")).toBe("'+1234");
    expect(sanitizeCsvCell("Surya, Tractors")).toBe('"Surya, Tractors"');
    expect(buildCsvContent([["Customer", "Notes"], ["Ravi", "=SUM(A1)"]])).toBe(
      "Customer,Notes\nRavi,'=SUM(A1)",
    );
  });
});
