import type { Customer } from "@/lib/tractor/types";
import { apiDelete, apiGet, apiPost, apiPut } from "./client";

export type CustomerInput = Omit<Customer, "id" | "createdAt">;

export const customerService = {
  list: () => apiGet<Customer[]>("/customers"),
  get: (id: string) => apiGet<Customer>(`/customers/${id}`),
  create: (input: CustomerInput) => apiPost<Customer, CustomerInput>("/customers", input),
  update: (id: string, input: CustomerInput) =>
    apiPut<Customer, CustomerInput>(`/customers/${id}`, input),
  remove: (id: string) => apiDelete(`/customers/${id}`),
};
