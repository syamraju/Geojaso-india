import type { ApiResponse, PageResponse } from "@/types/api";
import type { NoticeConsentLog } from "@/types/notice";
import { apiClient } from "./client";

export interface NoticeConsentLogInput {
  readonly noticeId: string;
  readonly noticeTitle: string;
  readonly noticeCode: string;
  readonly dpPhone: string;
  readonly consentGiven: boolean;
  readonly acceptedPurposes: readonly { readonly id: string; readonly name: string }[];
  readonly rejectedPurposes: readonly { readonly id: string; readonly name: string }[];
  readonly collectedData?: Record<string, string>;
}

/** Notice consent logs — backed by the DPCMS REST API. */
export const noticeConsentApi = {
  getLogs(params?: { noticeId?: string; page?: number; size?: number }): Promise<ApiResponse<PageResponse<NoticeConsentLog>>> {
    return apiClient.get<PageResponse<NoticeConsentLog>>("/api/notices/consent-logs", {
      noticeId: params?.noticeId,
      page: params?.page,
      size: params?.size,
    });
  },

  addLog(input: NoticeConsentLogInput): Promise<ApiResponse<NoticeConsentLog>> {
    return apiClient.post<NoticeConsentLog>("/api/notices/consent-logs", input);
  },

  /** Unique notice names from logs for the filter dropdown. */
  getNoticeNames(): Promise<ApiResponse<readonly { id: string; title: string }[]>> {
    return apiClient.get<readonly { id: string; title: string }[]>("/api/notices/consent-logs/notice-names");
  },
};
