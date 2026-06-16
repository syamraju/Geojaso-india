import { apiClient } from "./client";

export interface Permission {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly module: string;
}

export interface Role {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly permissions: readonly Permission[];
  readonly userCount: number;
  readonly isSystem: boolean;
  readonly createdAt: string;
}

export interface CreateRolePayload {
  readonly name: string;
  readonly description: string;
  readonly permissionIds: readonly string[];
}

export interface UpdateRolePayload {
  readonly name?: string;
  readonly description?: string;
  readonly permissionIds?: readonly string[];
}

export const rolesApi = {
  getRoles() {
    return apiClient.get<readonly Role[]>("/api/roles");
  },

  getRole(id: string) {
    return apiClient.get<Role>(`/api/roles/${id}`);
  },

  createRole(data: CreateRolePayload) {
    return apiClient.post<Role>("/api/roles", data);
  },

  updateRole(id: string, data: UpdateRolePayload) {
    return apiClient.put<Role>(`/api/roles/${id}`, data);
  },

  deleteRole(id: string) {
    return apiClient.delete<void>(`/api/roles/${id}`);
  },

  getPermissions() {
    return apiClient.get<readonly Permission[]>("/api/permissions");
  },
};
