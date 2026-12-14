import type { BusinessSubscription } from "@/lib/tractor/types";
import { apiGet } from "./client";

export interface MonthlyChartPoint {
  month: string;
  label: string;
  income: number;
  expenses: number;
}

export interface ExpenseBreakdownPoint {
  type: string;
  label: string;
  value: number;
}

export interface DashboardSummary {
  totalBilled: number;
  totalCollected: number;
  totalExpenses: number;
  netProfit: number;
  totalReceivables: number;
  totalLoads: number;
  pendingDeliveries: number;
  monthlySeries: MonthlyChartPoint[];
  expenseBreakdown: ExpenseBreakdownPoint[];
  subscription: (BusinessSubscription & { daysRemaining: number }) | null;
}

export const dashboardService = {
  summary: () => apiGet<DashboardSummary>("/dashboard"),
};
