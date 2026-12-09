import { apiClient } from "@/lib/config/api";

export interface DestructionDetail {
  id?: number;
  productId: number;
  productCode: string;
  productName: string;
  quantity: number;
  price: number;
  totalValue: number;
  note?: string;
  /** Phần bục rách / cận date nằm trong SL hủy (còn lại là thường). */
  damagedQuantity?: number | string;
  nearExpiryQuantity?: number | string;
  /** Lô NSX của phần cận date (null = chưa xác định NSX). */
  soldExpiryDate?: string | null;
}

export interface Destruction {
  id: number;
  code: string;
  branchId: number;
  branchName: string;
  status: number;
  destructionDate?: string;
  createdById: number;
  createdByName: string;
  note?: string;
  totalValue: number;
  details: DestructionDetail[];
  createdAt: string;
  updatedAt: string;
}

export interface DestructionQueryParams {
  branchIds?: number[];
  status?: number[];
  pageSize?: number;
  currentItem?: number;
  fromDestructionDate?: string;
  toDestructionDate?: string;
  createdById?: number;
  // Backend lọc theo `code` (mã phiếu) khi truyền `search`.
  search?: string;
}

export interface CreateDestructionData {
  branchId: number;
  isDraft?: boolean;
  note?: string;
  destructionDetails: {
    productCode: string;
    productId: number;
    quantity: number;
    // Bỏ trống → BE tự lấy giá vốn hiện tại (user thiếu quyền xem giá vốn).
    price?: number;
    damagedQuantity?: number;
    nearExpiryQuantity?: number;
    soldExpiryDate?: string | null;
  }[];
}

export interface CancelDestructionData {
  cancelReason?: string;
}

export const destructionsApi = {
  getAll: (params?: DestructionQueryParams) =>
    apiClient.get<{ total: number; pageSize: number; data: Destruction[] }>(
      "/destructions",
      params
    ),

  getById: (id: number) => apiClient.get<Destruction>(`/destructions/${id}`),

  create: (data: CreateDestructionData) =>
    apiClient.post<Destruction>("/destructions", data),

  update: (id: number, data: Partial<CreateDestructionData>) =>
    apiClient.put<Destruction>(`/destructions/${id}`, data),

  delete: (id: number) => apiClient.delete(`/destructions/${id}`),

  cancel: (id: number, data?: CancelDestructionData) =>
    apiClient.put(`/destructions/${id}/cancel`, data || {}),
};
