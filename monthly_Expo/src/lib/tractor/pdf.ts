import { formatDate } from "./format";
import { generateQrMatrix } from "./qr";
import {
  buildReceiptQrPayload,
  computeCanonicalReceiptHash,
  formatReceiptPdfAmount,
} from "./receipts";
import type { TransactionReceipt } from "./types";

function escapePdfString(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === "\\") out += "\\\\";
    else if (ch === "(") out += "\\(";
    else if (ch === ")") out += "\\)";
    else if (ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 126) out += ch;
    else if (ch === "\u20B9") out += "Rs. ";
    else out += " ";
  }
  return out;
}

/**
 * Builds a standards-compliant binary PDF 1.4 receipt containing the business header,
 * Transaction ID, Receipt Number, load/customer/payment breakdown, vector QR modules,
 * SHA-256 canonical integrity hash, digital verification seal, and security statement.
 */
export function buildReceiptPdfBytes(receipt: TransactionReceipt): Uint8Array {
  const qr = generateQrMatrix(buildReceiptQrPayload(receipt));
  const ops: string[] = [];

  const rectFill = (x: number, y: number, w: number, h: number, r: number, g: number, b: number) => {
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  };
  const rectStroke = (x: number, y: number, w: number, h: number, r: number, g: number, b: number) => {
    ops.push(`0.8 w ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`);
  };
  const text = (
    font: "F1" | "F2" | "F3",
    size: number,
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    value: string,
  ) => {
    ops.push(
      `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${escapePdfString(value)}) Tj ET`,
    );
  };

  // Page size: A4 (595 x 842 pt)
  const margin = 40;
  const contentW = 515;
  let y = 802;

  // Header band
  rectFill(margin, y - 74, contentW, 74, 0.059, 0.09, 0.165);
  text("F2", 15, margin + 14, y - 24, 1, 1, 1, receipt.businessName);
  text(
    "F1",
    9.5,
    margin + 14,
    y - 40,
    0.88,
    0.91,
    0.94,
    `Owner: ${receipt.ownerName}  |  Phone: ${receipt.businessMobile || "-"}`,
  );
  if (receipt.businessAddress) {
    text("F1", 8.5, margin + 14, y - 55, 0.79, 0.83, 0.88, receipt.businessAddress.slice(0, 72));
  }
  text("F2", 10, margin + contentW - 175, y - 24, 0.98, 0.75, 0.14, "OFFICIAL TRANSACTION RECEIPT");
  text("F1", 8.5, margin + contentW - 175, y - 40, 1, 1, 1, `Receipt Status: ${receipt.receiptStatus}`);

  y -= 92;

  // Transaction Info
  rectFill(margin, y - 78, contentW, 78, 0.97, 0.98, 0.99);
  rectStroke(margin, y - 78, contentW, 78, 0.79, 0.83, 0.88);
  text("F2", 10, margin + 12, y - 18, 0.06, 0.09, 0.16, "TRANSACTION INFORMATION");
  text("F2", 10, margin + 12, y - 36, 0.06, 0.09, 0.16, `Transaction ID: ${receipt.transactionId}`);
  text("F1", 9.5, margin + 12, y - 52, 0.2, 0.25, 0.33, `Receipt Number: ${receipt.receiptNumber}`);
  text(
    "F1",
    9.5,
    margin + 12,
    y - 68,
    0.2,
    0.25,
    0.33,
    `Load Number: ${receipt.loadCode}  |  Booking Date: ${formatDate(receipt.bookingDate)}`,
  );
  text("F1", 9, margin + 305, y - 36, 0.2, 0.25, 0.33, `Tx Date: ${formatDate(receipt.transactionDate)}`);
  text("F1", 8.5, margin + 305, y - 52, 0.2, 0.25, 0.33, `Finalized: ${receipt.finalizedAt.slice(0, 19).replace("T", " ")}`);

  y -= 94;

  // Customer & Load Details
  rectFill(margin, y - 82, contentW, 82, 1, 1, 1);
  rectStroke(margin, y - 82, contentW, 82, 0.79, 0.83, 0.88);
  text("F2", 10, margin + 12, y - 18, 0.06, 0.09, 0.16, "CUSTOMER & LOAD DETAILS");
  text(
    "F1",
    9.5,
    margin + 12,
    y - 36,
    0.06,
    0.09,
    0.16,
    `Customer: ${receipt.customerName} (${receipt.customerMobile || "-"})`,
  );
  text("F1", 9.5, margin + 12, y - 52, 0.2, 0.25, 0.33, `Village / Site: ${receipt.customerVillage || "-"}`);
  text(
    "F1",
    9.5,
    margin + 12,
    y - 68,
    0.2,
    0.25,
    0.33,
    `Material: ${receipt.material}  |  Qty: ${receipt.loads} loads x ${formatReceiptPdfAmount(receipt.pricePerLoad)}`,
  );

  y -= 98;

  // Settlement Summary
  rectFill(margin, y - 102, contentW, 102, 1.0, 0.984, 0.922);
  rectStroke(margin, y - 102, contentW, 102, 0.988, 0.827, 0.302);
  text("F2", 10, margin + 12, y - 18, 0.47, 0.21, 0.06, "PAYMENT & SETTLEMENT SUMMARY");
  text(
    "F1",
    10,
    margin + 12,
    y - 38,
    0.06,
    0.09,
    0.16,
    `Total Amount: ${formatReceiptPdfAmount(receipt.totalAmount)}`,
  );
  text(
    "F2",
    11,
    margin + 12,
    y - 58,
    0.016,
    0.471,
    0.341,
    `Amount Paid: ${formatReceiptPdfAmount(receipt.amountPaid)}`,
  );
  text(
    "F1",
    10,
    margin + 12,
    y - 78,
    0.745,
    0.071,
    0.235,
    `Outstanding Balance: ${formatReceiptPdfAmount(receipt.balanceAmount)}`,
  );
  text("F2", 9.5, margin + 290, y - 38, 0.06, 0.09, 0.16, `Payment Status: ${receipt.paymentStatus}`);
  text("F1", 9.5, margin + 290, y - 56, 0.2, 0.25, 0.33, `Payment Mode: ${receipt.paymentMode}`);
  text(
    "F2",
    9,
    margin + 290,
    y - 74,
    receipt.paymentConfirmed ? 0.016 : 0.706,
    receipt.paymentConfirmed ? 0.471 : 0.325,
    receipt.paymentConfirmed ? 0.341 : 0.035,
    receipt.paymentConfirmed
      ? "Payment Confirmed: YES (Recorded)"
      : "Payment Confirmed: NO (Pending Payment)",
  );

  y -= 120;

  // Security & Vector QR Code Box
  rectFill(margin, y - 188, contentW, 188, 0.97, 0.98, 0.99);
  rectStroke(margin, y - 188, contentW, 188, 0.58, 0.64, 0.72);
  text("F2", 10, margin + 12, y - 18, 0.06, 0.09, 0.16, "SECURITY, QR VERIFICATION & DIGITAL INTEGRITY");

  // White QR backing + QR modules drawn in PDF coordinates
  const qrSizePt = 108;
  const qrX = margin + 14;
  const qrY = y - 138;
  rectFill(qrX - 4, qrY - 4, qrSizePt + 8, qrSizePt + 8, 1, 1, 1);
  const modCount = qr.length;
  const cell = qrSizePt / modCount;
  ops.push("0.059 0.090 0.165 rg");
  for (let row = 0; row < modCount; row++) {
    for (let col = 0; col < modCount; col++) {
      if (qr[row]![col]) {
        const px = qrX + col * cell;
        const py = qrY + (modCount - 1 - row) * cell;
        ops.push(`${px.toFixed(2)} ${py.toFixed(2)} ${cell.toFixed(2)} ${cell.toFixed(2)} re`);
      }
    }
  }
  ops.push("f");

  text("F2", 8, qrX, y - 154, 0.06, 0.09, 0.16, receipt.transactionId);

  // Hidden integrity comment bound to canonical receipt hash + amount
  ops.push(`%TX_SEAL:${receipt.transactionId}:${receipt.receiptHash}`);

  const streamContent = ops.join("\n");
  const encoder = new TextEncoder();
  const streamBytes = encoder.encode(streamContent);

  const objects: string[] = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >> endobj\n",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
    "6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier >> endobj\n",
    `7 0 obj << /Length ${streamBytes.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length);
    pdf += obj;
  }
  const xrefPos = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]!).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return encoder.encode(pdf);
}

export function buildReceiptPdfBlob(receipt: TransactionReceipt): Blob {
  const bytes = buildReceiptPdfBytes(receipt);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

export function downloadReceiptPdf(receipt: TransactionReceipt): string {
  const blob = buildReceiptPdfBlob(receipt);
  const url = URL.createObjectURL(blob);
  const filename = `receipt-${receipt.transactionId}.pdf`;
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}

/**
 * Verifies an uploaded/checked receipt PDF against the authoritative TransactionReceipt:
 * checks embedded canonical seal, visible Transaction ID, and formatted paid/total amounts.
 */
export function verifyPdfIntegrityAgainstReceipt(
  pdfBytes: Uint8Array,
  authoritative: TransactionReceipt,
): { signatureValid: boolean; verificationStatus: "VERIFIED" | "MISMATCH DETECTED" | "CANCELLED"; message: string } {
  const text = new TextDecoder("latin1").decode(pdfBytes);
  const expectedSeal = `%TX_SEAL:${authoritative.transactionId}:${authoritative.receiptHash}`;
  const expectedCanonical = computeCanonicalReceiptHash(authoritative);
  const expectedPaid = formatReceiptPdfAmount(authoritative.amountPaid);
  const expectedTotal = formatReceiptPdfAmount(authoritative.totalAmount);
  const expectedBalance = formatReceiptPdfAmount(authoritative.balanceAmount);

  const hasValidHeader = text.startsWith("%PDF-");
  const hasSeal = text.includes(expectedSeal) && authoritative.receiptHash === expectedCanonical;
  const hasReceiptNumber = text.includes(`Receipt Number: ${authoritative.receiptNumber}`);
  const hasCustomerText = text.includes(`Customer: ${authoritative.customerName}`);
  const hasMaterialText = text.includes(`Material: ${authoritative.material}`);
  const hasPaidText = text.includes(`Amount Paid: ${expectedPaid}`);
  const hasTotalText = text.includes(`Total Amount: ${expectedTotal}`);
  const hasBalanceText = text.includes(`Outstanding Balance: ${expectedBalance}`);
  const hasStatusText = text.includes(`Payment Status: ${authoritative.paymentStatus}`);

  if (
    !hasValidHeader ||
    !hasSeal ||
    !hasReceiptNumber ||
    !hasCustomerText ||
    !hasMaterialText ||
    !hasPaidText ||
    !hasTotalText ||
    !hasBalanceText ||
    !hasStatusText
  ) {
    return {
      signatureValid: false,
      verificationStatus: "MISMATCH DETECTED",
      message:
        "Digital integrity verification failed: PDF document contents or amount do not match the authoritative receipt record.",
    };
  }

  if (authoritative.receiptStatus === "CANCELLED") {
    return {
      signatureValid: true,
      verificationStatus: "CANCELLED",
      message: "PDF matches record, but this transaction receipt has been cancelled.",
    };
  }

  return {
    signatureValid: true,
    verificationStatus: "VERIFIED",
    message: "PDF digital integrity seal and amounts match the authoritative receipt record.",
  };
}
