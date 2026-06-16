import { apiClient } from "./client";
import type { PageResponse } from "@/types/api";
import type {
  NotificationTemplate,
  CreateTemplateRequest,
  UpdateTemplateRequest,
} from "@/types/notification";

export const notificationApi = {
  getTemplates(params?: { page?: number; size?: number }) {
    return apiClient.get<PageResponse<NotificationTemplate>>("/api/notifications/templates", {
      ...params,
    });
  },

  getTemplate(id: string) {
    return apiClient.get<NotificationTemplate>(`/api/notifications/templates/${id}`);
  },

  createTemplate(data: CreateTemplateRequest) {
    return apiClient.post<NotificationTemplate>("/api/notifications/templates", data);
  },

  updateTemplate(id: string, data: UpdateTemplateRequest) {
    return apiClient.put<NotificationTemplate>(`/api/notifications/templates/${id}`, data);
  },

  previewTemplate(id: string, params: Record<string, string>) {
    return apiClient.post<string>(`/api/notifications/templates/${id}/preview`, params);
  },
};
