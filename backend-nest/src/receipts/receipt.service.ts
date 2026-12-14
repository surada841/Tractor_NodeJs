import { Injectable } from '@nestjs/common';
import { Booking, Payment, Prisma, TransactionReceipt } from '@prisma/client';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import Decimal from 'decimal.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import { AuditService } from '../audit/audit.service';
import { ApiException } from '../common/api.exception';
import { formatDateOnly, toDecimal, toMoneyNumber } from '../common/date.util';
import { loadAppConfig } from '../config/app.config';
import { PrismaService } from '../database/prisma.service';
import {
  buildReceiptNumber,
  buildTransactionId,
  formatLoadCode,
  nextGlobalTransactionSequence,
} from './transaction-id-generator';

export interface AmendmentDto {
  id: string;
  reason: string;
  amendmentDetails: string | null;
  amendedBy: string;
  amendedAt: string;
}

export interface ReceiptDto {
  id: string;
  businessId: string;
  ownerId: string;
  ownerName: string;
  businessName: string;
  businessMobile: string | null;
  businessAddress: string | null;
  bookingId: string;
  paymentId: string | null;
  customerId: string;
  customerName: string;
  customerMobile: string | null;
  customerVillage: string | null;
  transactionId: string;
  receiptNumber: string;
  loadNumber: number;
  loadCode: string;
  bookingDate: string;
  transactionDate: string;
  material: string;
  loads: number;
  pricePerLoad: number;
  vehicleInfo: string | null;
  totalAmount: number;
  amountPaid: number;
  balanceAmount: number;
  paymentStatus: string;
  paymentMode: string;
  paymentConfirmed: boolean;
  receiptStatus: string;
  verificationToken: string;
  receiptVerificationUrl: string;
  receiptHash: string;
  digitalSignature: string;
  createdAt: string;
  finalizedAt: string;
  amendments: AmendmentDto[];
}

@Injectable()
export class ReceiptService {
  private readonly verifyBaseUrl: string;
  private readonly storageDir: string;
  private readonly signingSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {
    const cfg = loadAppConfig();
    this.verifyBaseUrl = cfg.publicVerifyBaseUrl;
    this.storageDir = cfg.receipt.storageDir;
    this.signingSecret = cfg.receipt.signingSecret;
  }

  static computeCanonicalHash(params: {
    txId: string;
    receiptNo: string;
    ownerId: string;
    bookingId: string;
    loadNumber: number;
    txDate: string;
    totalAmount: Decimal.Value;
    amountPaid: Decimal.Value;
    balance: Decimal.Value;
    paymentStatus: string;
    paymentMode: string;
  }): string {
    const canonical = [
      params.txId,
      params.receiptNo,
      params.ownerId,
      params.bookingId,
      String(params.loadNumber),
      params.txDate,
      toDecimal(params.totalAmount).toFixed(2),
      toDecimal(params.amountPaid).toFixed(2),
      toDecimal(params.balance).toFixed(2),
      params.paymentStatus,
      params.paymentMode,
      'FINALIZED',
    ].join('|');
    return createHash('sha256').update(canonical, 'utf8').digest('hex');
  }

  static hmacSha256Hex(payload: string, secret: string): string {
    return createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  }

