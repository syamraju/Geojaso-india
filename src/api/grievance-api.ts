import { apiClient } from "./client";
import type { PageResponse } from "@/types/api";
import type {
  Grievance,
  GrievanceMessage,
  GrievanceFilterParams,
} from "@/types/grievance";

export const grievanceApi = {
  getGrievances(params: GrievanceFilterParams) {
    return apiClient.get<PageResponse<Grievance>>("/api/grievances/search", {
      ...params,
    });
  },

  getGrievance(id: string) {
    return apiClient.get<Grievance>(`/api/grievances/${id}`);
  },

  updateGrievanceStatus(id: string, status: string, notes: string) {
    return apiClient.put<Grievance>(`/api/grievances/${id}/status`, {
      status,
      notes,
    });
  },

  assignGrievance(id: string, assigneeId: string) {
    return apiClient.put<Grievance>(`/api/grievances/${id}/assign`, {
      assigneeId,
    });
  },

  getMessages(id: string) {
    return apiClient.get<readonly GrievanceMessage[]>(
      `/api/grievances/${id}/messages`,
    );
  },

  sendMessage(id: string, content: string) {
    return apiClient.post<GrievanceMessage>(`/api/grievances/${id}/messages`, {
      content,
    });
  },

  getOverdueGrievances() {
    return apiClient.get<readonly Grievance[]>("/api/grievances/overdue");
  },
};
