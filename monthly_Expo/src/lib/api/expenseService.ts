import type { VehicleExpense } from "@/lib/tractor/types";
import { apiDelete, apiGet, apiPost, apiPut } from "./client";

export type ExpenseInput = Omit<VehicleExpense, "id">;

export const expenseService = {
  list: () => apiGet<VehicleExpense[]>("/expenses"),
  create: (input: ExpenseInput) => apiPost<VehicleExpense, ExpenseInput>("/expenses", input),
  update: (id: string, input: ExpenseInput) =>
    apiPut<VehicleExpense, ExpenseInput>(`/expenses/${id}`, input),
  remove: (id: string) => apiDelete(`/expenses/${id}`),
};
