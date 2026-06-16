import type { ApiResponse, PageResponse } from "@/types/api";
import type {
  BreachIncident,
  BreachReport,
  BreachDashboardData,
  BreachFilterParams,
} from "@/types/breach";
import { apiClient } from "./client";

/** Data breach incidents + reports — backed by the DPCMS REST API. */
export const breachApi = {
  getBreaches(params: BreachFilterParams): Promise<ApiResponse<PageResponse<BreachIncident>>> {
    return apiClient.get<PageResponse<BreachIncident>>("/api/breaches", {
      severity: params.severity,
      status: params.status,
      query: params.query,
      page: params.page,
      size: params.size,
      sort: params.sort,
      direction: params.direction,
    });
  },

  getBreach(id: string): Promise<ApiResponse<BreachIncident>> {
    return apiClient.get<BreachIncident>(`/api/breaches/${id}`);
  },

  reportBreach(data: {
    readonly title: string;
    readonly description: string;
    readonly severity: string;
    readonly sourceType: string;
    readonly estimatedAffectedCount: number;
  }): Promise<ApiResponse<BreachIncident>> {
    return apiClient.post<BreachIncident>("/api/breaches", data);
  },

  updateBreachStatus(id: string, status: string, notes: string): Promise<ApiResponse<BreachIncident>> {
    return apiClient.put<BreachIncident>(`/api/breaches/${id}/status`, { status, notes });
  },

  updateBreach(id: string, data: Partial<BreachIncident>): Promise<ApiResponse<BreachIncident>> {
    return apiClient.put<BreachIncident>(`/api/breaches/${id}`, data);
  },

  generateCertInReport(incidentId: string): Promise<ApiResponse<BreachReport>> {
    return apiClient.post<BreachReport>(`/api/breaches/${incidentId}/reports/cert-in`, {});
  },

  generateDpbReport(incidentId: string): Promise<ApiResponse<BreachReport>> {
    return apiClient.post<BreachReport>(`/api/breaches/${incidentId}/reports/dpb`, {});
  },

  getBreachReports(incidentId: string): Promise<ApiResponse<readonly BreachReport[]>> {
    return apiClient.get<readonly BreachReport[]>(`/api/breaches/${incidentId}/reports`);
  },

  submitReport(incidentId: string, reportId: string): Promise<ApiResponse<BreachReport>> {
    return apiClient.post<BreachReport>(`/api/breaches/${incidentId}/reports/${reportId}/submit`, {});
  },

  notifyCohort(incidentId: string, data: { channel?: string; cohortName?: string; message?: string }): Promise<ApiResponse<{ id: string; recipientCount: number }>> {
    return apiClient.post<{ id: string; recipientCount: number }>(`/api/breaches/${incidentId}/notify-cohort`, data);
  },

  getBreachDashboard(): Promise<ApiResponse<BreachDashboardData>> {
    return apiClient.get<BreachDashboardData>("/api/breaches/dashboard");
  },
};
