import type { MonthlyReport } from "@/lib/tractor/types";
import { apiGet } from "./client";

export const reportService = {
  monthly: (month: string) =>
    apiGet<MonthlyReport>(`/reports/monthly?month=${encodeURIComponent(month)}`),
};
