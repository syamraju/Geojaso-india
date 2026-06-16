import { apiClient } from "./client";
import type { PageResponse } from "@/types/api";

export interface AuditLogEntry {
  readonly id: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly performedBy: string;
  readonly performedAt: string;
  readonly ipAddress: string;
  readonly details: string | null;
  readonly module: string;
}

export interface AuditFilterParams {
  readonly page?: number;
  readonly size?: number;
  readonly action?: string;
  readonly entityType?: string;
  readonly performedBy?: string;
  readonly from?: string;
  readonly to?: string;
  readonly sort?: string;
  readonly direction?: "ASC" | "DESC";
}

export const auditApi = {
  getAuditLogs(params: AuditFilterParams) {
    return apiClient.get<PageResponse<AuditLogEntry>>("/api/audit/search", { ...params });
  },

  getAuditLog(id: string) {
    return apiClient.get<AuditLogEntry>(`/api/audit/${id}`);
  },

  exportAuditLogs(params: AuditFilterParams) {
    return apiClient.get<{ url: string }>("/api/audit/export", { ...params });
  },
};
