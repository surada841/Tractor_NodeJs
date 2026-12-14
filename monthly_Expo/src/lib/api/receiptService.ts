import type {
  PaymentStatus,
  ReceiptAmendment,
  TransactionReceipt,
  VerificationStatus,
} from "@/lib/tractor/types";
import { apiClient, apiGet, apiPost } from "./client";

export interface ReceiptSummaryDto {
  totalReceipts: number;
  totalTransactionValue: number;
  totalAmountCollected: number;
  totalOutstandingBalance: number;
}

export interface PagedReceiptsResponse {
  items: TransactionReceipt[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  summary: ReceiptSummaryDto;
}

export interface ReceiptSearchParams {
  search?: string;
  from?: string;
  to?: string;
  loadNumber?: number;
  paymentStatus?: PaymentStatus | "ALL";
  sort?: "newest" | "oldest";
  page?: number;
  size?: number;
}

export interface PublicReceiptVerificationDto {
  verificationStatus: VerificationStatus;
  signatureValid: boolean;
  message: string;
  receipt?: TransactionReceipt;
}

export interface WhatsAppShareDto {
  transactionId: string;
  customerName: string;
  customerMobile: string;
  hasCustomerMobile: boolean;
  message: string;
  whatsappUrl: string;
  verificationUrl: string;
  pdfDownloadUrl: string;
}

export interface PdfIntegrityVerificationDto {
  signatureValid: boolean;
  verificationStatus: VerificationStatus;
  message: string;
  transactionId: string;
  originalTotalAmount: number;
  originalAmountPaid: number;
  originalPaymentStatus: PaymentStatus;
}

export const receiptService = {
  search: (params: ReceiptSearchParams = {}) => {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    if (params.loadNumber) query.set("loadNumber", String(params.loadNumber));
    if (params.paymentStatus && params.paymentStatus !== "ALL") {
      query.set("paymentStatus", params.paymentStatus);
    }
    query.set("sort", params.sort ?? "newest");
    query.set("page", String(params.page ?? 1));
    query.set("size", String(params.size ?? 10));
    return apiGet<PagedReceiptsResponse>(`/receipts?${query.toString()}`);
  },
  get: (transactionId: string) => apiGet<TransactionReceipt>(`/receipts/${transactionId}`),
  issueForBooking: (bookingId: string) =>
    apiPost<TransactionReceipt, Record<string, never>>(`/receipts/booking/${bookingId}`, {}),
  downloadPdfBlob: async (transactionId: string): Promise<Blob> => {
    const res = await apiClient.get<Blob>(`/receipts/${transactionId}/pdf`, {
      responseType: "blob",
    });
    return res.data;
  },
  getQrUrl: (transactionId: string) => {
    const base = (apiClient.defaults.baseURL ?? "/api").replace(/\/$/, "");
    return `${base}/receipts/${transactionId}/qr`;
  },
  prepareWhatsApp: (transactionId: string) =>
    apiGet<WhatsAppShareDto>(`/receipts/${transactionId}/whatsapp`),
  verifyPdf: async (transactionId: string, file: File): Promise<PdfIntegrityVerificationDto> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await apiClient.post<PdfIntegrityVerificationDto>(
      `/receipts/${transactionId}/verify-pdf`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return res.data;
  },
  createAmendment: (
    transactionId: string,
    payload: { reason: string; amendmentDetails?: string },
  ) =>
    apiPost<ReceiptAmendment, { reason: string; amendmentDetails?: string }>(
      `/receipts/${transactionId}/amendments`,
      payload,
    ),
  cancel: (transactionId: string, reason?: string) =>
    apiPost<TransactionReceipt, { reason?: string }>(
      `/receipts/${transactionId}/cancel`,
      reason !== undefined ? { reason } : {},
    ),
  verifyPublicPdf: async (
    transactionId: string,
    file: File,
  ): Promise<PdfIntegrityVerificationDto> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await apiClient.post<PdfIntegrityVerificationDto>(
      `/public/verify/${transactionId}/pdf`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return res.data;
  },
  verifyPublic: (transactionId: string, token?: string) => {
    const qs = token ? `?token=${encodeURIComponent(token)}` : "";
    return apiGet<PublicReceiptVerificationDto>(`/public/verify/${transactionId}${qs}`);
  },
};
