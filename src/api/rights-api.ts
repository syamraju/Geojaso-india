import { apiClient } from "./client";
import type { PageResponse } from "@/types/api";
import type {
  RightsRequest,
  RightsRequestAction,
  RightsFilterParams,
} from "@/types/rights";

export const rightsApi = {
  getRightsRequests(params: RightsFilterParams) {
    return apiClient.get<PageResponse<RightsRequest>>("/api/rights/search", {
      ...params,
    });
  },

  getRightsRequest(id: string) {
    return apiClient.get<RightsRequest>(`/api/rights/${id}`);
  },

  getRequestActions(id: string) {
    return apiClient.get<readonly RightsRequestAction[]>(
      `/api/rights/${id}/actions`,
    );
  },

  updateRightsStatus(id: string, status: string, notes: string) {
    return apiClient.put<RightsRequest>(`/api/rights/${id}/status`, {
      status,
      notes,
    });
  },

  assignRightsRequest(id: string, assigneeId: string) {
    return apiClient.put<RightsRequest>(`/api/rights/${id}/assign`, {
      assigneeId,
    });
  },

  getOverdueRequests() {
    return apiClient.get<readonly RightsRequest[]>("/api/rights/overdue");
  },
};
