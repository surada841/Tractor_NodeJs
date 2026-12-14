import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { DemoStoreProvider, useDemoStore } from "@/lib/tractor/demo-store";
import { buildReceiptPdfBytes, verifyPdfIntegrityAgainstReceipt } from "@/lib/tractor/pdf";
import { generateQrMatrix } from "@/lib/tractor/qr";
import {
  buildReceiptNumber,
  buildTransactionId,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  computeCanonicalReceiptHash,
  extractOwnerPrefix,
} from "@/lib/tractor/receipts";
import type { TransactionReceipt } from "@/lib/tractor/types";

function makeSampleReceipt(overrides?: Partial<TransactionReceipt>): TransactionReceipt {
  const base: TransactionReceipt = {
    id: "rcp-125-load-3",
    businessId: "biz-1",
    ownerId: "usr-gan",
    ownerName: "Ganesh",
    businessName: "Ganesh Tractor Works",
    businessMobile: "9876543210",
    businessAddress: "Main Road",
    bookingId: "load-3",
    paymentId: "pay-125",
    customerId: "cus-1",
    customerName: "Ramesh Kumar",
    customerMobile: "9988776655",
    customerVillage: "Kakinada",
    transactionId: "GAN20261212L03T000125",
    receiptNumber: "RCP-20261212-000125",
    loadNumber: 3,
    loadCode: "L03",
    bookingDate: "2026-12-12",
    transactionDate: "2026-12-12",
    material: "SAND",
    loads: 1,
    pricePerLoad: 1000,
    totalAmount: 1000,
    amountPaid: 1000,
    balanceAmount: 0,
    paymentStatus: "PAID",
    paymentMode: "UPI",
    paymentConfirmed: true,
    receiptStatus: "FINALIZED",
    verificationToken: "tok-gan-000125",
    receiptVerificationUrl: "https://tractorexpo.local/verify/GAN20261212L03T000125?token=tok-gan-000125",
    receiptHash: "",
    digitalSignature: "sig-sample",
    createdAt: "2026-12-12T10:00:00.000Z",
    finalizedAt: "2026-12-12T10:00:00.000Z",
    amendments: [],
    ...overrides,
  };
  return {
    ...base,
    receiptHash: computeCanonicalReceiptHash(base),
  };
}

