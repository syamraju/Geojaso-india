import { apiClient } from "./client";

export interface OrganizationSettings {
  readonly orgName: string;
  readonly orgLogo: string;
  readonly orgDomain: string;
  readonly dpoName: string;
  readonly dpoEmail: string;
  readonly address: string;
  readonly country: string;
  readonly dataRetentionDays: number;
  readonly defaultLanguage: string;
}

export interface SecuritySettings {
  readonly sessionTimeoutMinutes: number;
  readonly maxLoginAttempts: number;
  readonly mfaEnabled: boolean;
  readonly passwordMinLength: number;
  readonly passwordRequireUppercase: boolean;
  readonly passwordRequireNumbers: boolean;
  readonly passwordRequireSpecial: boolean;
  readonly ipWhitelistEnabled: boolean;
  readonly ipWhitelist: readonly string[];
}

export interface NotificationSettings {
  readonly emailEnabled: boolean;
  readonly smsEnabled: boolean;
  readonly webhookEnabled: boolean;
  readonly webhookUrl: string;
  readonly notifyOnConsentChange: boolean;
  readonly notifyOnRightsRequest: boolean;
  readonly notifyOnGrievance: boolean;
  readonly notifyOnBreach: boolean;
  readonly dailyDigestEnabled: boolean;
  readonly dailyDigestTime: string;
}

export const settingsApi = {
  getOrganization() {
    return apiClient.get<OrganizationSettings>("/api/settings/organization");
  },
  updateOrganization(data: Partial<OrganizationSettings>) {
    return apiClient.put<OrganizationSettings>("/api/settings/organization", data);
  },

  getSecurity() {
    return apiClient.get<SecuritySettings>("/api/settings/security");
  },
  updateSecurity(data: Partial<SecuritySettings>) {
    return apiClient.put<SecuritySettings>("/api/settings/security", data);
  },

  getNotifications() {
    return apiClient.get<NotificationSettings>("/api/settings/notifications");
  },
  updateNotifications(data: Partial<NotificationSettings>) {
    return apiClient.put<NotificationSettings>("/api/settings/notifications", data);
  },
};
