import type { ApiResponse, PageResponse } from "@/types/api";
import type {
  CookieBanner,
  CookieConsentLog,
  CreateCookieBannerRequest,
  UpdateCookieBannerRequest,
} from "@/types/cookie";
import { apiClient } from "./client";

/** A cookie discovered by the auto-scan. */
export interface ScannedCookie {
  readonly name: string;
  readonly category: string;
  readonly provider: string | null;
  readonly purpose: string | null;
  readonly durationDays: number | null;
  readonly isThirdParty: boolean;
}

export interface CookieScanResult {
  readonly domain: string;
  readonly total: number;
  readonly summary: Record<string, number>;
  readonly cookies: readonly ScannedCookie[];
}

/** Cookie banners + consent logs — backed by the DPCMS REST API. */
export const cookieBannerApi = {
  getBanners(): Promise<ApiResponse<CookieBanner[]>> {
    return apiClient.get<CookieBanner[]>("/api/cookies/banners");
  },

  getBanner(id: string): Promise<ApiResponse<CookieBanner>> {
    return apiClient.get<CookieBanner>(`/api/cookies/banners/${id}`);
  },

  createBanner(data: CreateCookieBannerRequest): Promise<ApiResponse<CookieBanner>> {
    return apiClient.post<CookieBanner>("/api/cookies/banners", data);
  },

  updateBanner(id: string, data: UpdateCookieBannerRequest): Promise<ApiResponse<CookieBanner>> {
    return apiClient.put<CookieBanner>(`/api/cookies/banners/${id}`, data);
  },

  deleteBanner(id: string): Promise<ApiResponse<void>> {
    return apiClient.delete<void>(`/api/cookies/banners/${id}`);
  },

  toggleBanner(id: string): Promise<ApiResponse<CookieBanner>> {
    return apiClient.post<CookieBanner>(`/api/cookies/banners/${id}/toggle`, {});
  },

  getConsentLogs(params?: { bannerId?: string; page?: number; size?: number }): Promise<ApiResponse<PageResponse<CookieConsentLog>>> {
    return apiClient.get<PageResponse<CookieConsentLog>>("/api/cookies/logs", {
      bannerId: params?.bannerId,
      page: params?.page,
      size: params?.size,
    });
  },

  /** Auto-scan a domain and classify its cookies (essential/analytics/marketing/functional). */
  scanDomain(domain: string): Promise<ApiResponse<CookieScanResult>> {
    return apiClient.post<CookieScanResult>("/api/cookies/scan", { domain });
  },

  getScanResults(domain: string): Promise<ApiResponse<ScannedCookie[]>> {
    return apiClient.get<ScannedCookie[]>(`/api/cookies/scan/${encodeURIComponent(domain)}`);
  },
};
