import type { ApiResponse, PageResponse } from "@/types/api";
import { apiClient } from "./client";

/* ---------------- Shared types ---------------- */
export interface RopaRecord {
  readonly id: string;
  readonly name: string;
  readonly department: string;
  readonly purpose: string;
  readonly legalBasis: string;
  readonly dataCategories: readonly string[];
  readonly dataSubjects: readonly string[];
  readonly recipients: readonly string[];
  readonly systemOfRecord: string;
  readonly retentionPeriod: string;
  readonly crossBorderTransfer: boolean;
  readonly securityMeasures: string;
  readonly dpoReviewed: boolean;
  readonly status: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AssessmentAnswer {
  readonly id?: string;
  readonly text?: string;
  readonly weight: number;
  readonly value: number;
}

export interface Assessment {
  readonly id: string;
  readonly kind: "PIA" | "DPIA";
  readonly title: string;
  readonly description: string;
  readonly assetOrProject: string;
  readonly department: string;
  readonly thirdPartiesInvolved: string;
  readonly assignedTo: string | null;
  readonly reviewedBy: string | null;
  readonly status: string;
  readonly riskScore: number;
  readonly riskLevel: string;
  readonly answers: readonly AssessmentAnswer[];
  readonly mitigations: string;
  readonly documents: readonly string[];
  readonly dueDate: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface Vendor {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly contactEmail: string | null;
  readonly dataShared: readonly string[];
  readonly processingLocation: string;
  readonly dpaSigned: boolean;
  readonly riskLevel: string;
  readonly riskScore: number;
  readonly lastAssessedAt: string | null;
  readonly status: string;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PbdRequest {
  readonly id: string;
  readonly title: string;
  readonly requestedBy: string;
  readonly application: string;
  readonly changeDescription: string;
  readonly personalDataImpact: string;
  readonly status: string;
  readonly privacyReview: string | null;
  readonly reviewedBy: string | null;
  readonly riskLevel: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ResearchDoc {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly jurisdiction: string;
  readonly summary: string;
  readonly content: string;
  readonly sourceUrl: string | null;
  readonly tags: readonly string[];
  readonly effectiveDate: string | null;
  readonly fileUrl: string | null;
  readonly fileName: string | null;
  readonly fileSize: number | null;
  readonly fileType: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface UploadedFile {
  readonly fileUrl: string;
  readonly fileName: string;
  readonly fileSize: number;
  readonly fileType: string;
}

export interface DataMapEntry {
  readonly id: string;
  readonly systemName: string;
  readonly dataElement: string;
  readonly dataCategory: string;
  readonly sensitivity: string;
  readonly purpose: string;
  readonly legalBasis: string;
  readonly retentionPeriodDays: number;
  readonly systemOfRecord: string;
  readonly discoveredBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DiscoveryScan {
  readonly id: string;
  readonly systemName: string;
  readonly status: string;
  readonly elementsFound: number;
  readonly sensitiveFound: number;
  readonly findings: readonly { dataElement: string; dataCategory: string; sensitivity: string }[];
  readonly startedAt: string;
  readonly completedAt: string | null;
}

export interface IntegrationConnector {
  readonly id: string;
  readonly key: string;
  readonly name: string;
  readonly category: string;
  readonly status: string;
  readonly description: string;
  readonly lastSyncAt: string | null;
  readonly config: Record<string, unknown>;
}

/* ---------------- Generic helpers ---------------- */
function listOf<T>(path: string, params?: Record<string, unknown>): Promise<ApiResponse<PageResponse<T>>> {
  return apiClient.get<PageResponse<T>>(path, params as never);
}

/* ---------------- RoPA ---------------- */
export const ropaApi = {
  list: (params?: { query?: string; page?: number; size?: number }) => listOf<RopaRecord>("/api/ropa", { ...params, size: params?.size ?? 200 }),
  get: (id: string) => apiClient.get<RopaRecord>(`/api/ropa/${id}`),
  create: (data: Partial<RopaRecord>) => apiClient.post<RopaRecord>("/api/ropa", data),
  update: (id: string, data: Partial<RopaRecord>) => apiClient.put<RopaRecord>(`/api/ropa/${id}`, data),
  remove: (id: string) => apiClient.delete<void>(`/api/ropa/${id}`),
};

/* ---------------- Assessments (PIA/DPIA) ---------------- */
export const assessmentApi = {
  list: (params?: { kind?: string; status?: string; riskLevel?: string; query?: string; size?: number }) => listOf<Assessment>("/api/assessments", { ...params, size: params?.size ?? 200 }),
  get: (id: string) => apiClient.get<Assessment>(`/api/assessments/${id}`),
  create: (data: Partial<Assessment>) => apiClient.post<Assessment>("/api/assessments", data),
  update: (id: string, data: Partial<Assessment>) => apiClient.put<Assessment>(`/api/assessments/${id}`, data),
  remove: (id: string) => apiClient.delete<void>(`/api/assessments/${id}`),
  dashboard: () => apiClient.get<{ total: number; byStatus: Record<string, number>; byRisk: Record<string, number>; byKind: Record<string, number>; overdue: number }>("/api/assessments/dashboard"),
  template: () => apiClient.get<{ questions: { id: string; text: string; weight: number }[]; valueScale: { value: number; label: string }[] }>("/api/assessments/meta/template"),
};

/* ---------------- Vendors ---------------- */
export const vendorApi = {
  list: (params?: { query?: string; size?: number }) => listOf<Vendor>("/api/vendors", { ...params, size: params?.size ?? 200 }),
  create: (data: Partial<Vendor>) => apiClient.post<Vendor>("/api/vendors", data),
  update: (id: string, data: Partial<Vendor>) => apiClient.put<Vendor>(`/api/vendors/${id}`, data),
  remove: (id: string) => apiClient.delete<void>(`/api/vendors/${id}`),
};

/* ---------------- Privacy by Design ---------------- */
export const pbdApi = {
  list: (params?: { query?: string; size?: number }) => listOf<PbdRequest>("/api/pbd", { ...params, size: params?.size ?? 200 }),
  create: (data: Partial<PbdRequest>) => apiClient.post<PbdRequest>("/api/pbd", data),
  update: (id: string, data: Partial<PbdRequest>) => apiClient.put<PbdRequest>(`/api/pbd/${id}`, data),
  remove: (id: string) => apiClient.delete<void>(`/api/pbd/${id}`),
};

/* ---------------- Research repository ---------------- */
export const researchApi = {
  list: (params?: { query?: string; size?: number }) => listOf<ResearchDoc>("/api/research", { ...params, size: params?.size ?? 200 }),
  create: (data: Partial<ResearchDoc>) => apiClient.post<ResearchDoc>("/api/research", data),
  update: (id: string, data: Partial<ResearchDoc>) => apiClient.put<ResearchDoc>(`/api/research/${id}`, data),
  remove: (id: string) => apiClient.delete<void>(`/api/research/${id}`),
  upload: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiClient.upload<UploadedFile>("/api/research/upload", fd);
  },
};

/* ---------------- Data mapping ---------------- */
export const dataMapApi = {
  list: (params?: { query?: string; size?: number }) => listOf<DataMapEntry>("/api/data-map", { ...params, size: params?.size ?? 500 }),
  create: (data: Partial<DataMapEntry>) => apiClient.post<DataMapEntry>("/api/data-map", data),
  update: (id: string, data: Partial<DataMapEntry>) => apiClient.put<DataMapEntry>(`/api/data-map/${id}`, data),
  remove: (id: string) => apiClient.delete<void>(`/api/data-map/${id}`),
};

/* ---------------- Data discovery ---------------- */
export const discoveryApi = {
  scans: () => apiClient.get<DiscoveryScan[]>("/api/discovery/scans"),
  scan: (systemName: string) => apiClient.post<DiscoveryScan>("/api/discovery/scan", { systemName }),
};

/* ---------------- Integrations ---------------- */
export const integrationApi = {
  list: () => apiClient.get<IntegrationConnector[]>("/api/integrations"),
  update: (key: string, data: { status?: string; config?: Record<string, unknown> }) => apiClient.put<IntegrationConnector>(`/api/integrations/${key}`, data),
  test: (key: string) => apiClient.post<{ key: string; status: string; simulated: boolean; message: string; latencyMs: number }>(`/api/integrations/${key}/test`, {}),
};
