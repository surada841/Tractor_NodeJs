import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    ...rest
  }: {
    to?: string;
    children?: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={typeof to === "string" ? to : "#"} {...rest}>
      {children}
    </a>
  ),
}));

import { BulkPaymentDialog } from "@/components/tractor/booking-modals";
import {
  attachReceiptToPayload,
  ReceiptDialog,
  type ReceiptPayload,
} from "@/components/tractor/receipt-dialog";
import { DemoStoreProvider, useDemoStore } from "@/lib/tractor/demo-store";
import { buildReceiptPdfBytes, verifyPdfIntegrityAgainstReceipt } from "@/lib/tractor/pdf";
import { computeCanonicalReceiptHash } from "@/lib/tractor/receipts";
import type { TransactionReceipt } from "@/lib/tractor/types";

function makeSampleReceipt(overrides?: Partial<TransactionReceipt>): TransactionReceipt {
  const base: TransactionReceipt = {
    id: "rcp-500-bk-1",
    businessId: "biz-1",
    ownerId: "usr-owner-1",
    ownerName: "Surada Ganesh",
    businessName: "Surada Tractor & Earthmovers",
    businessMobile: "9876543210",
    businessAddress: "Main Road, Srikakulam",
    bookingId: "bk-1",
    paymentId: "pay-500",
    customerId: "cus-1",
    customerName: "Ramesh Kumar",
    customerMobile: "9988776655",
    customerVillage: "Kakinada",
    transactionId: "SUR20261212L01T000500",
    receiptNumber: "RCP-20261212-000500",
    loadNumber: 1,
    loadCode: "L01",
    bookingDate: "2026-12-12",
    transactionDate: "2026-12-12",
    material: "SAND",
    loads: 2,
    pricePerLoad: 5000,
    totalAmount: 10000,
    amountPaid: 4000,
    balanceAmount: 6000,
    paymentStatus: "PARTIAL",
    paymentMode: "UPI",
    paymentConfirmed: true,
    receiptStatus: "FINALIZED",
    verificationToken: "tok-500",
    receiptVerificationUrl:
      "https://tractorexpo.local/verify/SUR20261212L01T000500?token=tok-500",
    receiptHash: "",
    digitalSignature: "sig-500",
    createdAt: "2026-12-12T10:00:00.000Z",
    finalizedAt: "2026-12-12T10:00:00.000Z",
    amendments: [],
    ...overrides,
  };
  return { ...base, receiptHash: computeCanonicalReceiptHash(base) };
}

function LockedBulkPayHarness() {
  const { loginAsDemoAccount, session, ready, data } = useDemoStore();
  useEffect(() => {
    if (ready && !session) {
      loginAsDemoAccount("usr-owner-1");
    }
  }, [loginAsDemoAccount, ready, session]);

  const targetCustomer =
    data.customers.find((c) => c.name === "Lakshmi Devi") ?? data.customers[0];

  if (!session || !targetCustomer) return null;

  return (
    <BulkPaymentDialog
      open
      onOpenChange={() => {}}
      defaultCustomerId={targetCustomer.id}
    />
  );
}

describe("Receipt Dialog Clean UI, Reactive Handoff, Bulk Pay Isolation & PDF Tamper Checks", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("attaches newly issued FINALIZED receipt reactively for payment payloads", () => {
    const receipt = makeSampleReceipt();
    const rawPayload: ReceiptPayload = {
      kind: "payment",
      payment: {
        id: "pay-500",
        amount: 4000,
        date: "2026-12-12",
        mode: "UPI",
        notes: "Advance",
        source: "booking",
        transactionId: "SUR20261212L01T000500",
      },
      booking: {
        id: "bk-1",
        customerId: "cus-1",
        bookingDate: "2026-12-12",
        material: "SAND",
        loads: 2,
        pricePerLoad: 5000,
        totalAmount: 10000,
        deliveryStatus: "PENDING",
        remarks: "",
        payments: [],
      },
      customer: {
        id: "cus-1",
        name: "Ramesh Kumar",
        mobile: "9988776655",
        village: "Kakinada",
        createdAt: "2026-12-12",
      },
      settings: {
        businessName: "Surada Tractor & Earthmovers",
        ownerName: "Surada Ganesh",
        mobile: "9876543210",
        email: "owner@surada.in",
        address: "Main Road",
        currency: "INR",
      },
    };

    const resolved = attachReceiptToPayload(rawPayload, [receipt]);
    expect(resolved?.receipt?.transactionId).toBe("SUR20261212L01T000500");
  });

  it("renders clean ADR-025 ReceiptDialog without verbose SHA-256/seal text or status pills", () => {
    const receipt = makeSampleReceipt();
    const payload: ReceiptPayload = {
      kind: "receipt",
      receipt,
    };

    render(<ReceiptDialog open onOpenChange={() => {}} payload={payload} />);

    expect(screen.getAllByText("SUR20261212L01T000500").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Digital Verification & Tamper Seal/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/SHA-256 Hash:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/FINALIZED/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/RCP-20261212-000500/i)).not.toBeInTheDocument();
  });

  it("locks BulkPaymentDialog to the clicked customer without showing a multi-customer selector", async () => {
    render(
      <DemoStoreProvider>
        <LockedBulkPayHarness />
      </DemoStoreProvider>,
    );

    expect(await screen.findByText("Selected Customer")).toBeInTheDocument();
    expect(screen.getByText("Lakshmi Devi")).toBeInTheDocument();
    expect(screen.queryByText("Customer with Outstanding Balance")).not.toBeInTheDocument();
    expect(screen.queryByText("Srinivas Reddy")).not.toBeInTheDocument();
  });

  it("detects PDF tampering across Customer, Material, Balance, and Status fields", () => {
    const receipt = makeSampleReceipt();
    const pdfBytes = buildReceiptPdfBytes(receipt);
    const raw = new TextDecoder("latin1").decode(pdfBytes);

    expect(verifyPdfIntegrityAgainstReceipt(pdfBytes, receipt).verificationStatus).toBe("VERIFIED");

    for (const [from, to] of [
      ["Ramesh Kumar", "Fake Person"],
      ["Material: SAND", "Material: ROCK"],
      ["Outstanding Balance: Rs. 6,000.00", "Outstanding Balance: Rs. 0.00"],
      ["Payment Status: PARTIAL", "Payment Status: PAID"],
    ] as const) {
      const tampered = new TextEncoder().encode(raw.replace(from, to));
      const check = verifyPdfIntegrityAgainstReceipt(tampered, receipt);
      expect(check.signatureValid).toBe(false);
      expect(check.verificationStatus).toBe("MISMATCH DETECTED");
    }
  });
});
