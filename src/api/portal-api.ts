import type { ApiResponse } from "@/types/api";

/**
 * Data Principal portal API client. Deliberately SEPARATE from the admin
 * `apiClient`: it reads the DP token from its own session storage key so the
 * two portals never share credentials or collide on a global token provider.
 */
const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8080";
export const DP_SESSION_KEY = "dpcms_dp_session";

function getDpToken(): string | undefined {
  try {
    const raw = localStorage.getItem(DP_SESSION_KEY);
    if (raw) return (JSON.parse(raw) as { token?: string }).token;
  } catch {
    /* ignore */
  }
  return undefined;
}

async function req<T>(method: string, path: string, body?: unknown, auth = true): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (auth) {
    const token = getDpToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  try {
    const res = await fetch(new URL(path, BASE_URL).toString(), {
      method,
      headers,
      body: body !== undefined && method !== "GET" ? JSON.stringify(body) : undefined,
    });
    if (res.status === 204) return { success: true, data: null as unknown as T, error: null, timestamp: new Date().toISOString() };
    const json = await res.json();
    return json as ApiResponse<T>;
  } catch {
    return { success: false, data: null, error: "Cannot reach the server. Please try again.", timestamp: new Date().toISOString() };
  }
}

/* ---------------- types ---------------- */
export interface PortalConsent {
  readonly id: string;
  readonly purposeName: string;
  readonly purposeCode: string;
  readonly consentModel: string;
  readonly status: string;
  readonly channel: string;
  readonly grantedAt: string;
  readonly expiresAt: string | null;
  readonly withdrawnAt: string | null;
  readonly withdrawalReason: string | null;
  readonly version: number;
  readonly artefactHash: string | null;
  readonly signatureStatus: string | null;
}

export interface PortalConsentVersion {
  readonly version: number;
  readonly status: string;
  readonly changedBy: string;
  readonly changeReason: string | null;
  readonly createdAt: string;
  readonly artefactHash: string | null;
}

export interface PortalRight {
  readonly id: string;
  readonly type: string;
  readonly status: string;
  readonly description: string;
  readonly referenceId: string;
  readonly slaDeadline: string;
  readonly createdAt: string;
}

export interface PortalRightAction {
  readonly action: string;
  readonly actorName: string;
  readonly notes: string;
  readonly createdAt: string;
}

export interface PortalGrievance {
  readonly id: string;
  readonly category: string;
  readonly description: string;
  readonly status: string;
  readonly priority: string;
  readonly ticketId: string;
  readonly slaDeadline: string;
  readonly createdAt: string;
}

export interface PortalMessage {
  readonly id: string;
  readonly senderRole: string;
  readonly senderName: string;
  readonly content: string;
  readonly createdAt: string;
}

export interface PortalNominee {
  readonly id: string;
  readonly nomineeName: string;
  readonly nomineeRelation: string;
  readonly nomineePhone: string | null;
  readonly nomineeEmail: string | null;
  readonly canAccess: boolean;
  readonly canWithdraw: boolean;
  readonly canErase: boolean;
  readonly status: string;
}

export interface PortalProfile {
  readonly id: string;
  readonly ucicId: string;
  readonly name: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly dateOfBirth?: string | null;
  readonly preferredLanguage: string;
}

export interface PortalSummary {
  readonly activeConsents: number;
  readonly totalConsents: number;
  readonly openRequests: number;
  readonly openGrievances: number;
  readonly nominees: number;
}

export interface PortalNotice {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly content: string;
  readonly language: string;
  readonly version: number;
  readonly publishedAt: string | null;
}

export interface DpSession {
  readonly token: string;
  readonly dp: PortalProfile;
}

/* ---------------- API ---------------- */
export const portalApi = {
  requestOtp: (phone: string) => req<{ sent: boolean; phone: string; devOtp?: string; masterHint?: string }>("POST", "/api/portal/auth/request-otp", { phone }, false),
  verifyOtp: (phone: string, otp: string) => req<DpSession>("POST", "/api/portal/auth/verify-otp", { phone, otp }, false),

  me: () => req<{ profile: PortalProfile; summary: PortalSummary }>("GET", "/api/portal/me"),
  updateProfile: (data: { email?: string; preferredLanguage?: string }) => req<PortalProfile>("PUT", "/api/portal/profile", data),

  consents: () => req<PortalConsent[]>("GET", "/api/portal/consents"),
  consentHistory: (id: string) => req<PortalConsentVersion[]>("GET", `/api/portal/consents/${id}/history`),
  consentReceipt: (id: string) => req<Record<string, unknown>>("GET", `/api/portal/consents/${id}/receipt`),
  withdrawConsent: (id: string, reason: string) => req<PortalConsent>("POST", `/api/portal/consents/${id}/withdraw`, { reason }),

  rights: () => req<PortalRight[]>("GET", "/api/portal/rights"),
  rightActions: (id: string) => req<PortalRightAction[]>("GET", `/api/portal/rights/${id}/actions`),
  raiseRight: (type: string, description: string) => req<PortalRight>("POST", "/api/portal/rights", { type, description }),

  grievances: () => req<PortalGrievance[]>("GET", "/api/portal/grievances"),
  grievanceMessages: (id: string) => req<PortalMessage[]>("GET", `/api/portal/grievances/${id}/messages`),
  sendGrievanceMessage: (id: string, content: string) => req<PortalMessage>("POST", `/api/portal/grievances/${id}/messages`, { content }),
  fileGrievance: (data: { category: string; description: string; priority?: string }) => req<PortalGrievance>("POST", "/api/portal/grievances", data),

  nominees: () => req<PortalNominee[]>("GET", "/api/portal/nominees"),
  addNominee: (data: Partial<PortalNominee>) => req<PortalNominee>("POST", "/api/portal/nominees", data),
  updateNominee: (id: string, data: Partial<PortalNominee>) => req<PortalNominee>("PUT", `/api/portal/nominees/${id}`, data),
  deleteNominee: (id: string) => req<void>("DELETE", `/api/portal/nominees/${id}`),

  notices: () => req<PortalNotice[]>("GET", "/api/portal/notices"),
};
