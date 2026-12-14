import type { BulkPayment, Payment, PaymentMode } from "@/lib/tractor/types";
import { apiGet, apiPost } from "./client";

export interface PaymentInput {
  bookingId: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  notes: string;
}

export type BulkPaymentInput = Omit<BulkPayment, "id" | "allocations">;

export const paymentService = {
  history: (bookingId: string) => apiGet<Payment[]>(`/bookings/${bookingId}/payments`),
  listBulk: () => apiGet<BulkPayment[]>("/payments/bulk"),
  add: (input: PaymentInput) => apiPost<Payment, PaymentInput>("/payments", input),
  addBulk: (input: BulkPaymentInput) =>
    apiPost<BulkPayment, BulkPaymentInput>("/payments/bulk", input),
};
