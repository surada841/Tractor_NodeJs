import { generateQrMatrix } from "./qr";
import { formatDate, formatINR, todayISO } from "./format";
import type {
  Booking,
  Customer,
  Payment,
  PaymentMode,
  RegisteredBusiness,
  TransactionReceipt,
} from "./types";

/**
 * Extracts exact 3-letter uppercase alphabetic prefix from owner's name,
 * padding deterministically with "OWN" if fewer than 3 letters exist.
 */
export function extractOwnerPrefix(ownerName: string): string {
  let letters = "";
  for (let i = 0; i < ownerName.length; i++) {
    const ch = ownerName[i]!;
    if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) {
      letters += ch.toUpperCase();
      if (letters.length === 3) return letters;
    }
  }
  return `${letters}OWN`.slice(0, 3);
}

export function formatLoadCode(loadNumber: number): string {
  return `L${String(Math.max(1, loadNumber)).padStart(2, "0")}`;
}

/**
 * Generates exact immutable Transaction ID format:
 * [OWNER_PREFIX][YYYYMMDD]L[LOAD_NUMBER]T[TRANSACTION_NUMBER]
 * e.g. GAN20261212L03T000125
 */
export function buildTransactionId(
  ownerName: string,
  transactionDateIso: string,
  loadNumber: number,
  sequenceNumber: number,
): string {
  const prefix = extractOwnerPrefix(ownerName);
  const datePart = (transactionDateIso || todayISO()).slice(0, 10).replaceAll("-", "");
  const loadPart = formatLoadCode(loadNumber);
  const seqPart = `T${String(Math.max(1, sequenceNumber)).padStart(6, "0")}`;
  return `${prefix}${datePart}${loadPart}${seqPart}`;
}

export function buildReceiptNumber(transactionDateIso: string, sequenceNumber: number): string {
  const datePart = (transactionDateIso || todayISO()).slice(0, 10).replaceAll("-", "");
  return `RCP-${datePart}-${String(Math.max(1, sequenceNumber)).padStart(6, "0")}`;
}

/**
 * Pure TypeScript synchronous SHA-256 hash so receipt canonical hashing
 * works deterministically in browser, Capacitor WebView, and Vitest jsdom.
 */
export function sha256HexSync(input: string): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const msg = new TextEncoder().encode(input);
  const bitLen = msg.length * 8;
  const paddedLen = Math.ceil((msg.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(msg, 0);
  buf[msg.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = [H[0]!, H[1]!, H[2]!, H[3]!, H[4]!, H[5]!, H[6]!, H[7]!];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i]! + w[i]!) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0]! + a) >>> 0;
    H[1] = (H[1]! + b) >>> 0;
    H[2] = (H[2]! + c) >>> 0;
    H[3] = (H[3]! + d) >>> 0;
    H[4] = (H[4]! + e) >>> 0;
    H[5] = (H[5]! + f) >>> 0;
    H[6] = (H[6]! + g) >>> 0;
    H[7] = (H[7]! + h) >>> 0;
  }

  return Array.from(H)
    .map((word) => word.toString(16).padStart(8, "0"))
    .join("");
}

export function computeCanonicalReceiptHash(receipt: {
  transactionId: string;
  receiptNumber: string;
  ownerId: string;
  bookingId: string;
  loadNumber: number;
  transactionDate: string;
  totalAmount: number;
  amountPaid: number;
  balanceAmount: number;
  paymentStatus: string;
  paymentMode: string;
  receiptStatus?: string;
}): string {
  const canonical = [
    receipt.transactionId,
    receipt.receiptNumber,
    receipt.ownerId,
    receipt.bookingId,
    String(receipt.loadNumber),
    receipt.transactionDate,
    Number(receipt.totalAmount).toFixed(2),
    Number(receipt.amountPaid).toFixed(2),
    Number(receipt.balanceAmount).toFixed(2),
    receipt.paymentStatus,
    receipt.paymentMode,
    "FINALIZED",
  ].join("|");
  return sha256HexSync(canonical);
}

export function buildPublicVerificationUrl(
  transactionId: string,
  verificationToken: string,
): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://tractorexpo.local";
  return `${origin}/verify/${transactionId}?token=${encodeURIComponent(verificationToken)}`;
}

