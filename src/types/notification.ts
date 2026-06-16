export type NotificationChannel = "EMAIL" | "SMS" | "PUSH" | "IN_APP" | "WHATSAPP";

export type NotificationPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type NotificationEventType =
  | "CONSENT_GRANTED"
  | "CONSENT_WITHDRAWN"
  | "CONSENT_EXPIRED"
  | "CONSENT_RENEWAL"
  | "RIGHTS_REQUEST_RECEIVED"
  | "RIGHTS_REQUEST_COMPLETED"
  | "GRIEVANCE_RECEIVED"
  | "GRIEVANCE_RESOLVED"
  | "BREACH_NOTIFICATION"
  | "NOTICE_PUBLISHED"
  | "NOTICE_UPDATED";

export interface NotificationTemplate {
  readonly id: string;
  readonly eventType: NotificationEventType;
  readonly channel: NotificationChannel;
  readonly language: string;
  readonly subject: string;
  readonly body: string;
  readonly active: boolean;
  readonly priority: NotificationPriority;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateTemplateRequest {
  readonly eventType: NotificationEventType;
  readonly channel: NotificationChannel;
  readonly language: string;
  readonly subject: string;
  readonly body: string;
  readonly priority: NotificationPriority;
}

export interface UpdateTemplateRequest {
  readonly subject?: string;
  readonly body?: string;
  readonly active?: boolean;
  readonly priority?: NotificationPriority;
}