  async mintReceipt(
    tx: Prisma.TransactionClient,
    params: {
      businessId: string;
      ownerId: string;
      booking: Booking;
      payment: Payment | null;
      amountPaidThisTx: Decimal;
      totalPaidAfterTx: Decimal;
      paymentMode: string;
      txDate: Date;
    },
  ): Promise<TransactionReceipt> {
    const bs = await tx.businessSettings.findUnique({ where: { businessId: params.businessId } });
    if (!bs) throw ApiException.notFound('Business settings not found.');

    const customer = await tx.customer.findFirst({
      where: { id: params.booking.customerId, businessId: params.businessId, status: 'ACTIVE' },
    });
    if (!customer) throw ApiException.notFound('Customer not found.');

    const loadNum = params.booking.loadNumber ?? 1;
    const seq = await nextGlobalTransactionSequence(tx);
    const ownerName = bs.ownerName ?? bs.businessName;
    const txDateStr = formatDateOnly(params.txDate);
    const txId = buildTransactionId(ownerName, txDateStr, loadNum, seq);
    const receiptNo = buildReceiptNumber(txDateStr, seq);

    const totalDec = toDecimal(params.booking.totalAmount);
    const balanceDec = Decimal.max(0, totalDec.minus(params.totalPaidAfterTx)).toDecimalPlaces(2);
    const payStatus = params.totalPaidAfterTx.gte(totalDec)
      ? 'PAID'
      : params.totalPaidAfterTx.gt(0)
        ? 'PARTIAL'
        : 'UNPAID';
    const confirmed = params.amountPaidThisTx.gt(0) && payStatus !== 'UNPAID';

    const token = randomBytes(18).toString('base64url');
    const verifyUrl = `${this.verifyBaseUrl}/verify/${txId}?token=${encodeURIComponent(token)}`;

    const hash = ReceiptService.computeCanonicalHash({
      txId,
      receiptNo,
      ownerId: params.ownerId,
      bookingId: params.booking.id,
      loadNumber: loadNum,
      txDate: txDateStr,
      totalAmount: totalDec,
      amountPaid: params.amountPaidThisTx,
      balance: balanceDec,
      paymentStatus: payStatus,
      paymentMode: params.paymentMode,
    });
    const signature = ReceiptService.hmacSha256Hex(`TRACTOR-SIG-V1|${hash}|${token}`, this.signingSecret);

    const now = new Date();
    let saved = await tx.transactionReceipt.create({
      data: {
        businessId: params.businessId,
        ownerId: params.ownerId,
        bookingId: params.booking.id,
        paymentId: params.payment?.id ?? null,
        customerId: customer.id,
        transactionId: txId,
        receiptNumber: receiptNo,
        loadNumber: loadNum,
        bookingDate: params.booking.bookingDate,
        transactionDate: params.txDate,
        ownerName,
        businessName: bs.businessName,
        businessMobile: bs.mobile,
        businessAddress: bs.address,
        customerName: customer.name,
        customerMobile: customer.mobile,
        customerVillage: customer.village,
        material: params.booking.material,
        loads: params.booking.loads,
        pricePerLoad: params.booking.pricePerLoad,
        vehicleInfo: params.booking.vehicleInfo,
        totalAmount: params.booking.totalAmount,
        amountPaid: params.amountPaidThisTx.toFixed(2),
        balanceAmount: balanceDec.toFixed(2),
        paymentStatus: payStatus,
        paymentMode: params.paymentMode,
        paymentConfirmed: confirmed,
        receiptStatus: 'FINALIZED',
        verificationToken: token,
        receiptVerificationUrl: verifyUrl,
        receiptHash: hash,
        digitalSignature: signature,
        createdAt: now,
        finalizedAt: now,
      },
    });

    if (params.payment) {
      await tx.payment.update({
        where: { id: params.payment.id },
        data: { transactionId: txId },
      });
    }

    try {
      await fs.mkdir(this.storageDir, { recursive: true });
      const pdfPath = path.resolve(this.storageDir, `${txId}.pdf`);
      const pdfBytes = await this.renderPdfBytes(saved);
      await fs.writeFile(pdfPath, pdfBytes);
      saved = await tx.transactionReceipt.update({
        where: { id: saved.id },
        data: { receiptFilePath: pdfPath },
      });
    } catch {
      // PDF can always be regenerated deterministically from immutable DB fields.
    }

    return saved;
  }