export function buildWhatsAppMessage(receipt: TransactionReceipt): string {
  return [
    `Hello ${receipt.customerName || "Customer"},`,
    "",
    "Your transaction receipt is ready.",
    "",
    `Transaction ID: ${receipt.transactionId}`,
    `Receipt Number: ${receipt.receiptNumber}`,
    `Amount Paid: ${formatINR(receipt.amountPaid)}`,
    `Payment Status: ${receipt.paymentStatus}`,
    "",
    "Thank you.",
  ].join("\n");
}

export function buildWhatsAppUrl(receipt: TransactionReceipt): {
  whatsappUrl: string;
  message: string;
  hasCustomerMobile: boolean;
} {
  const message = buildWhatsAppMessage(receipt);
  const digits = (receipt.customerMobile || "").replace(/\D/g, "");
  const cleanPhone = digits.length === 10 ? `91${digits}` : digits;
  const encoded = encodeURIComponent(message);
  return {
    message,
    hasCustomerMobile: cleanPhone.length >= 10,
    whatsappUrl: cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`,
  };
}

export function buildReceiptQrPayload(
  receipt: Pick<TransactionReceipt, "customerName" | "customerMobile" | "amountPaid">,
): string {
  const name = receipt.customerName?.trim() || "Customer";
  const phone = receipt.customerMobile?.trim() || "N/A";
  return [
    `Name: ${name}`,
    `Amount Paid: ${formatReceiptPdfAmount(receipt.amountPaid)}`,
    `Mobile: ${phone}`,
  ].join("\n");
}

export function getQrMatrixForReceipt(
  receipt: Pick<TransactionReceipt, "customerName" | "customerMobile" | "amountPaid">,
) {
  return generateQrMatrix(buildReceiptQrPayload(receipt));
}

export function formatReceiptPdfAmount(amount: number): string {
  return `Rs. ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)}`;
}

export function formatReceiptSummaryHeader(receipt: TransactionReceipt): string {
  return `${receipt.businessName} | ${receipt.transactionId} | ${formatDate(receipt.transactionDate)}`;
}

export function createReceiptVerificationToken(seed?: string): string {
  if (!seed && typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    return Array.from(buf)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return sha256HexSync(`vr-tok:${seed ?? Date.now()}:${Math.random()}`).slice(0, 32);
}

export function buildImmutableTransactionReceipt(params: {
  business: RegisteredBusiness;
  booking: Booking;
  customer: Customer | undefined;
  payment: Payment | null;
  loadNumber: number;
  amountPaidThisTx: number;
  totalPaidAfterTx: number;
  paymentMode: PaymentMode | "UNPAID";
  txDate: string;
  sequenceNumber: number;
  verificationToken?: string;
}): TransactionReceipt {
  const {
    business,
    booking,
    customer,
    payment,
    loadNumber,
    amountPaidThisTx,
    totalPaidAfterTx,
    paymentMode,
    txDate,
    sequenceNumber,
    verificationToken,
  } = params;

  const ownerName = business.data.settings.ownerName || "Owner";
  const transactionId = buildTransactionId(ownerName, txDate, loadNumber, sequenceNumber);
  const receiptNumber = buildReceiptNumber(txDate, sequenceNumber);
  const token = verificationToken ?? createReceiptVerificationToken();
  const receiptVerificationUrl = buildPublicVerificationUrl(transactionId, token);

  const balanceAmount = Math.max(0, booking.totalAmount - totalPaidAfterTx);
  const paymentStatus =
    totalPaidAfterTx >= booking.totalAmount
      ? "PAID"
      : totalPaidAfterTx > 0
        ? "PARTIAL"
        : "UNPAID";
  const paymentConfirmed = amountPaidThisTx > 0 && paymentStatus !== "UNPAID";

  const receiptHash = computeCanonicalReceiptHash({
    transactionId,
    receiptNumber,
    ownerId: business.ownerUserId,
    bookingId: booking.id,
    loadNumber,
    transactionDate: txDate,
    totalAmount: booking.totalAmount,
    amountPaid: amountPaidThisTx,
    balanceAmount,
    paymentStatus,
    paymentMode,
    receiptStatus: "FINALIZED",
  });
  const digitalSignature = sha256HexSync(`TRACTOR-SIG-V1|${receiptHash}|${token}`);
  const nowIso = new Date().toISOString();

  return {
    id: `rcp-${sequenceNumber}-${booking.id}`,
    businessId: business.id,
    ownerId: business.ownerUserId,
    ownerName,
    businessName: business.data.settings.businessName,
    businessMobile: business.data.settings.mobile,
    businessAddress: business.data.settings.address,
    bookingId: booking.id,
    paymentId: payment?.id ?? null,
    customerId: booking.customerId,
    customerName: customer?.name ?? "Customer",
    customerMobile: customer?.mobile ?? "",
    customerVillage: customer?.village ?? "",
    transactionId,
    receiptNumber,
    loadNumber,
    loadCode: formatLoadCode(loadNumber),
    bookingDate: booking.bookingDate,
    transactionDate: txDate,
    material: booking.material,
    loads: booking.loads,
    pricePerLoad: booking.pricePerLoad,
    ...(booking.vehicleInfo ? { vehicleInfo: booking.vehicleInfo } : {}),
    totalAmount: booking.totalAmount,
    amountPaid: amountPaidThisTx,
    balanceAmount,
    paymentStatus,
    paymentMode,
    paymentConfirmed,
    receiptStatus: "FINALIZED",
    verificationToken: token,
    receiptVerificationUrl,
    receiptHash,
    digitalSignature,
    createdAt: nowIso,
    finalizedAt: nowIso,
    amendments: [],
  };
}

/**
 * Ensures all seeded or hydrated bookings have deterministic per-business `loadNumber`s
 * and immutable `TransactionReceipt` records assigned with strictly increasing global sequence.
 */
export function hydrateReceiptsAndSequences(
  businesses: RegisteredBusiness[],
  existingGlobalSeq = 0,
): { businesses: RegisteredBusiness[]; globalTransactionSequence: number } {
  let seq = existingGlobalSeq;

  const updatedBusinesses = businesses.map((biz) => {
    const customerMap = new Map(biz.data.customers.map((c) => [c.id, c]));
    const existingReceipts = [...(biz.data.transactionReceipts ?? [])];
    const receiptByPaymentId = new Map(
      existingReceipts.filter((r) => r.paymentId).map((r) => [r.paymentId!, r]),
    );

    let nextLoadNum = Math.max(0, ...biz.data.bookings.map((b) => b.loadNumber ?? 0));
    const sortedAscIds = [...biz.data.bookings]
      .filter((b) => !b.loadNumber)
      .sort((a, b) => a.bookingDate.localeCompare(b.bookingDate) || a.id.localeCompare(b.id))
      .map((b) => b.id);
    const assignedLoadNum = new Map<string, number>();
    for (const bid of sortedAscIds) {
      nextLoadNum += 1;
      assignedLoadNum.set(bid, nextLoadNum);
    }

    const nextBookings = biz.data.bookings.map((booking) => {
      const loadNumber = booking.loadNumber ?? assignedLoadNum.get(booking.id) ?? 1;
      let runningPaid = 0;
      const nextPayments = booking.payments.map((payment) => {
        runningPaid += payment.amount;
        const existingForPay = receiptByPaymentId.get(payment.id);
        if (existingForPay) {
          return payment.transactionId
            ? payment
            : { ...payment, transactionId: existingForPay.transactionId };
        }
        if (payment.transactionId) {
          return payment;
        }
        seq += 1;
        const token = createReceiptVerificationToken(`${biz.id}:${payment.id}:${seq}`);
        const receipt = buildImmutableTransactionReceipt({
          business: biz,
          booking: { ...booking, loadNumber },
          customer: customerMap.get(booking.customerId),
          payment,
          loadNumber,
          amountPaidThisTx: payment.amount,
          totalPaidAfterTx: runningPaid,
          paymentMode: payment.mode,
          txDate: payment.date,
          sequenceNumber: seq,
          verificationToken: token,
        });
        existingReceipts.push(receipt);
        receiptByPaymentId.set(payment.id, receipt);
        return { ...payment, transactionId: receipt.transactionId };
      });

      return {
        ...booking,
        loadNumber,
        payments: nextPayments,
      };
    });

    return {
      ...biz,
      data: {
        ...biz.data,
        bookings: nextBookings,
        transactionReceipts: existingReceipts.sort((a, b) =>
          b.finalizedAt.localeCompare(a.finalizedAt),
        ),
      },
    };
  });

  return { businesses: updatedBusinesses, globalTransactionSequence: seq };
}
