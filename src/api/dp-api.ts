import { apiClient } from "./client";
import type { PageResponse } from "@/types/api";
import type { DataPrincipal, DpSearchParams } from "@/types/dp";

export const dpApi = {
  getDps(params?: DpSearchParams) {
    return apiClient.get<PageResponse<DataPrincipal>>("/api/dp/search", {
      ...params,
    });
  },

  getDp(id: string) {
    return apiClient.get<DataPrincipal>(`/api/dp/${id}`);
  },

  getDpByUcic(ucicId: string) {
    return apiClient.get<DataPrincipal>(`/api/dp/ucic/${ucicId}`);
  },
};