  async issueOrGetForBooking(businessId: string, ownerId: string, bookingId: string): Promise<ReceiptDto> {
    return this.prisma.withTenant(businessId, async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id: bookingId, businessId, status: 'ACTIVE' },
      });
      if (!booking) throw ApiException.notFound('Booking not found.');

      const existing = await tx.transactionReceipt.findFirst({
        where: { bookingId, businessId, receiptStatus: 'FINALIZED' },
        orderBy: { createdAt: 'desc' },
      });
      if (existing) {
        return this.toDto(tx, existing, false);
      }

      const pays = await tx.payment.findMany({
        where: { businessId, bookingId },
        orderBy: { paymentDate: 'asc' },
      });
      const totalPaid = pays.reduce((acc, p) => acc.plus(toDecimal(p.amount)), new Decimal(0));
      const latestPay = pays.length > 0 ? pays[pays.length - 1] : null;
      const txPaid = latestPay ? toDecimal(latestPay.amount) : new Decimal(0);
      const mode = latestPay ? latestPay.mode : 'UNPAID';
      const txDate = latestPay ? latestPay.paymentDate : booking.bookingDate;

      const minted = await this.mintReceipt(tx, {
        businessId,
        ownerId,
        booking,
        payment: latestPay,
        amountPaidThisTx: txPaid,
        totalPaidAfterTx: totalPaid,
        paymentMode: mode,
        txDate,
      });
      return this.toDto(tx, minted, false);
    });
  }

  async search(params: {
    businessId: string;
    search?: string;
    from?: string;
    to?: string;
    loadNumber?: number;
    paymentStatus?: string;
    sort?: string;
    page?: number;
    size?: number;
  }) {
    const safePage = Math.max(1, params.page ?? 1);
    const safeSize = Math.min(100, Math.max(1, params.size ?? 10));
    const q = (params.search ?? '').trim().toLowerCase();

    return this.prisma.withTenant(params.businessId, async (tx) => {
      const all = await tx.transactionReceipt.findMany({
        where: { businessId: params.businessId },
        orderBy: { createdAt: 'desc' },
      });

      const filtered = all
        .filter((r) => {
          if (!q) return true;
          return (
            r.transactionId.toLowerCase().includes(q) ||
            r.receiptNumber.toLowerCase().includes(q) ||
            r.customerName.toLowerCase().includes(q)
          );
        })
        .filter((r) => !params.from || formatDateOnly(r.transactionDate) >= params.from)
        .filter((r) => !params.to || formatDateOnly(r.transactionDate) <= params.to)
        .filter((r) => params.loadNumber === undefined || r.loadNumber === params.loadNumber)
        .filter(
          (r) =>
            !params.paymentStatus ||
            !params.paymentStatus.trim() ||
            r.paymentStatus.toLowerCase() === params.paymentStatus.trim().toLowerCase(),
        )
        .sort((a, b) =>
          params.sort?.toLowerCase() === 'oldest'
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : b.createdAt.getTime() - a.createdAt.getTime(),
        );

      const totalVal = filtered.reduce((acc, r) => acc.plus(toDecimal(r.totalAmount)), new Decimal(0));
      const totalPaid = filtered.reduce((acc, r) => acc.plus(toDecimal(r.amountPaid)), new Decimal(0));
      const totalBal = filtered.reduce((acc, r) => acc.plus(toDecimal(r.balanceAmount)), new Decimal(0));

      const fromIdx = (safePage - 1) * safeSize;
      const slice = fromIdx >= filtered.length ? [] : filtered.slice(fromIdx, fromIdx + safeSize);
      const items = await Promise.all(slice.map((r) => this.toDto(tx, r, false)));
      const totalPages = Math.max(1, Math.ceil(filtered.length / safeSize));

      return {
        items,
        page: safePage,
        size: safeSize,
        totalElements: filtered.length,
        totalPages,
        summary: {
          totalReceipts: filtered.length,
          totalTransactionValue: toMoneyNumber(totalVal),
          totalAmountCollected: toMoneyNumber(totalPaid),
          totalOutstandingBalance: toMoneyNumber(totalBal),
        },
      };
    });
  }

  async getByTransactionId(businessId: string, transactionId: string): Promise<ReceiptDto> {
    return this.prisma.withTenant(businessId, async (tx) => {
      const r = await tx.transactionReceipt.findFirst({
        where: { businessId, transactionId: { equals: transactionId, mode: 'insensitive' } },
      });
      if (!r) throw ApiException.notFound('Receipt not found.');
      return this.toDto(tx, r, false);
    });
  }

  async getPdfBytes(businessId: string, transactionId: string): Promise<Buffer> {
    return this.prisma.withTenant(businessId, async (tx) => {
      const r = await tx.transactionReceipt.findFirst({
        where: { businessId, transactionId: { equals: transactionId, mode: 'insensitive' } },
      });
      if (!r) throw ApiException.notFound('Receipt not found.');
      return this.renderPdfBytes(r);
    });
  }

  buildQrPayload(e: TransactionReceipt): string {
    const name = e.customerName?.trim() || 'Customer';
    const phone = e.customerMobile?.trim() || 'N/A';
    return [
      `Name: ${name}`,
      `Amount Paid: Rs. ${toDecimal(e.amountPaid).toFixed(2)}`,
      `Mobile: ${phone}`,
    ].join('\n');
  }

  async getQrPngBytes(businessId: string, transactionId: string): Promise<Buffer> {
    return this.prisma.withTenant(businessId, async (tx) => {
      const r = await tx.transactionReceipt.findFirst({
        where: { businessId, transactionId: { equals: transactionId, mode: 'insensitive' } },
      });
      if (!r) throw ApiException.notFound('Receipt not found.');
      return QRCode.toBuffer(this.buildQrPayload(r), { width: 280, margin: 1 });
    });
  }

  async prepareWhatsApp(businessId: string, transactionId: string) {
    return this.prisma.withTenant(businessId, async (tx) => {
      const e = await tx.transactionReceipt.findFirst({
        where: { businessId, transactionId: { equals: transactionId, mode: 'insensitive' } },
      });
      if (!e) throw ApiException.notFound('Receipt not found.');

      const msg = [
        `Hello ${e.customerName || 'Customer'},`,
        '',
        'Your transaction receipt is ready.',
        '',
        `Transaction ID: ${e.transactionId}`,
        `Amount Paid: Rs. ${toDecimal(e.amountPaid).toFixed(2)}`,
        `Payment Status: ${e.paymentStatus}`,
        '',
        'Thank you.',
      ].join('\n');

      const digits = (e.customerMobile ?? '').replace(/\D/g, '');
      const hasMobile = digits.length >= 10;
      const waUrl = hasMobile
        ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;

      return {
        transactionId: e.transactionId,
        customerName: e.customerName,
        customerMobile: e.customerMobile,
        hasCustomerMobile: hasMobile,
        message: msg,
        whatsappUrl: waUrl,
        verificationUrl: e.receiptVerificationUrl,
        pdfDownloadUrl: `/api/receipts/${e.transactionId}/pdf`,
      };
    });
  }

  async addAmendment(
    businessId: string,
    actorUserId: string,
    transactionId: string,
    reason: string,
    details: string | undefined,
    ip: string,
  ): Promise<AmendmentDto> {
    return this.prisma.withTenant(businessId, async (tx) => {
      const e = await tx.transactionReceipt.findFirst({
        where: { businessId, transactionId: { equals: transactionId, mode: 'insensitive' } },
      });
      if (!e) throw ApiException.notFound('Receipt not found.');

      const am = await tx.receiptAmendment.create({
        data: {
          receiptId: e.id,
          reason: reason.trim(),
          amendmentDetails: details ?? null,
          amendedBy: actorUserId,
        },
      });
      await this.auditService.record(
        actorUserId,
        'BUSINESS_OWNER',
        businessId,
        'UPDATE',
        'RECEIPT_AMENDMENT',
        am.id,
        null,
        ip,
        'SUCCESS',
        null,
        tx,
      );
      return {
        id: am.id,
        reason: am.reason,
        amendmentDetails: am.amendmentDetails,
        amendedBy: am.amendedBy,
        amendedAt: am.amendedAt.toISOString(),
      };
    });
  }

  async cancelReceipt(
    businessId: string,
    actorUserId: string,
    transactionId: string,
    reason: string | undefined,
    ip: string,
  ): Promise<ReceiptDto> {
    return this.prisma.withTenant(businessId, async (tx) => {
      const e = await tx.transactionReceipt.findFirst({
        where: { businessId, transactionId: { equals: transactionId, mode: 'insensitive' } },
      });
      if (!e) throw ApiException.notFound('Receipt not found.');

      const updated = await tx.transactionReceipt.update({
        where: { id: e.id },
        data: { receiptStatus: 'CANCELLED' },
      });

      if (reason && reason.trim() !== '') {
        await tx.receiptAmendment.create({
          data: {
            receiptId: e.id,
            reason: `CANCELLED: ${reason.trim()}`,
            amendedBy: actorUserId,
          },
        });
      }

      await this.auditService.record(
        actorUserId,
        'BUSINESS_OWNER',
        businessId,
        'UPDATE',
        'TRANSACTION_RECEIPT',
        e.id,
        '{"receiptStatus":{"old":"FINALIZED","new":"CANCELLED"}}',
        ip,
        'SUCCESS',
        null,
        tx,
      );
      return this.toDto(tx, updated, false);
    });
  }

  async verifyPublic(transactionId: string, token?: string) {
    const e = await this.prisma.transactionReceipt.findFirst({
      where: { transactionId: { equals: transactionId, mode: 'insensitive' } },
    });
    if (!e) {
      return {
        verificationStatus: 'NOT FOUND',
        signatureValid: false,
        message: `No receipt matches transaction ID ${transactionId}.`,
        receipt: null,
      };
    }

    if (token && token.trim() !== '' && token !== e.verificationToken) {
      return {
        verificationStatus: 'MISMATCH DETECTED',
        signatureValid: false,
        message: 'Verification token does not match the original receipt record.',
        receipt: await this.toDto(this.prisma, e, true),
      };
    }

    const expectedHash = ReceiptService.computeCanonicalHash({
      txId: e.transactionId,
      receiptNo: e.receiptNumber,
      ownerId: e.ownerId,
      bookingId: e.bookingId,
      loadNumber: e.loadNumber,
      txDate: formatDateOnly(e.transactionDate),
      totalAmount: e.totalAmount,
      amountPaid: e.amountPaid,
      balance: e.balanceAmount,
      paymentStatus: e.paymentStatus,
      paymentMode: e.paymentMode,
    });

    if (expectedHash !== e.receiptHash) {
      return {
        verificationStatus: 'MISMATCH DETECTED',
        signatureValid: false,
        message: 'Receipt integrity hash mismatch detected.',
        receipt: await this.toDto(this.prisma, e, true),
      };
    }

    if (e.receiptStatus === 'CANCELLED') {
      return {
        verificationStatus: 'CANCELLED',
        signatureValid: true,
        message: 'This transaction receipt has been cancelled. Sequence number is permanently retired.',
        receipt: await this.toDto(this.prisma, e, true),
      };
    }

    return {
      verificationStatus: 'VERIFIED',
      signatureValid: true,
      message: 'Original transaction details verified against authoritative server records.',
      receipt: await this.toDto(this.prisma, e, true),
    };
  }

  async verifyPdfBytes(transactionId: string, uploadedBytes: Buffer, optionalBusinessId: string | null) {
    const e = await this.prisma.transactionReceipt.findFirst({
      where: optionalBusinessId
        ? { businessId: optionalBusinessId, transactionId: { equals: transactionId, mode: 'insensitive' } }
        : { transactionId: { equals: transactionId, mode: 'insensitive' } },
    });
    if (!e) throw ApiException.notFound('Receipt not found.');

    const expectedBytes = await this.renderPdfBytes(e);
    const uploadedText = uploadedBytes.toString('latin1');
    const sealMarker = `%TX_SEAL:${e.transactionId}:${e.receiptHash}`;
    const exactMatch =
      uploadedBytes.length === expectedBytes.length && timingSafeEqual(uploadedBytes, expectedBytes);
    const sealMatch =
      uploadedText.startsWith('%PDF-') &&
      uploadedText.includes(sealMarker) &&
      uploadedText.includes(e.transactionId) &&
      uploadedText.includes(toDecimal(e.amountPaid).toFixed(2));

    if (uploadedBytes.length === 0 || (!exactMatch && !sealMatch)) {
      return {
        signatureValid: false,
        verificationStatus: 'MISMATCH DETECTED',
        message: 'Uploaded PDF does not match the original digitally sealed receipt.',
        transactionId: e.transactionId,
        originalTotalAmount: toMoneyNumber(e.totalAmount),
        originalAmountPaid: toMoneyNumber(e.amountPaid),
        originalPaymentStatus: e.paymentStatus,
      };
    }

    if (e.receiptStatus === 'CANCELLED') {
      return {
        signatureValid: true,
        verificationStatus: 'CANCELLED',
        message: 'PDF matches original record, but this receipt is CANCELLED.',
        transactionId: e.transactionId,
        originalTotalAmount: toMoneyNumber(e.totalAmount),
        originalAmountPaid: toMoneyNumber(e.amountPaid),
        originalPaymentStatus: e.paymentStatus,
      };
    }

    return {
      signatureValid: true,
      verificationStatus: 'VERIFIED',
      message: 'PDF digital integrity seal matches the authoritative receipt record.',
      transactionId: e.transactionId,
      originalTotalAmount: toMoneyNumber(e.totalAmount),
      originalAmountPaid: toMoneyNumber(e.amountPaid),
      originalPaymentStatus: e.paymentStatus,
    };
  }

  async renderPdfBytes(e: TransactionReceipt): Promise<Buffer> {
    const qrBuffer = await QRCode.toBuffer(this.buildQrPayload(e), { width: 140, margin: 1 });
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 36,
        compress: false,
        info: {
          Title: `Receipt ${e.transactionId}`,
          Subject: `%TX_SEAL:${e.transactionId}:${e.receiptHash}`,
        },
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => {
        const pdfBuf = Buffer.concat(chunks);
        const sealComment = Buffer.from(`\n%TX_SEAL:${e.transactionId}:${e.receiptHash}\n`, 'latin1');
        resolve(Buffer.concat([pdfBuf, sealComment]));
      });
      doc.on('error', reject);

      doc.font('Helvetica-Bold').fontSize(16).text(e.businessName);
      doc.moveDown(0.3);
      doc
        .font('Helvetica')
        .fontSize(9)
        .text(`Owner: ${e.ownerName} | Phone: ${e.businessMobile ?? '-'}`);
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Transaction ID: ${e.transactionId} | Receipt Number: ${e.receiptNumber}`);
      doc.moveDown(0.8);

      const rows: Array<[string, string]> = [
        ['Load Number', formatLoadCode(e.loadNumber)],
        ['Customer', `${e.customerName} (${e.customerVillage ?? '-'})`],
        ['Material', `${e.material} (${e.loads} loads)`],
        ['Total Amount', `Rs. ${toDecimal(e.totalAmount).toFixed(2)}`],
        ['Amount Paid', `Rs. ${toDecimal(e.amountPaid).toFixed(2)}`],
        ['Outstanding Balance', `Rs. ${toDecimal(e.balanceAmount).toFixed(2)}`],
        ['Payment Status', `${e.paymentStatus} (${e.paymentMode})`],
      ];

      let y = doc.y;
      for (const [label, value] of rows) {
        doc.rect(36, y, 180, 22).stroke('#cbd5e1');
        doc.rect(216, y, 343, 22).stroke('#cbd5e1');
        doc.font('Helvetica-Bold').fontSize(9).text(label, 42, y + 6, { width: 168 });
        doc.font('Helvetica').fontSize(9).text(value, 222, y + 6, { width: 330 });
        y += 22;
      }

      doc.y = y + 16;
      doc.image(qrBuffer, 36, doc.y, { width: 100, height: 100 });
      doc.y += 108;
      doc.font('Helvetica-Bold').fontSize(10).text(`Transaction ID: ${e.transactionId}`, 36);
      doc.end();
    });
  }

  private async toDto(
    db: PrismaService | Prisma.TransactionClient,
    e: TransactionReceipt,
    maskPublic: boolean,
  ): Promise<ReceiptDto> {
    const amendments = await db.receiptAmendment.findMany({
      where: { receiptId: e.id },
      orderBy: { amendedAt: 'desc' },
    });

    return {
      id: e.id,
      businessId: e.businessId,
      ownerId: e.ownerId,
      ownerName: e.ownerName,
      businessName: e.businessName,
      businessMobile: maskPublic ? this.maskPhone(e.businessMobile) : e.businessMobile,
      businessAddress: maskPublic ? null : e.businessAddress,
      bookingId: e.bookingId,
      paymentId: e.paymentId,
      customerId: e.customerId,
      customerName: e.customerName,
      customerMobile: maskPublic ? this.maskPhone(e.customerMobile) : e.customerMobile,
      customerVillage: e.customerVillage,
      transactionId: e.transactionId,
      receiptNumber: e.receiptNumber,
      loadNumber: e.loadNumber,
      loadCode: formatLoadCode(e.loadNumber),
      bookingDate: formatDateOnly(e.bookingDate),
      transactionDate: formatDateOnly(e.transactionDate),
      material: e.material,
      loads: e.loads,
      pricePerLoad: toMoneyNumber(e.pricePerLoad),
      vehicleInfo: e.vehicleInfo,
      totalAmount: toMoneyNumber(e.totalAmount),
      amountPaid: toMoneyNumber(e.amountPaid),
      balanceAmount: toMoneyNumber(e.balanceAmount),
      paymentStatus: e.paymentStatus,
      paymentMode: e.paymentMode,
      paymentConfirmed: e.paymentConfirmed,
      receiptStatus: e.receiptStatus,
      verificationToken: maskPublic ? '' : e.verificationToken,
      receiptVerificationUrl: e.receiptVerificationUrl,
      receiptHash: e.receiptHash,
      digitalSignature: e.digitalSignature,
      createdAt: e.createdAt.toISOString(),
      finalizedAt: e.finalizedAt.toISOString(),
      amendments: amendments.map((a) => ({
        id: a.id,
        reason: a.reason,
        amendmentDetails: a.amendmentDetails,
        amendedBy: a.amendedBy,
        amendedAt: a.amendedAt.toISOString(),
      })),
    };
  }

  private maskPhone(phone: string | null): string {
    if (!phone) return '';
    const d = phone.replace(/\D/g, '');
    return d.length < 6 ? phone : `${d.slice(0, 2)}******${d.slice(-2)}`;
  }
}