describe("Secure Transaction Receipts, IDs, QR, PDF & Verification", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("generates exact Transaction ID format [OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]", () => {
    expect(buildTransactionId("Ganesh", "2026-12-12", 3, 125)).toBe("GAN20261212L03T000125");
    expect(buildTransactionId("ganesh rao", "2026-12-12", 3, 125)).toBe("GAN20261212L03T000125");
    expect(buildTransactionId("A. K. Rao", "2026-12-12", 12, 7)).toBe("AKR20261212L12T000007");
    expect(extractOwnerPrefix("Al")).toBe("ALO");
    expect(extractOwnerPrefix("99")).toBe("OWN");
    expect(buildReceiptNumber("2026-12-12", 125)).toBe("RCP-20261212-000125");
  });

  it("produces unique QR code matrices per receipt verification URL", () => {
    const r1 = makeSampleReceipt();
    const r2 = makeSampleReceipt({
      transactionId: "GAN20261212L03T000126",
      receiptVerificationUrl:
        "https://tractorexpo.local/verify/GAN20261212L03T000126?token=tok-gan-000126",
    });

    const q1 = generateQrMatrix(r1.receiptVerificationUrl);
    const q2 = generateQrMatrix(r2.receiptVerificationUrl);

    expect(q1.length).toBeGreaterThanOrEqual(21);
    expect(JSON.stringify(q1)).not.toBe(JSON.stringify(q2));
  });

  it("detects PDF amount tampering (Rs. 1,000.00 -> Rs. 2,000.00) while preserving original receipt integrity", () => {
    const receipt = makeSampleReceipt({ totalAmount: 1000, amountPaid: 1000, balanceAmount: 0 });
    const pdfBytes = buildReceiptPdfBytes(receipt);
    const rawPdf = new TextDecoder("latin1").decode(pdfBytes);

    expect(rawPdf.startsWith("%PDF-")).toBe(true);
    expect(rawPdf).toContain("GAN20261212L03T000125");
    expect(rawPdf).toContain("Amount Paid: Rs. 1,000.00");

    // Unmodified PDF passes signature check
    const cleanCheck = verifyPdfIntegrityAgainstReceipt(pdfBytes, receipt);
    expect(cleanCheck.signatureValid).toBe(true);
    expect(cleanCheck.verificationStatus).toBe("VERIFIED");

    // Tamper the downloaded PDF text amount from Rs. 1,000.00 to Rs. 2,000.00
    const tamperedPdf = rawPdf.replaceAll("1,000.00", "2,000.00");
    const tamperedBytes = new TextEncoder().encode(tamperedPdf);
    const tamperedCheck = verifyPdfIntegrityAgainstReceipt(tamperedBytes, receipt);
    expect(tamperedCheck.signatureValid).toBe(false);
    expect(tamperedCheck.verificationStatus).toBe("MISMATCH DETECTED");
    // Original record itself still retains 1000
    expect(receipt.amountPaid).toBe(1000);
  });

  it("prepares WhatsApp verification messages and handles missing customer mobile", () => {
    const receiptWithMobile = makeSampleReceipt({ customerMobile: "9876543210" });
    const msg = buildWhatsAppMessage(receiptWithMobile);
    expect(msg).toContain("GAN20261212L03T000125");
    expect(msg).toContain("PAID");
    expect(msg).not.toContain(receiptWithMobile.receiptVerificationUrl);

    const withMobileUrl = buildWhatsAppUrl(receiptWithMobile);
    expect(withMobileUrl.hasCustomerMobile).toBe(true);
    expect(withMobileUrl.whatsappUrl).toContain("https://wa.me/919876543210");

    const withoutMobileUrl = buildWhatsAppUrl(makeSampleReceipt({ customerMobile: "" }));
    expect(withoutMobileUrl.hasCustomerMobile).toBe(false);
    expect(withoutMobileUrl.whatsappUrl).toContain("https://wa.me/?text=");
  });

  it("enforces global non-reusable sequences, owner isolation, immutability, cancellation, and public verification", () => {
    const { result } = renderHook(() => useDemoStore(), { wrapper: DemoStoreProvider });

    act(() => {
      result.current.loginAsDemoAccount("usr-owner-1");
    });

    const owner1InitialCount = result.current.receipts.length;
    expect(owner1InitialCount).toBeGreaterThan(0);

    let booking1Id = "";
    act(() => {
      const booking = result.current.saveBooking({
        customerId: result.current.data.customers[0]!.id,
        bookingDate: "2026-12-12",
        material: "SAND",
        loads: 1,
        pricePerLoad: 1000,
        totalAmount: 1000,
        deliveryStatus: "PENDING",
        remarks: "Site A",
        initialPayment: { amount: 1000, mode: "UPI", notes: "Full advance" },
      });
      booking1Id = booking.id;
    });

    const owner1Receipt = result.current.getLatestReceiptForBooking(booking1Id);
    expect(owner1Receipt).toBeDefined();
    expect(owner1Receipt!.transactionId).toMatch(/^SUR20261212L\d{2,}T\d{6,}$/);
    expect(owner1Receipt!.amountPaid).toBe(1000);
    expect(owner1Receipt!.paymentConfirmed).toBe(true);

    // Cancel owner1Receipt and verify sequence is retired permanently
    act(() => {
      result.current.cancelTransactionReceipt(owner1Receipt!.transactionId, "Customer cancelled");
    });

    const cancelledPublic = result.current.verifyReceiptPublic(
      owner1Receipt!.transactionId,
      owner1Receipt!.verificationToken,
    );
    expect(cancelledPublic.verificationStatus).toBe("CANCELLED");

    // Add amendment without altering original amounts or hash
    act(() => {
      result.current.addReceiptAmendment(owner1Receipt!.transactionId, "Audit clarification");
    });
    const amended = result.current.receipts.find(
      (r) => r.transactionId === owner1Receipt!.transactionId,
    );
    expect(amended!.amountPaid).toBe(1000);
    expect(amended!.receiptHash).toBe(owner1Receipt!.receiptHash);
    expect(amended!.amendments.length).toBeGreaterThanOrEqual(2);

    // Switch to owner 2 (Kiran Naidu -> KIR prefix), check isolation + monotonic global sequence
    act(() => {
      result.current.loginAsDemoAccount("usr-owner-2");
    });

    expect(
      result.current.receipts.some((r) => r.transactionId === owner1Receipt!.transactionId),
    ).toBe(false);

    let booking2Id = "";
    act(() => {
      const b2 = result.current.saveBooking({
        customerId: result.current.data.customers[0]!.id,
        bookingDate: "2026-12-12",
        material: "GRAVEL",
        loads: 2,
        pricePerLoad: 1500,
        totalAmount: 3000,
        deliveryStatus: "PENDING",
        remarks: "Site B",
        initialPayment: { amount: 1500, mode: "CASH", notes: "Partial" },
      });
      booking2Id = b2.id;
    });

    const owner2Receipt = result.current.getLatestReceiptForBooking(booking2Id);
    expect(owner2Receipt).toBeDefined();
    expect(owner2Receipt!.transactionId).toMatch(/^KIR20261212L\d{2,}T\d{6,}$/);

    const seq1 = Number(owner1Receipt!.transactionId.split("T").at(-1));
    const seq2 = Number(owner2Receipt!.transactionId.split("T").at(-1));
    expect(seq2).toBeGreaterThan(seq1);

    // Public verification checks across owners
    const verified2 = result.current.verifyReceiptPublic(
      owner2Receipt!.transactionId,
      owner2Receipt!.verificationToken,
    );
    expect(verified2.verificationStatus).toBe("VERIFIED");
    expect(verified2.receipt!.amountPaid).toBe(1500);

    const mismatch = result.current.verifyReceiptPublic(
      owner2Receipt!.transactionId,
      "tampered-token",
    );
    expect(mismatch.verificationStatus).toBe("MISMATCH DETECTED");

    const notFound = result.current.verifyReceiptPublic("NOPE20261212L01T999999");
    expect(notFound.verificationStatus).toBe("NOT FOUND");
  });
});
