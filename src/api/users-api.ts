import { apiClient } from "./client";
import type { PageResponse } from "@/types/api";

export interface SystemUser {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: string;
  readonly status: "ACTIVE" | "INACTIVE" | "LOCKED";
  readonly lastLogin: string | null;
  readonly createdAt: string;
}

export interface CreateUserPayload {
  readonly username: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly password: string;
  readonly role: string;
}

export interface UpdateUserPayload {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly role?: string;
  readonly status?: "ACTIVE" | "INACTIVE";
}

export interface UserFilterParams {
  readonly page?: number;
  readonly size?: number;
  readonly query?: string;
  readonly role?: string;
  readonly status?: string;
  readonly sort?: string;
  readonly direction?: "ASC" | "DESC";
}

export const usersApi = {
  getUsers(params: UserFilterParams) {
    return apiClient.get<PageResponse<SystemUser>>("/api/users/search", { ...params });
  },

  getUser(id: string) {
    return apiClient.get<SystemUser>(`/api/users/${id}`);
  },

  createUser(data: CreateUserPayload) {
    return apiClient.post<SystemUser>("/api/users", data);
  },

  updateUser(id: string, data: UpdateUserPayload) {
    return apiClient.put<SystemUser>(`/api/users/${id}`, data);
  },

  deleteUser(id: string) {
    return apiClient.delete<void>(`/api/users/${id}`);
  },

  resetPassword(id: string, newPassword: string) {
    return apiClient.put<void>(`/api/users/${id}/reset-password`, { newPassword });
  },
};
