import type { MisaCompanyId } from "@/lib/utils/misa-company";
import { apiClient } from "@/lib/config/api";
import type { InvoiceCustomer, InvoiceListWarnings, InvoicePaymentNote } from "@/lib/types/invoice";
import type { ColdCargoWarning } from "@/lib/types/cold-cargo-warning";
import type { CarrierBrief } from "@/lib/carriers/deliveryChoice";

export interface Invoice extends ColdCargoWarning {
  id: number;
  code: string;
  /** Giao hàng: direct | carrier (deliveryCarrier); null = chứng từ trước khi có tính năng */
  deliveryMode?: "direct" | "carrier" | null;
  deliveryCarrierId?: number | null;
  deliveryCarrier?: CarrierBrief | null;
  customerId?: number;
  branchId?: number;
  soldById?: number;
  saleChannelId?: number;
  priceBookId?: number | null;
  priceBookName?: string | null;
  purchaseDate: string;
  totalAmount: number;
  discount: number;
  discountRatio: number;
  shippingFee: number;
  grandTotal: number;
  paidAmount: number;
  debtAmount: number;
  status: number;
  statusValue?: string;
  usingCod: boolean;
  description?: string;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  orderId?: number | null;
  order?: { id: number; code: string } | null;
  customer?: InvoiceCustomer | null;
  branch?: any;
  soldBy?: any;
  creator?: any;
  details?: any[];
  payments?: any[];
  delivery?: any;
  // Ghi chú phương thức thanh toán (log, không ảnh hưởng công nợ/phiếu thu).
  // Sắp desc theo createdAt → phần tử đầu là lựa chọn mới nhất.
  paymentNotes?: Array<{
    id: number;
    paymentType: "cash" | "transfer";
    amount?: number | null;
    createdBy: number;
    createdAt: string;
    updatedAt: string;
  }>;
  /** Backend tính theo batch ID của trang hiện tại (bảng giá 2/3). */
  hasPriceBookWarning?: boolean;
  /** SL theo sản phẩm (quy về đơn vị cơ bản) khác đơn đặt hàng gốc. */
  hasQuantityWarning?: boolean;
  /** Hóa đơn đã hủy nhưng còn phiếu giao hàng chưa sang bản kế tiếp. */
  hasOrphanedPacking?: boolean;
  /** shippingFee > 0. */
  hasShippingFee?: boolean;
  /** Có sản phẩm hàng lạnh (cargoType = COLD). */
  hasColdItems?: boolean;
  /** Chi tiết lý do cảnh báo cho tooltip; null khi không có cảnh báo. */
  warnings?: InvoiceListWarnings | null;
}

export interface InvoicesResponse {
  data: Invoice[];
  total: number;
  page: number;
  limit: number;
  statusCounts?: Record<string, number>;
}

export interface InvoicesTotalsResponse {
  count: number;
  totalAmount: number;
  shippingFee: number;
  grandTotal: number;
  customerDebt: number;
  paidAmount: number;
  debtAmount: number;
  returnOrderAmount: number;
  cashRefundAmount: number;
  debtOffsetAmount: number;
  remainingAmount: number;
}

export interface InvoiceVat extends Invoice {
  vat?: {
    totalPreTax: number;
    totalVat: number;
    totalAfterTax: number;
  };
  missingMisaCode?: boolean;
  /** Misa sẽ / đã nhận hóa đơn (1 | 2); null = lẫn hàng 2 Misa. */
  misaTarget?: MisaCompanyId | null;
  misaSyncStatus?: "PENDING" | "SYNCED" | "FAILED" | "SKIP";
  misaSyncRetries?: number;
  misaSyncedAt?: string | null;
  misaOrgRefId?: string | null;
  misaConfirmed?: boolean;
  misaErrorMessage?: string | null;
}

export interface InvoicesVatResponse {
  data: InvoiceVat[];
  total: number;
}

export interface InvoicesVatTotalsResponse {
  count: number;
  totalPreTax: number;
  totalVat: number;
  totalAfterTax: number;
}

/** Hóa đơn VAT match filter cần đẩy Misa (đã bỏ hóa đơn đã đồng bộ / đã hủy). */
export interface VatPushCandidatesResponse {
  /** Tổng hóa đơn match filter (kể cả đã bỏ qua). */
  total: number;
  invoices: Array<{ id: number; code: string }>;
  skippedSynced: number;
  skippedCancelled: number;
}

export interface CreateInvoiceRequest {
  customerId: number;
  shippingFee?: number;
  items: Array<Record<string, unknown>>;
  paymentNoteType?: "cash" | "transfer";
  paymentType?: "cash" | "transfer";
  [key: string]: unknown;
}

export type UpdateInvoiceRequest = Partial<CreateInvoiceRequest>;

export interface MergeInvoicesRequest {
  sourceInvoiceIds: number[];
  representativeInvoiceId: number;
  reason?: string;
  idempotencyKey?: string;
}

