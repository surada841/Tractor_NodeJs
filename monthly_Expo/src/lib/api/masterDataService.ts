import type { MasterExpenseCategory, MasterLoadType, MasterVillage } from "@/lib/tractor/types";
import { apiDelete, apiGet, apiPost, apiPut } from "./client";

export interface MasterLoadTypeInput {
  name: string;
  isActive?: boolean;
}

export type MasterExpenseCategoryInput = MasterLoadTypeInput;

export type MasterVillageInput = MasterLoadTypeInput;

export const masterDataService = {
  listLoadTypes: () => apiGet<MasterLoadType[]>("/master-data/load-types"),
  createLoadType: (input: MasterLoadTypeInput) =>
    apiPost<MasterLoadType, MasterLoadTypeInput>("/master-data/load-types", input),
  updateLoadType: (id: string, input: MasterLoadTypeInput) =>
    apiPut<MasterLoadType, MasterLoadTypeInput>(`/master-data/load-types/${id}`, input),
  removeLoadType: (id: string) => apiDelete(`/master-data/load-types/${id}`),
  listExpenseCategories: () =>
    apiGet<MasterExpenseCategory[]>("/master-data/expense-categories"),
  createExpenseCategory: (input: MasterExpenseCategoryInput) =>
    apiPost<MasterExpenseCategory, MasterExpenseCategoryInput>(
      "/master-data/expense-categories",
      input,
    ),
  updateExpenseCategory: (id: string, input: MasterExpenseCategoryInput) =>
    apiPut<MasterExpenseCategory, MasterExpenseCategoryInput>(
      `/master-data/expense-categories/${id}`,
      input,
    ),
  removeExpenseCategory: (id: string) => apiDelete(`/master-data/expense-categories/${id}`),
  listVillages: () => apiGet<MasterVillage[]>("/master-data/villages"),
  createVillage: (input: MasterVillageInput) =>
    apiPost<MasterVillage, MasterVillageInput>("/master-data/villages", input),
  updateVillage: (id: string, input: MasterVillageInput) =>
    apiPut<MasterVillage, MasterVillageInput>(`/master-data/villages/${id}`, input),
  removeVillage: (id: string) => apiDelete(`/master-data/villages/${id}`),
};
