import type {
  ConsentRecord,
  ConsentVersion,
  ConsentFilterParams,
  ConsentPurpose,
  CreatePurposeRequest,
  UpdatePurposeRequest,
} from "@/types/consent";
import type { ApiResponse, PageResponse } from "@/types/api";
import { apiClient } from "./client";

export interface GrantConsentInput {
  readonly phone: string;
  readonly purposes: readonly { id: string; code: string; name: string; isRequired: boolean }[];
  readonly selectedPurposeIds: readonly string[];
  readonly noticeId: string;
  readonly collectedData?: Record<string, string>;
  readonly collectionMode?: string;
  readonly channel?: string;
  readonly onBehalfOfMinor?: boolean;
  readonly guardianName?: string;
}

/** Consent records — backed by the DPCMS REST API. */
export const consentApi = {
  getConsents(params: ConsentFilterParams): Promise<ApiResponse<PageResponse<ConsentRecord>>> {
    return apiClient.get<PageResponse<ConsentRecord>>("/api/consent", {
      status: params.status,
      purposeId: params.purposeId,
      consentModel: params.consentModel,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      query: params.query,
      page: params.page,
      size: params.size,
      sort: params.sort,
      direction: params.direction,
    });
  },

  getConsent(id: string): Promise<ApiResponse<ConsentRecord>> {
    return apiClient.get<ConsentRecord>(`/api/consent/${id}`);
  },

  getConsentsByDp(dpId: string, params?: { page?: number; size?: number }): Promise<ApiResponse<PageResponse<ConsentRecord>>> {
    return apiClient.get<PageResponse<ConsentRecord>>(`/api/consent/dp/${dpId}`, { page: params?.page, size: params?.size });
  },

  withdrawConsent(id: string, reason: string): Promise<ApiResponse<ConsentRecord>> {
    return apiClient.post<ConsentRecord>(`/api/consent/${id}/withdraw`, { reason });
  },

  renewConsent(id: string, days?: number): Promise<ApiResponse<ConsentRecord>> {
    return apiClient.post<ConsentRecord>(`/api/consent/${id}/renew`, { days });
  },

  getConsentHistory(id: string): Promise<ApiResponse<readonly ConsentVersion[]>> {
    return apiClient.get<readonly ConsentVersion[]>(`/api/consent/${id}/history`);
  },

  getReceipt(id: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.get<Record<string, unknown>>(`/api/consent/${id}/receipt`);
  },

  async validateConsent(dpId: string, purposeId: string): Promise<ApiResponse<boolean>> {
    const res = await apiClient.get<{ valid: boolean }>(`/api/consent/validate/${dpId}/${purposeId}`);
    return { ...res, data: res.data ? res.data.valid : null };
  },

  grantConsent(input: GrantConsentInput): Promise<ApiResponse<ConsentRecord[]>> {
    return apiClient.post<ConsentRecord[]>("/api/consent/grant", input);
  },
};

/** Purposes — backed by the DPCMS REST API. */
export const purposeApi = {
  getPurposes(params?: { page?: number; size?: number }): Promise<ApiResponse<PageResponse<ConsentPurpose>>> {
    return apiClient.get<PageResponse<ConsentPurpose>>("/api/purposes", { page: params?.page, size: params?.size ?? 200 });
  },

  getPurpose(id: string): Promise<ApiResponse<ConsentPurpose>> {
    return apiClient.get<ConsentPurpose>(`/api/purposes/${id}`);
  },

  createPurpose(data: CreatePurposeRequest): Promise<ApiResponse<ConsentPurpose>> {
    return apiClient.post<ConsentPurpose>("/api/purposes", data);
  },

  updatePurpose(id: string, data: UpdatePurposeRequest): Promise<ApiResponse<ConsentPurpose>> {
    return apiClient.put<ConsentPurpose>(`/api/purposes/${id}`, data);
  },

  deactivatePurpose(id: string): Promise<ApiResponse<void>> {
    return apiClient.delete<void>(`/api/purposes/${id}`);
  },
};
