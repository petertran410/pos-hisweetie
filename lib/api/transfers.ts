import { apiClient } from "@/lib/config/api";

export interface TransferDetail {
  id?: number;
  productId: number;
  productCode: string;
  productName: string;
  sendQuantity: number;
  receivedQuantity: number;
  sendPrice: number;
  receivePrice: number;
  totalTransfer: number;
  totalReceive: number;
  /** Phần bục rách / cận date / KM nằm trong SL chuyển (còn lại là thường). */
  damagedQuantity?: number | string;
  nearExpiryQuantity?: number | string;
  promoQuantity?: number | string;
  /** Phần theo loại trong SL nhận. */
  damagedReceived?: number | string;
  nearExpiryReceived?: number | string;
  promoReceived?: number | string;
  /** Lô NSX của phần cận date (null = chưa xác định NSX). */
  soldExpiryDate?: string | null;
}

export interface Transfer {
  id: number;
  code: string;
  fromBranchId: number;
  fromBranchName: string;
  toBranchId: number;
  toBranchName: string;
  status: number;
  transferredDate?: string;
  receivedDate?: string;
  createdById: number;
  createdByName: string;
  noteBySource?: string;
  noteByDestination?: string;
  totalTransfer: number;
  totalReceive: number;
  details: TransferDetail[];
  createdAt: string;
  updatedAt: string;
  /** Đẩy MISA (chứng từ Chuyển kho 2030) */
  misaSyncStatus?: "PENDING" | "SYNCED" | "FAILED" | "SKIP";
  /** Có giá trị = đã gửi đề nghị sinh chứng từ lên Misa (xóa được). */
  misaOrgRefId?: string | null;
  misaErrorMessage?: string | null;
  misaSyncedAt?: string | null;
  misaConfirmed?: boolean;
}

export interface TransferQueryParams {
  search?: string;
  fromBranchIds?: number[];
  toBranchIds?: number[];
  currentBranchId?: number;
  status?: number[];
  pageSize?: number;
  currentItem?: number;
  fromReceivedDate?: string;
  toReceivedDate?: string;
  fromTransferDate?: string;
  toTransferDate?: string;
}

export interface CreateTransferData {
  fromBranchId: number;
  toBranchId: number;
  isDraft?: boolean;
  code?: string;
  description?: string;
  status?: number;
  transferDetails: {
    productCode: string;
    productId: number;
    sendQuantity: number;
    receivedQuantity?: number;
    // Bỏ trống → backend lấy giá vốn tại chi nhánh chuyển.
    price?: number;
    damagedQuantity?: number;
    nearExpiryQuantity?: number;
    promoQuantity?: number;
    damagedReceived?: number;
    nearExpiryReceived?: number;
    promoReceived?: number;
    soldExpiryDate?: string | null;
  }[];
}

export interface CancelTransferData {
  cancelReason?: string;
}

export interface DraftTransferCandidate {
  id: number;
  code: string;
  createdAt: string;
  noteBySource?: string | null;
  itemCount: number;
}

export interface TransferDrilldownRecord {
  transferId: number;
  code: string;
  /** Chỉ có ở /transfers/in-transit-detail (dùng gom SL đang về theo chi nhánh). */
  fromBranchId?: number;
  toBranchId?: number;
  fromBranchName: string;
  toBranchName: string;
  transferredDate: string | null;
  createdAt: string;
  sendQuantity: number;
  receivedQuantity: number;
  quantity: number;
  status: number;
  statusLabel: string;
}

export interface TransferDrilldownResponse {
  data: TransferDrilldownRecord[];
  total: number;
  sumQuantity: number;
}

export interface PromisedHNOrderRecord {
  orderId: number;
  code: string;
  createdAt: string;
  grandTotal: number;
  status: number;
  statusLabel: string;
  customer: { id: number; code: string | null; name: string } | null;
  creator: { id: number; name: string | null } | null;
  quantity: number;
}

export interface PromisedHNDrilldownResponse {
  data: PromisedHNOrderRecord[];
  total: number;
  sumQuantity: number;
}

export const transfersApi = {
  getAll: (params?: TransferQueryParams) =>
    apiClient.get<{ total: number; pageSize: number; data: Transfer[] }>(
      "/transfers",
      params,
    ),

  getById: (id: number) => apiClient.get<Transfer>(`/transfers/${id}`),

  create: (data: CreateTransferData) =>
    apiClient.post<Transfer>("/transfers", data),

  update: (id: number, data: Partial<CreateTransferData>) =>
    apiClient.put<Transfer>(`/transfers/${id}`, data),

  delete: (id: number) => apiClient.delete(`/transfers/${id}`),

  cancel: (id: number, data?: CancelTransferData) =>
    apiClient.put(`/transfers/${id}/cancel`, data || {}),

  getDraftCandidates: () =>
    apiClient.get<{ data: DraftTransferCandidate[] }>(
      "/transfers/draft-candidates",
    ),

  getInTransitByProduct: (productId: number) =>
    apiClient.get<TransferDrilldownResponse>(
      `/transfers/in-transit-by-product?productId=${productId}`,
    ),

  getPendingByProduct: (productId: number) =>
    apiClient.get<TransferDrilldownResponse>(
      `/transfers/pending-by-product?productId=${productId}`,
    ),

  getPromisedHNByProduct: (productId: number) =>
    apiClient.get<PromisedHNDrilldownResponse>(
      `/transfers/promised-hn-by-product?productId=${productId}`,
    ),

  getPromisedSGByProduct: (productId: number) =>
    apiClient.get<PromisedHNDrilldownResponse>(
      `/transfers/promised-sg-by-product?productId=${productId}`,
    ),

  /**
   * Cột "Đang đi đường" ở danh sách hàng hóa: tổng SL trên phiếu Đang chuyển
   * tới chi nhánh (không truyền branchId → mọi tuyến). Trả về { [productId]: SL }.
   */
  getInTransitSummary: (
    productIds: number[],
    branchId?: number,
  ): Promise<Record<number, number>> => {
    if (!productIds.length) return Promise.resolve({});
    const params: Record<string, string | number> = {
      productIds: productIds.join(","),
    };
    if (branchId) params.branchId = branchId;
    return apiClient.get(`/transfers/in-transit-summary`, params);
  },

  /** Danh sách phiếu Đang chuyển chứa sản phẩm (modal khi bấm số "Đang đi đường"). */
  getInTransitDetail: (
    productId: number,
    branchId?: number,
  ): Promise<TransferDrilldownResponse> => {
    const params: Record<string, number> = { productId };
    if (branchId) params.branchId = branchId;
    return apiClient.get(`/transfers/in-transit-detail`, params);
  },
};
