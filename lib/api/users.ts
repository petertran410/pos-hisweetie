import { apiClient } from "@/lib/config/api";

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  branchId?: number;
  isActive: boolean;
  larkUserId?: string | null;
  roles: Array<{ id: number; name: string }>;
  createdAt: string;
  updatedAt: string;
}

export const usersApi = {
  getAll: (params?: {
    search?: string;
    branchId?: number;
    isActive?: boolean;
    page?: number;
    limit?: number;
  }) => {
    return apiClient.get("/users", params);
  },

  getUsers: (): Promise<User[]> => {
    return apiClient.get("/users/all");
  },

  getUsersForFilter: (): Promise<{ id: number; name: string }[]> => {
    return apiClient.get("/users/for-filter");
  },

  getOne: (id: number) => {
    return apiClient.get(`/users/${id}`);
  },

  create: (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    branchId?: number;
    supplierId?: number | null;
    roleIds?: number[];
    permissionIds?: number[];
    denyPermissionIds?: number[];
    branchIds?: number[];
    isActive?: boolean;
  }) => {
    return apiClient.post("/users", data);
  },

  update: (
    id: number,
    data: {
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
      branchId?: number;
      supplierId?: number | null;
      isActive?: boolean;
      roleIds?: number[];
      permissionIds?: number[];
      denyPermissionIds?: number[];
      branchIds?: number[];
      canViewOtherStaffData?: boolean;
      canViewOnlyOwnPackings?: boolean;
      larkUserId?: string | null;
    }
  ) => {
    return apiClient.put(`/users/${id}`, data);
  },

  delete: (id: number) => {
    return apiClient.delete(`/users/${id}`);
  },

  /** Lấy lại avatar của mọi người dùng có Lark ID từ tài khoản Lark */
  syncLarkAvatars: (): Promise<{
    total: number;
    updated: number;
    notFound: number;
  }> => {
    return apiClient.post("/users/lark-avatars/sync");
  },

  assignPermissions: (id: number, permissionIds: number[]) => {
    return apiClient.put(`/users/${id}/permissions`, { permissionIds });
  },

  getBranchPermissions: (
    userId: number,
    branchId: number
  ): Promise<{
    grants: Array<{
      id: number;
      resource: string;
      action: string;
      name: string;
    }>;
    denies: Array<{
      id: number;
      resource: string;
      action: string;
      name: string;
    }>;
  }> => {
    return apiClient.get(`/users/${userId}/branch-permissions/${branchId}`);
  },

  assignBranchPermissions: (
    userId: number,
    branchId: number,
    grantPermissionIds: number[],
    denyPermissionIds: number[]
  ) => {
    return apiClient.put(`/users/${userId}/branch-permissions`, {
      branchId,
      grantPermissionIds,
      denyPermissionIds,
    });
  },

  getUserBranchRoles: (id: number) =>
    apiClient.get(`/users/${id}/branch-roles`),

  setUserBranchRole: (
    id: number,
    data: { branchId: number; roleId: number | null }
  ) => apiClient.put(`/users/${id}/branch-roles`, data),
};
