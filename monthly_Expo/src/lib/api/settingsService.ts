import type { BusinessSettings } from "@/lib/tractor/types";
import { apiClient, apiGet, apiPut } from "./client";

export const settingsService = {
  get: () => apiGet<BusinessSettings>("/settings"),
  updateMobile: (mobile: string) =>
    apiPut<BusinessSettings, { mobile: string }>("/settings", { mobile }),
  exportAllCsvBlob: async (): Promise<Blob> => {
    const res = await apiClient.get<Blob>("/exports/all", { responseType: "blob" });
    return res.data;
  },
};
