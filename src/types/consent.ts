export type ConsentStatus = "ACTIVE" | "WITHDRAWN" | "EXPIRED" | "PENDING" | "REVOKED";

export type ConsentModel = "OPT_IN" | "OPT_OUT" | "NOTICE_ONLY" | "GRANULAR";

export type LegalBasis =
  | "CONSENT"
  | "LEGITIMATE_INTEREST"
  | "CONTRACT"
  | "LEGAL_OBLIGATION"
  | "VITAL_INTEREST"
  | "PUBLIC_TASK";

export interface ConsentRecord {
  readonly id: string;
  readonly dpId: string;
  readonly dpName: string;
  readonly dpUcicId: string;
  readonly purposeId: string;
  readonly purposeCode: string;
  readonly purposeName: string;
  readonly consentModel: ConsentModel;
  readonly status: ConsentStatus;
  readonly grantedAt: string;
  readonly expiresAt: string | null;
  readonly withdrawnAt: string | null;
  readonly withdrawalReason: string | null;
  readonly version: number;
  readonly granularPreferences: Record<string, unknown> | null;
  readonly artefactHash: string | null;
  readonly signatureStatus: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ConsentPurpose {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly detailedDescription: string;
  readonly legalBasis: LegalBasis;
  readonly dataCategories: readonly string[];
  readonly retentionPeriodDays: number;
  readonly active: boolean;
  readonly parentPurposeId: string | null;
  readonly children: readonly ConsentPurpose[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ConsentVersion {
  readonly id: string;
  readonly consentId: string;
  readonly version: number;
  readonly status: ConsentStatus;
  readonly changedBy: string;
  readonly changeReason: string | null;
  readonly granularPreferences: Record<string, unknown> | null;
  readonly artefactHash: string | null;
  readonly createdAt: string;
}

export interface ConsentFilterParams {
  readonly status?: ConsentStatus;
  readonly purposeId?: string;
  readonly consentModel?: ConsentModel;
  readonly dpId?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly query?: string;
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string;
  readonly direction?: "ASC" | "DESC";
}

export interface CreatePurposeRequest {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly detailedDescription?: string;
  readonly legalBasis: LegalBasis;
  readonly dataCategories: readonly string[];
  readonly retentionPeriodDays: number;
  readonly parentPurposeId?: string;
}

export interface UpdatePurposeRequest {
  readonly name?: string;
  readonly description?: string;
  readonly detailedDescription?: string;
  readonly legalBasis?: LegalBasis;
  readonly dataCategories?: readonly string[];
  readonly retentionPeriodDays?: number;
}
