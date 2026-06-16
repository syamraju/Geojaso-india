import type { ApiResponse } from "@/types/api";
import type {
  PrivacyNotice,
  VersionDiff,
  CreateNoticeRequest,
  UpdateNoticeRequest,
} from "@/types/notice";
import { apiClient } from "./client";

/** Privacy notices — backed by the DPCMS REST API. */
export const noticeApi = {
  getNotices(_params?: { page?: number; size?: number }): Promise<ApiResponse<PrivacyNotice[]>> {
    return apiClient.get<PrivacyNotice[]>("/api/notices");
  },

  getNotice(id: string): Promise<ApiResponse<PrivacyNotice>> {
    return apiClient.get<PrivacyNotice>(`/api/notices/${id}`);
  },

  createNotice(data: CreateNoticeRequest): Promise<ApiResponse<PrivacyNotice>> {
    return apiClient.post<PrivacyNotice>("/api/notices", data);
  },

  updateNotice(id: string, data: UpdateNoticeRequest): Promise<ApiResponse<PrivacyNotice>> {
    return apiClient.put<PrivacyNotice>(`/api/notices/${id}`, data);
  },

  approveNotice(id: string): Promise<ApiResponse<PrivacyNotice>> {
    return apiClient.post<PrivacyNotice>(`/api/notices/${id}/approve`, {});
  },

  publishNotice(id: string): Promise<ApiResponse<PrivacyNotice>> {
    return apiClient.post<PrivacyNotice>(`/api/notices/${id}/publish`, {});
  },

  deleteNotice(id: string): Promise<ApiResponse<void>> {
    return apiClient.delete<void>(`/api/notices/${id}`);
  },

  async diffVersions(_code: string, from: number, to: number): Promise<ApiResponse<VersionDiff>> {
    // Version diffing is computed client-side; the backend stores each version.
    return {
      success: true,
      data: { fromVersion: from, toVersion: to, additions: [], deletions: [], modifications: [] },
      error: null,
      timestamp: new Date().toISOString(),
    };
  },
};

/** Notice templates — backed by the DPCMS REST API. */
export const noticeTemplateApi = {
  getTemplates(): Promise<ApiResponse<PrivacyNotice[]>> {
    return apiClient.get<PrivacyNotice[]>("/api/notices/templates");
  },

  getTemplate(id: string): Promise<ApiResponse<PrivacyNotice>> {
    return apiClient.get<PrivacyNotice>(`/api/notices/templates/${id}`);
  },

  createTemplate(data: CreateNoticeRequest): Promise<ApiResponse<PrivacyNotice>> {
    return apiClient.post<PrivacyNotice>("/api/notices/templates", data);
  },

  updateTemplate(id: string, data: UpdateNoticeRequest): Promise<ApiResponse<PrivacyNotice>> {
    return apiClient.put<PrivacyNotice>(`/api/notices/templates/${id}`, data);
  },

  deleteTemplate(id: string): Promise<ApiResponse<void>> {
    return apiClient.delete<void>(`/api/notices/templates/${id}`);
  },

  /** Save an existing notice's data as a new template. */
  async saveNoticeAsTemplate(noticeId: string): Promise<ApiResponse<PrivacyNotice>> {
    const noticeRes = await apiClient.get<PrivacyNotice>(`/api/notices/${noticeId}`);
    if (!noticeRes.success || !noticeRes.data) return noticeRes;
    const n = noticeRes.data;
    return apiClient.post<PrivacyNotice>("/api/notices/templates", {
      code: `TPL_${n.code}`,
      title: `${n.title} (Template)`,
      content: n.content,
      language: n.language,
      productCode: n.productType ?? undefined,
      journeyCode: n.journeyType ?? undefined,
      brandingConfig: n.brandingConfig ?? undefined,
      purposeConfig: n.purposeConfig ?? undefined,
      fieldsConfig: n.fieldsConfig ?? undefined,
      coverImageUrl: n.coverImageUrl ?? undefined,
    });
  },
};