export interface CancelInvoiceRequest {
  cancelPayments?: boolean;
}

export interface CreateInvoiceFromOrderRequest {
  orderId: number;
  additionalPayment?: number;
  items?: unknown[];
  payments?: Array<{ method: string; amount: number }>;
  soldById?: number;
  forceComplete?: boolean;
  appliedPromotions?: unknown[];
  appliedPromotionIds?: number[];
  skipPromotions?: boolean;
  discountAmount?: number;
  discountRatio?: number;
  shippingFee?: number;
  paymentNoteType?: "cash" | "transfer";
  paymentType?: "cash" | "transfer";
  /** Giao hàng: không gửi = kế thừa từ đơn */
  deliveryMode?: "direct" | "carrier" | null;
  deliveryCarrierId?: number | null;
}

/** Hóa đơn còn cần giao, để chọn đặt xe (mọi người dùng, theo chi nhánh được phép). */
export interface DeliveryBookingCandidate {
  /** Hóa đơn hoặc phiếu ký gửi (gộp chung 1 tin đặt xe được). */
  kind: "invoice" | "consignment";
  id: number;
  code: string;
  /** Trạng thái theo loại chứng từ (hóa đơn / phiếu ký gửi). */
  status: number;
  date: string;
  customer: { name: string } | null;
  deliveryMode: "direct" | "carrier" | null;
  deliveryCarrier: { id: number; name: string } | null;
  delivery: { address: string | null; weight: number | null } | null;
  /** Đã đặt xe giao hàng: tin đặt xe mới nhất chưa thu hồi (null = chưa đặt xe). */
  deliveryBooking: ActiveDeliveryBooking | null;
}

export interface ActiveDeliveryBooking {
  /** id nhật ký của tin (dùng để sửa / thu hồi). */
  logId: number;
  sentAt: string;
  userName: string;
  /** Còn trong 24 giờ: sửa / thu hồi được. */
  canEdit: boolean;
}

