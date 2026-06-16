export type NoticeStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PUBLISHED" | "ARCHIVED";

export interface PrivacyNotice {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly content: string;
  readonly language: string;
  readonly version: number;
  readonly isActive: boolean;
  readonly productType: string | null;
  readonly journeyType: string | null;
  readonly brandingConfig: string | null;
  readonly purposeConfig: string | null;
  readonly fieldsConfig: string | null;     // JSON stringified CustomField[]
  readonly coverImageUrl?: string | null;
  readonly publishedAt: string | null;
  readonly createdBy: string | null;
  readonly updatedBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Derived from isActive for display purposes */
  readonly status?: NoticeStatus;
  readonly productCode?: string | null;
  readonly journeyCode?: string | null;
  readonly approvedBy?: string | null;
  readonly approvedAt?: string | null;
}

export interface BrandingConfig {
  readonly logoUrl: string | null;
  readonly primaryColor: string | null;
  readonly fontFamily: string | null;
  readonly iconName?: string | null;
  readonly organizationName?: string | null;
}

export interface VersionDiff {
  readonly fromVersion: number;
  readonly toVersion: number;
  readonly additions: readonly string[];
  readonly deletions: readonly string[];
  readonly modifications: readonly string[];
}

export interface NoticePurposeConfig {
  readonly purposeId: string;
  readonly isRequired: boolean;
  readonly displayOrder: number;
}

/* ── Custom form fields for data collection ── */

export type CustomFieldType = "text" | "number" | "email" | "phone" | "date" | "textarea" | "select";

export interface CustomFieldOption {
  readonly label: string;
  readonly value: string;
}

export interface CustomField {
  readonly id: string;
  readonly label: string;
  readonly type: CustomFieldType;
  readonly placeholder: string;
  readonly required: boolean;
  readonly options?: readonly CustomFieldOption[];  // for "select" type
}

/* ── Notice Consent Log (consent collected via public notice page) ── */

export interface NoticeConsentLog {
  readonly id: string;
  readonly noticeId: string;
  readonly noticeTitle: string;
  readonly noticeCode: string;
  readonly dpPhone: string;
  readonly dpName: string;
  readonly consentGiven: boolean;
  readonly acceptedPurposes: readonly { readonly id: string; readonly name: string }[];
  readonly rejectedPurposes: readonly { readonly id: string; readonly name: string }[];
  readonly collectedData: Record<string, string> | null;
  readonly consentedAt: string;
}

export interface CreateNoticeRequest {
  readonly code: string;
  readonly title: string;
  readonly content: string;
  readonly language: string;
  readonly productCode?: string;
  readonly journeyCode?: string;
  readonly brandingConfig?: BrandingConfig;
  readonly purposeConfig?: string;
  readonly fieldsConfig?: string;
  readonly coverImageUrl?: string;
}

export interface UpdateNoticeRequest {
  readonly title?: string;
  readonly content?: string;
  readonly language?: string;
  readonly productCode?: string;
  readonly journeyCode?: string;
  readonly brandingConfig?: BrandingConfig;
  readonly purposeConfig?: string;
  readonly fieldsConfig?: string;
  readonly coverImageUrl?: string;
}
