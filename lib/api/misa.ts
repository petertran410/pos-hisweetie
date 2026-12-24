import { apiClient } from "@/lib/config/api";
import type {
  MisaCompanyId,
  MisaProductCompanies,
} from "@/lib/utils/misa-company";

export interface MisaVoucherResult {
  success: boolean;
  orgRefId?: string | null;
  message: string;
}

export interface MisaRetryResult {
  success: boolean;
  message: string;
  retriedCount?: number;
}

export interface MisaDictionarySyncResult {
  success: boolean;
  message: string;
  data?: {
    inventoryItems: number;
    stocks: number;
    accountObjects: number;
    organizationUnits: number;
    /** Kết quả từng công ty Misa; error khác null = công ty đó đồng bộ lỗi. */
    companies?: {
      id: MisaCompanyId;
      name: string;
      error: string | null;
      inventoryItems: number;
      stocks: number;
      accountObjects: number;
    }[];
  };
}

export interface MisaCompany {
  id: MisaCompanyId;
  name: string;
}

export interface MisaStockSyncResult {
  success: boolean;
  message: string;
  data?: {
    stocks: number;
  };
}

export interface MisaEmployee {
  id: string;
  code: string;
  name: string;
}

export interface MisaInventoryItem {
  id: string;
  code: string;
  name: string;
  unitName: string | null;
}

export interface MisaBulkVoucherResult {
  success: boolean;
  message: string;
  total: number;
  successCount: number;
  failedCount: number;
  results: Array<{
    invoiceCode: string;
    success: boolean;
    orgRefId: string | null;
    message: string;
  }>;
}

/**
 * Thông tin người mua ghi đè (nhập tay trên giao diện hóa đơn VAT).
 * Chỉ có hiệu lực khi cả 3 trường đều có dữ liệu (backend tự kiểm tra).
 */
export interface MisaBuyerOverride {
  taxCode?: string;
  buyerName?: string;
  buyerAddress?: string;
}

export const misaApi = {
  /** Danh sách nhân viên phụ trách (Misa account object, isEmployee = true) */
  getEmployees: (): Promise<MisaEmployee[]> => {
    return apiClient.get(`/misa/employees`);
  },
  /** Các công ty Misa đã cấu hình */
  getCompanies: (): Promise<MisaCompany[]> => {
    return apiClient.get(`/misa/companies`);
  },
  /** Id sản phẩm thuộc Misa 2, dùng để cảnh báo chọn lẫn hàng */
  getProductCompanies: (): Promise<MisaProductCompanies> => {
    return apiClient.get(`/misa/product-companies`);
  },
  /** Tìm kiếm vật tư hàng hóa của 1 Misa để liên kết với sản phẩm */
  searchInventoryItems: (
    search?: string,
    limit = 50,
    company: MisaCompanyId = 1
  ): Promise<MisaInventoryItem[]> => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    params.set("limit", String(limit));
    params.set("company", String(company));
    return apiClient.get(`/misa/inventory-items?${params.toString()}`);
  },
  /** Đồng bộ toàn bộ danh mục Misa về database */
  syncDictionary: (): Promise<MisaDictionarySyncResult> => {
    return apiClient.post(`/misa/dictionary/sync`);
  },
  /** Đồng bộ riêng danh sách kho Misa về database */
  syncStocks: (): Promise<MisaStockSyncResult> => {
    return apiClient.post(`/misa/stocks/sync`);
  },
  /** Đẩy hàng loạt hóa đơn lên Misa theo danh sách mã */
  createVouchersBulk: (
    invoiceCodes: string[],
    buyerOverrides?: Record<string, MisaBuyerOverride>,
    force?: boolean,
    timeoutMs?: number
  ): Promise<MisaBulkVoucherResult> => {
    return apiClient.post(
      `/misa/voucher/bulk-create`,
      {
        invoiceCodes,
        ...(buyerOverrides && Object.keys(buyerOverrides).length > 0
          ? { buyerOverrides }
          : {}),
        ...(force ? { force: true } : {}),
      },
      timeoutMs
    );
  },
  /** Đẩy 1 hóa đơn lên Misa (sinh chứng từ bán hàng) */
  createVoucher: (
    invoiceCode: string,
    buyerOverride?: MisaBuyerOverride,
    force?: boolean
  ): Promise<MisaVoucherResult> => {
    const body: Record<string, unknown> = {};
    if (buyerOverride) body.buyerOverride = buyerOverride;
    if (force) body.force = true;
    return apiClient.post(
      `/misa/voucher/create/${encodeURIComponent(invoiceCode)}`,
      Object.keys(body).length > 0 ? body : undefined
    );
  },
  /** Đẩy 1 phiếu chuyển hàng (Đã nhận) lên Misa — chứng từ Chuyển kho */
  createTransferVoucher: (
    transferCode: string,
    force?: boolean
  ): Promise<MisaVoucherResult> => {
    return apiClient.post(
      `/misa/transfer-voucher/create/${encodeURIComponent(transferCode)}`,
      force ? { force: true } : undefined
    );
  },
  /** Xóa đề nghị sinh chứng từ Chuyển kho Misa của phiếu chuyển hàng */
  deleteTransferVoucher: (
    transferCode: string
  ): Promise<{ success: boolean; message: string }> => {
    return apiClient.post(
      `/misa/transfer-voucher/delete/${encodeURIComponent(transferCode)}`
    );
  },
  /** Retry các hóa đơn đẩy Misa bị FAILED */
  retryVouchers: (): Promise<MisaRetryResult> => {
    return apiClient.post(`/misa/voucher/retry`);
  },
  /** Xóa đề nghị sinh chứng từ Misa theo mã hóa đơn */
  deleteVoucher: (
    invoiceCode: string
  ): Promise<{ success: boolean; message: string }> => {
    return apiClient.post(
      `/misa/voucher/delete/${encodeURIComponent(invoiceCode)}`
    );
  },
};