export const invoicesApi = {
  getInvoices: (params?: any): Promise<InvoicesResponse> => {
    return apiClient.get("/invoices", params);
  },
  getDeliveryBookingCandidates: (params: {
    branchId: number;
    search?: string;
    from?: string;
    to?: string;
  }): Promise<DeliveryBookingCandidate[]> =>
    apiClient.get("/invoices/delivery-booking/candidates", params),
  /** Dữ liệu soạn tin đặt xe (người nhận, chành, khối lượng) của hóa đơn + phiếu ký gửi. */
  getDeliveryBookingDocs: (
    ids: number[],
    consignmentIds: number[] = [],
  ): Promise<(Invoice & { kind: "invoice" | "consignment" })[]> =>
    apiClient.get("/invoices/delivery-booking/docs", {
      ids: ids.join(","),
      ...(consignmentIds.length ? { consignmentIds: consignmentIds.join(",") } : {}),
    }),
  /**
   * Tổng các cột tiền của TOÀN BỘ hóa đơn match filter (không phân trang).
   * Dùng cho hàng "tổng" hiển thị ngay dưới header bảng hóa đơn.
   */
  getTotals: (params?: any): Promise<InvoicesTotalsResponse> => {
    return apiClient.get("/invoices/totals", params);
  },
  /** Hóa đơn có phiếu giao hàng thu tiền mặt chưa hủy (chỉ cần quyền xem hóa đơn). */
  getCashPackingLock: (id: number): Promise<{ locked: boolean }> =>
    apiClient.get(`/invoices/${id}/cash-packing-lock`),
  getInvoice: (id: number): Promise<Invoice> => {
    return apiClient.get(`/invoices/${id}`);
  },
  getPickupDetails: (ids: number[]): Promise<Invoice[]> => {
    if (ids.length === 0) return Promise.resolve([]);
    return apiClient.get("/invoices/pickup-details", {
      ids: ids.join(","),
    });
  },
  getInvoicePayments: async (invoiceId: number) => {
    const response = await apiClient.get(
      `/invoices/${invoiceId}/payment-history`
    );
    return response;
  },
  createInvoice: (data: CreateInvoiceRequest): Promise<Invoice> => {
    return apiClient.post("/invoices", data);
  },
  /** Route POS có rule khách PREPAID + Không công nợ phải trả đủ. */
  createPosInvoice: (data: CreateInvoiceRequest): Promise<Invoice> => {
    return apiClient.post("/invoices/pos", data);
  },
  updateInvoice: (id: number, data: UpdateInvoiceRequest): Promise<Invoice> => {
    return apiClient.put(`/invoices/${id}`, data);
  },
  cancelInvoice: (
    id: number,
    data: CancelInvoiceRequest
  ): Promise<Invoice> => {
    return apiClient.put(`/invoices/${id}/cancel`, data);
  },
  mergeInvoices: (data: MergeInvoicesRequest): Promise<{ invoice: Invoice }> => {
    return apiClient.post("/invoices/merge", data);
  },
  validateMerge: (sourceInvoiceIds: number[]): Promise<{ valid: boolean; errors: string[] }> => {
    return apiClient.post("/invoices/merge/validate", { sourceInvoiceIds });
  },
  createInvoiceFromOrder: (
    params: CreateInvoiceFromOrderRequest
  ): Promise<Invoice> => {
    const {
      orderId,
      additionalPayment,
      items,
      payments,
      soldById,
      forceComplete,
      appliedPromotions,
      appliedPromotionIds,
      skipPromotions,
      discountAmount,
      discountRatio,
      shippingFee,
      paymentNoteType,
      paymentType,
      deliveryMode,
      deliveryCarrierId,
    } = params;
    return apiClient.post(`/invoices/from-order/${orderId}`, {
      additionalPayment: additionalPayment || 0,
      items: items || [],
      payments: payments || [],
      forceComplete: forceComplete ?? false,
      ...(soldById ? { soldById } : {}),
      ...(appliedPromotions ? { appliedPromotions } : {}),
      ...(appliedPromotionIds ? { appliedPromotionIds } : {}),
      ...(skipPromotions != null ? { skipPromotions } : {}),
      ...(discountAmount != null ? { discountAmount } : {}),
      ...(discountRatio != null ? { discountRatio } : {}),
      ...(shippingFee != null ? { shippingFee } : {}),
      ...(paymentNoteType ? { paymentNoteType } : {}),
      ...(paymentType ? { paymentType } : {}),
      ...(deliveryMode !== undefined ? { deliveryMode, deliveryCarrierId } : {}),
    });
  },
  /** Route POS có rule khách PREPAID + Không công nợ phải trả đủ trên đơn. */
  createPosInvoiceFromOrder: (
    params: CreateInvoiceFromOrderRequest
  ): Promise<Invoice> => {
    const {
      orderId,
      additionalPayment,
      items,
      payments,
      soldById,
      forceComplete,
      appliedPromotions,
      appliedPromotionIds,
      skipPromotions,
      discountAmount,
      discountRatio,
      shippingFee,
      paymentNoteType,
      paymentType,
      deliveryMode,
      deliveryCarrierId,
    } = params;
    return apiClient.post(`/invoices/pos/from-order/${orderId}`, {
      additionalPayment: additionalPayment || 0,
      items: items || [],
      payments: payments || [],
      forceComplete: forceComplete ?? false,
      ...(soldById ? { soldById } : {}),
      ...(appliedPromotions ? { appliedPromotions } : {}),
      ...(appliedPromotionIds ? { appliedPromotionIds } : {}),
      ...(skipPromotions != null ? { skipPromotions } : {}),
      ...(discountAmount != null ? { discountAmount } : {}),
      ...(discountRatio != null ? { discountRatio } : {}),
      ...(shippingFee != null ? { shippingFee } : {}),
      ...(paymentNoteType ? { paymentNoteType } : {}),
      ...(paymentType ? { paymentType } : {}),
      ...(deliveryMode !== undefined ? { deliveryMode, deliveryCarrierId } : {}),
    });
  },
  getInvoicesForReturnOrder: (params: {
    search?: string;
    branchId?: number;
    limit?: number;
  }): Promise<any[]> => {
    return apiClient.get("/invoices/for-return-order", params);
  },
  getInvoicesForPacking: (params?: {
    branchId?: number;
    pageSize?: number;
    search?: string;
    excludeDelivered?: boolean;
    packingType?: "giao-hang" | "dong-hang" | "loading";
  }): Promise<{ data: Invoice[]; total: number; page: number; limit: number }> => {
    return apiClient.get("/invoices/for-packing", params);
  },
  getDeliveryOverview: (params?: {
    branchId?: number;
    date?: string;
    fromDate?: string;
    toDate?: string;
    search?: string;
    pageSize?: number;
    currentItem?: number;
  }): Promise<{
    stats: { total: number; delivered: number; pending: number };
    data: Array<{
      id: number;
      code: string;
      status: number;
      statusValue: string | null;
      branchId: number;
      grandTotal: number;
      createdAt: string;
      customer: { id: number; name: string } | null;
      paymentNote?: InvoicePaymentNote | null;
    }>;
    total: number;
  }> => {
    return apiClient.get("/invoices/delivery-overview", params);
  },
  getInvoicesVat: (params?: any): Promise<InvoicesVatResponse> => {
    return apiClient.get("/invoices/vat", params);
  },
  getVatTotals: (params?: any): Promise<InvoicesVatTotalsResponse> => {
    return apiClient.get("/invoices/vat/totals", params);
  },
  getVatPushCandidates: (
    params?: Record<string, unknown>
  ): Promise<VatPushCandidatesResponse> => {
    return apiClient.get("/invoices/vat/push-candidates", params);
  },
};
