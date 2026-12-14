import type { Booking, PaymentMode } from "@/lib/tractor/types";
import { apiDelete, apiGet, apiPost, apiPut } from "./client";

export type BookingInput = Omit<Booking, "id" | "payments" | "loadNumber"> & {
  initialPayment?: { amount: number; mode: PaymentMode; notes: string };
};

export const bookingService = {
  list: () => apiGet<Booking[]>("/bookings"),
  get: (id: string) => apiGet<Booking>(`/bookings/${id}`),
  create: (input: BookingInput) => apiPost<Booking, BookingInput>("/bookings", input),
  update: (id: string, input: Partial<BookingInput>) =>
    apiPut<Booking, Partial<BookingInput>>(`/bookings/${id}`, input),
  completeDelivery: (id: string) =>
    apiPost<Booking, Record<string, never>>(`/bookings/${id}/complete`, {}),
  remove: (id: string) => apiDelete(`/bookings/${id}`),
};
