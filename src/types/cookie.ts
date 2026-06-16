/* ── Cookie Consent Types ── */

export type CookieCategory = "essential" | "analytics" | "marketing" | "functional" | "social";

export interface CookieCategoryConfig {
  readonly id: CookieCategory;
  readonly label: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly required: boolean;         // essential = always required
  readonly cookies: readonly string[]; // example cookie names
}

export type BannerPosition = "bottom" | "top" | "bottom-left" | "bottom-right" | "center";
export type BannerLayout = "bar" | "box" | "popup";

export interface CookieBannerStyle {
  readonly position: BannerPosition;
  readonly layout: BannerLayout;
  readonly bgColor: string;
  readonly textColor: string;
  readonly btnAcceptBg: string;
  readonly btnAcceptText: string;
  readonly btnRejectBg: string;
  readonly btnRejectText: string;
  readonly btnSettingsBg: string;
  readonly btnSettingsText: string;
  readonly fontFamily: string;
  readonly borderRadius: number;
  readonly showLogo: boolean;
  readonly logoUrl: string | null;
  readonly overlayEnabled: boolean;
}

export interface CookieBanner {
  readonly id: string;
  readonly name: string;
  readonly domain: string;
  readonly heading: string;
  readonly description: string;
  readonly policyUrl: string;
  readonly categories: readonly CookieCategoryConfig[];
  readonly style: CookieBannerStyle;
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CookieConsentLog {
  readonly id: string;
  readonly bannerId: string;
  readonly bannerName: string;
  readonly domain: string;
  readonly visitorId: string;
  readonly ipHash: string;
  readonly userAgent: string;
  readonly consentGiven: boolean;
  readonly acceptedCategories: readonly CookieCategory[];
  readonly rejectedCategories: readonly CookieCategory[];
  readonly consentedAt: string;
}

export interface CreateCookieBannerRequest {
  readonly name: string;
  readonly domain: string;
  readonly heading: string;
  readonly description: string;
  readonly policyUrl: string;
  readonly categories: readonly CookieCategoryConfig[];
  readonly style: CookieBannerStyle;
}

export interface UpdateCookieBannerRequest {
  readonly name?: string;
  readonly domain?: string;
  readonly heading?: string;
  readonly description?: string;
  readonly policyUrl?: string;
  readonly categories?: readonly CookieCategoryConfig[];
  readonly style?: CookieBannerStyle;
  readonly active?: boolean;
}

export const DEFAULT_CATEGORIES: readonly CookieCategoryConfig[] = [
  {
    id: "essential",
    label: "Essential",
    description: "Required for the website to function properly. Cannot be disabled.",
    enabled: true,
    required: true,
    cookies: ["session_id", "csrf_token", "auth_token"],
  },
  {
    id: "analytics",
    label: "Analytics",
    description: "Help us understand how visitors interact with our website.",
    enabled: false,
    required: false,
    cookies: ["_ga", "_gid", "_gat", "hotjar"],
  },
  {
    id: "marketing",
    label: "Marketing",
    description: "Used to track visitors across websites for advertising purposes.",
    enabled: false,
    required: false,
    cookies: ["_fbp", "ads_session", "fr", "tr"],
  },
  {
    id: "functional",
    label: "Functional",
    description: "Enable personalized features like language preferences and region.",
    enabled: false,
    required: false,
    cookies: ["lang", "theme", "timezone", "currency"],
  },
];

export const DEFAULT_STYLE: CookieBannerStyle = {
  position: "bottom",
  layout: "bar",
  bgColor: "#1a1a2e",
  textColor: "#ffffff",
  btnAcceptBg: "#16a34a",
  btnAcceptText: "#ffffff",
  btnRejectBg: "transparent",
  btnRejectText: "#94a3b8",
  btnSettingsBg: "transparent",
  btnSettingsText: "#94a3b8",
  fontFamily: "system-ui, sans-serif",
  borderRadius: 8,
  showLogo: false,
  logoUrl: null,
  overlayEnabled: false,
};
