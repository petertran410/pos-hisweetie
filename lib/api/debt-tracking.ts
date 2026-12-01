import { apiClient, API_URL, getAuthHeaders } from "@/lib/config/api";
import { formatCurrency } from "@/lib/utils";

// ==================================================================
// KIỂU DỮ LIỆU
// ==================================================================

/** Trạng thái nợ — ba mức theo quy trình vận hành. */
export type DebtStatus = "OVERDUE" | "DUE" | "NORMAL";
export type RequiredPaymentSource = "CREDIT_LIMIT" | "INVOICE" | "TIE" | "NONE";

export const DEBT_STATUS_LABELS: Record<DebtStatus, string> = {
  OVERDUE: "Quá Hạn",
  DUE: "Đến Hạn",
  NORMAL: "Bình Thường",
};

/** Hình thức công nợ. */
export type DebtForm = "TRUST" | "CONTRACT" | "COD" | "PREPAID";
export type DebtRuleType =
  | "NONE"
  | "CREDIT_LIMIT"
  | "TERM_DAYS"
  | "MONTHLY_SCHEDULE"
  | "WEEKLY_SCHEDULE";
export type PaymentScheduleType = "MONTHLY" | "WEEKLY";

export const DEBT_FORM_LABELS: Record<DebtForm, string> = {
  TRUST: "Công Nợ Tín Nhiệm",
  CONTRACT: "Hợp Đồng Công Nợ",
  COD: "Thanh Toán Khi Nhận Hàng",
  PREPAID: "Chuyển khoản ngay",
};

export const DEBT_RULE_TYPE_LABELS: Record<DebtRuleType, string> = {
  NONE: "Không công nợ",
  CREDIT_LIMIT: "Hạn mức công nợ",
  TERM_DAYS: "Công nợ theo số ngày",
  MONTHLY_SCHEDULE: "Thanh toán cố định theo tháng",
  WEEKLY_SCHEDULE: "Thanh toán cố định theo tuần",
};

/**
 * Nhãn quy tắc công nợ của khách. NONE mà không bắt trả đủ là khách cũ chưa
 * thiết lập — không phải "Không công nợ".
 */
export function getDebtRuleTypeLabel(
  policy?: {
    debtRuleType?: DebtRuleType | null;
    requireFullPaymentForInvoice?: boolean;
  } | null
): string {
  const type = policy?.debtRuleType;
  if (!type) return "—";
  if (type === "NONE" && policy?.requireFullPaymentForInvoice === false) {
    return "Chưa thiết lập";
  }
  return DEBT_RULE_TYPE_LABELS[type] ?? "—";
}

/** Chính sách công nợ rút gọn để hiển thị (Thông tin khách, giỏ bán hàng). */
export interface DebtPolicySummary {
  debtForm?: DebtForm | null;
  debtRuleType?: DebtRuleType | null;
  requireFullPaymentForInvoice?: boolean | null;
  creditLimit?: string | number | null;
  termDays?: number | null;
  paymentScheduleDays?: number[] | null;
}

/**
 * Mô tả quy tắc công nợ của khách. Chưa có policy, hoặc NONE mà không bắt
 * trả đủ (khách cũ) → "Chưa thiết lập". Kèm chi tiết ngắn: hạn mức, số ngày,
 * ngày/thứ thanh toán cố định.
 */
export function describeDebtRule(policy?: DebtPolicySummary | null): {
  unset: boolean;
  label: string;
  detail: string;
} {
  const type = policy?.debtRuleType ?? "NONE";
  if (!policy || (type === "NONE" && !policy.requireFullPaymentForInvoice)) {
    return { unset: true, label: "Chưa thiết lập", detail: "" };
  }
  const days = policy.paymentScheduleDays ?? [];
  const detail =
    type === "CREDIT_LIMIT" && policy.creditLimit != null
      ? `${formatCurrency(Number(policy.creditLimit))} đ`
      : type === "TERM_DAYS" && policy.termDays != null
        ? `${policy.termDays} ngày`
        : type === "MONTHLY_SCHEDULE" && days.length > 0
          ? `ngày ${days.join(", ")}`
          : type === "WEEKLY_SCHEDULE" && days.length > 0
            ? days.map((d) => (d === 7 ? "CN" : `T${d + 1}`)).join(", ")
            : "";
  return { unset: false, label: DEBT_RULE_TYPE_LABELS[type] ?? "—", detail };
}

export type PaymentHistory =
  | "ON_TIME"
  | "SLIGHT_LATE"
  | "OFTEN_LATE"
  | "HIGH_RISK";

export const PAYMENT_HISTORY_LABELS: Record<PaymentHistory, string> = {
  ON_TIME: "Thanh toán đúng hạn",
  SLIGHT_LATE: "Thanh toán trễ nhẹ",
  OFTEN_LATE: "Thường xuyên chậm trễ",
  HIGH_RISK: "Có rủi ro cao",
};

export interface AutoPaymentHistoryInfo {
  history: PaymentHistory;
  sampleSize: number;
  lateCount: number;
  maxDaysOverdue: number;
  currentOverdueDays: number;
  reason: string;
}

export interface AppliedPaymentHistoryInfo {
  auto: AutoPaymentHistoryInfo;
  applied: PaymentHistory;
  isOverridden: boolean;
  overrideNote: string | null;
  overriddenAt: string | null;
}

/** Số ngày ân hạn — khớp DEBT_GRACE_DAYS ở backend. */
export const DEBT_GRACE_DAYS = 5;

/** Ngưỡng cảnh báo số tiền tối thiểu khi đi thu hồi nợ. */
export const MIN_PAYMENT_RATIO_WARN = 0.3;

/** Các kỳ hạn công nợ đang dùng thực tế. */
export const COMMON_TERM_DAYS = [1, 3, 5, 7, 10, 15, 20, 30, 45, 55];

export interface DebtLastPayment {
  id: number;
  code: string;
  amount: number;
  transDate: string;
  method: string | null;
  description: string | null;
}

/** Đánh giá cam kết tần suất trả tiền ("1 tháng N lần"). */
export interface PaymentFrequencyInfo {
  /** Số lần đã thanh toán trong tháng/tuần hiện tại. */
  paymentsThisPeriod?: number;
  /** @deprecated Dùng paymentsThisPeriod. */
  paymentsThisMonth: number;
  required: number;
  met: boolean;
  remaining: number;
  periodType?: "MONTH" | "WEEK";
  overdueCount?: number;
  nextScheduledDate?: string | null;
}

export interface DebtOpenTicket {
  ticketId: number;
  ticketCode: string;
  ticketStatus: string;
  lineId: number;
  assigneeId: number;
  assignee: { id: number; name: string } | null;
  minimumPayment: number | null;
  confirmedAmount: number | null;
  confirmedDate: string | null;
  debtAtCreate: number;
  lineStatus: "PENDING" | "PARTIAL" | "PAID";
  isPaid: boolean;
  ticketType: string;
  requiredPaymentAmount: number;
}

export interface DebtPolicyView {
  debtRuleType?: DebtRuleType;
  hasCreditLimit: boolean;
  creditLimit: number | null;
  hasTermDays: boolean;
  termDays: number | null;
  paymentFrequency: number | null;
  debtForm: DebtForm | null;
  /** Có thể chưa có ở preview import (chỉ có ở dữ liệu danh sách). */
  paymentHistory?: AppliedPaymentHistoryInfo;
  salePic: { id: number; name: string; canNotify?: boolean } | null;
  salePicId?: number | null;
  requireFullPaymentForInvoice?: boolean;
  paymentScheduleType?: PaymentScheduleType | null;
  paymentScheduleDays?: number[] | null;
}

export interface DebtTrackingRow {
  customerId: number;
  code: string | null;
  name: string;
  contactNumber: string | null;
  misaEmployeeName: string | null;
  misaEmployeeCode?: string | null;
  branch: { id: number; name: string } | null;

  totalDebt: number;
  lastPayment: DebtLastPayment | null;
  paymentFrequency: PaymentFrequencyInfo | null;

  policy: DebtPolicyView;

  overdueAmount: number;
  dueAmount: number;
  dueSoonAmount: number;
  notDueAmount: number;
  /** Nợ thuộc hóa đơn chưa báo đơn giao hàng. */
  undeliveredAmount: number;
  /** Nợ không gắn được hóa đơn nào (nợ cũ trước khi hệ thống chạy). */
  unallocatedAmount: number;
  nearestDueDate: string | null;
  maxDaysOverdue: number;
  creditLimit: number | null;
  creditUsageRatio: number | null;
  limitReached: boolean;
  overLimitAmount: number;
  limitOverdueAmount: number;
  invoiceRequiredAmount: number;
  /** Số tiền hệ thống đề xuất cần thu ngay theo chính sách. */
  requiredPaymentAmount: number;
  requiredPaymentSource: RequiredPaymentSource;
  debtStatus: DebtStatus;
  outstandingCount: number;

  note: string | null;
  noteAt: string | null;
  accountantCollectionAttempts: CollectionAttempt[];
  salesCollectionAttempts: CollectionAttempt[];
  currentCycle?: {
    id: number;
    startedAt: string;
    requiredPaymentAtStart: number;
  } | null;
  closedCycleCount?: number;

  openTicket: DebtOpenTicket | null;
  latestStopTicket?: DebtOpenTicket | null;
}

export type CollectionAttemptRole = "ACCOUNTANT" | "SALES";

export interface CollectionAttempt {
  id: number;
  role: CollectionAttemptRole;
  attemptDate: string;
  recordedAt: string;
  recordedBy: { id: number; name: string };
  isActive: boolean;
  actionType: string;
  supersedesId: number | null;
}

export interface DebtTrackingListResponse {
  data: DebtTrackingRow[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export type SaleDebtNotificationStatus =
  | "SENT"
  | "MISSING_SALE_PIC"
  | "MISSING_LARK_USER"
  | "ERROR";

export interface SaleDebtNotificationResult {
  customerId: number;
  customerName: string;
  salePicName: string | null;
  status: SaleDebtNotificationStatus;
  message?: string;
}

export interface SaleDebtNotificationResponse {
  total: number;
  sent: number;
  failed: number;
  results: SaleDebtNotificationResult[];
}

export interface DebtTrackingSummary {
  totalCustomers: number;
  totalDebt: number;
  overdueAmount: number;
  dueAmount: number;
  dueSoonAmount: number;
  notDueAmount: number;
  undeliveredAmount: number;
  unallocatedAmount: number;
  overLimitAmount: number;
  limitOverdueAmount: number;
  invoiceRequiredAmount: number;
  requiredPaymentAmount: number;
  byDebtStatus: Record<DebtStatus, number>;
  customersOverLimit: number;
  customersWithOpenTicket: number;
}

export interface DebtTrackingParams {
  debtRuleType?: DebtRuleType;
  search?: string;
  debtStatus?: DebtStatus;
  hasCreditLimit?: boolean;
  hasTermDays?: boolean;
  debtForm?: DebtForm;
  overLimitOnly?: boolean;
  branchId?: number;
  salePicId?: number;
  salePicIds?: number[];
  accountantPic?: string;
  accountantPics?: string[];
  misaEmployeeCodes?: string[];
  customerGroupId?: number;
  customerGroupIds?: number[];
  withoutOpenTicket?: boolean;
  page?: number;
  pageSize?: number;
  orderBy?: string;
  orderDirection?: "asc" | "desc";
}

export type DebtTrackingSort = Pick<
  DebtTrackingParams,
  "orderBy" | "orderDirection"
>;

export interface DebtPolicy {
  id: number;
  customerId: number;
  debtRuleType: DebtRuleType;
  hasCreditLimit: boolean;
  creditLimit: string | number | null;
  hasTermDays: boolean;
  termDays: number | null;
  paymentFrequency: number | null;
  debtForm: DebtForm | null;
  salePicId: number | null;
  /** Deprecated database field; no longer editable or displayed. */
  accountantPicId?: number | null;
  isActive: boolean;
  requireFullPaymentForInvoice: boolean;
  paymentScheduleType: PaymentScheduleType | null;
  paymentScheduleDays: number[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertDebtPolicyPayload {
  debtRuleType?: DebtRuleType;
  hasCreditLimit: boolean;
  creditLimit?: number;
  hasTermDays: boolean;
  termDays?: number;
  paymentFrequency?: number | null;
  debtForm?: DebtForm | null;
  salePicId?: number | null;
  isActive?: boolean;
  requireFullPaymentForInvoice?: boolean;
  paymentScheduleType?: PaymentScheduleType | null;
  paymentScheduleDays?: number[] | null;
}

export interface DebtNote {
  id: number;
  customerId: number;
  note: string | null;
  noteBy: number | null;
  noteAt: string | null;
}

export interface OutstandingInvoice {
  id: number;
  code: string;
  grandTotal: number;
  outstanding: number;
  deliveredAt: string | null;
  purchaseDate: string;
  dueDate: string | null;
  overdueDate: string | null;
  daysOverdue: number;
  daysUntilDue: number | null;
  isOverdue: boolean;
}

export interface DebtTrackingDetail {
  customer: {
    id: number;
    code: string | null;
    name: string;
    contactNumber: string | null;
    misaEmployeeName: string | null;
    branch: { id: number; name: string } | null;
    totalDebt: number;
  };
  policy: DebtPolicy | null;
  note: DebtNote | null;
  aging: {
    totalDebt: number;
    outstandingInvoices: OutstandingInvoice[];
    overdueAmount: number;
    dueAmount: number;
    dueSoonAmount: number;
    notDueAmount: number;
    undeliveredAmount: number;
    unallocatedAmount: number;
    nearestDueDate: string | null;
    maxDaysOverdue: number;
    creditLimit: number | null;
    creditUsageRatio: number | null;
    limitReached: boolean;
    overLimitAmount: number;
    limitOverdueAmount: number;
    invoiceRequiredAmount: number;
    requiredPaymentAmount: number;
    requiredPaymentSource: RequiredPaymentSource;
    debtStatus: DebtStatus;
  };
  paymentFrequency: PaymentFrequencyInfo | null;
  recentPayments: DebtLastPayment[];
  tickets: Array<{
    ticketId: number;
    ticketCode: string;
    ticketStatus: string;
    assignee: { id: number; name: string } | null;
    debtAtCreate: number;
    minimumPayment: number | null;
    confirmedAmount: number | null;
    confirmedDate: string | null;
    status: string;
    isLatest: boolean;
    paidAt: string | null;
    paidAmount: number | null;
    createdAt: string;
    closedAt: string | null;
  }>;
}

// ==================================================================
// IMPORT EXCEL
// ==================================================================

export interface PolicyImportRow {
  row: number;
  code: string;
  debtForm: string;
  debtType: string;
  creditLimit: string;
  paymentSchedule: string;
  salePic: string;
  debtRuleType: DebtRuleType | null;
  paymentScheduleType: PaymentScheduleType | null;
  paymentScheduleDays: number[] | null;

  hasCreditLimit: boolean;
  hasTermDays: boolean;
  termDays: number | null;
  paymentFrequency: number | null;
  creditLimitValue: number | null;
  debtFormValue: DebtForm | null;

  customerId: number | null;
  customerName: string | null;
  action: "create" | "update" | "error";
  errors: string[];
  warnings: string[];
}

export interface PolicyImportPreview {
  total: number;
  valid: number;
  invalid: number;
  create: number;
  update: number;
  warningCount: number;
  canCommit: boolean;
  rows: PolicyImportRow[];
}

export interface PolicyImportResult {
  message: string;
  total: number;
  created: number;
  updated: number;
  warningCount: number;
  warnings: Array<{ row: number; code: string; warnings: string[] }>;
}

// ==================================================================
// TIỆN ÍCH
// ==================================================================

/** Mô tả loại công nợ theo hai chiều đang bật. */
export function describeDebtPolicy(p?: DebtPolicyView | null): string {
  if (!p) return "Không Công Nợ";
  if (p.debtRuleType === "MONTHLY_SCHEDULE") {
    return `Thanh toán cố định tháng (ngày ${(p.paymentScheduleDays ?? []).join(", ")})`;
  }
  if (p.debtRuleType === "WEEKLY_SCHEDULE") {
    const weekdayLabels = ["", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
    return `Thanh toán cố định tuần (${(p.paymentScheduleDays ?? [])
      .map((day) => weekdayLabels[day] ?? day)
      .join(", ")})`;
  }
  if (p.debtRuleType === "NONE") return "Không Công Nợ";
  const parts: string[] = [];
  if (p.hasCreditLimit) parts.push("Hạn Mức");
  if (p.hasTermDays && p.termDays != null) {
    parts.push(`Công Nợ ${p.termDays} Ngày`);
  }
  if (p.paymentFrequency) parts.push(`1 Tháng ${p.paymentFrequency} Lần`);
  return parts.length ? parts.join(", ") : "Không Công Nợ";
}


export type DebtCycleCloseMode = "MANUAL" | "AUTO_PAYMENT";

export interface DebtCycleSnapshotAttempt {
  id: number;
  role: CollectionAttemptRole;
  attemptDate: string;
  recordedAt: string;
  recordedBy: { id: number; name: string };
}

export interface DebtCycleSnapshotTicket {
  ticketId: number;
  ticketCode: string;
  ticketType: string;
  ticketStatus: string;
  createdAt: string;
}

export interface DebtCycleSnapshot {
  note: string | null;
  noteAt: string | null;
  noteBy: number | null;
  accountantAttempts: DebtCycleSnapshotAttempt[];
  salesAttempts: DebtCycleSnapshotAttempt[];
  tickets?: DebtCycleSnapshotTicket[];
  requiredPaymentAmount: number;
  requiredPaymentSource: string;
  totalDebt: number;
  overdueAmount: number;
  debtStatus: string;
}

export interface DebtTrackingCycle {
  id: number;
  customerId: number;
  status: "OPEN" | "CLOSED";
  startedAt: string;
  closedAt: string | null;
  closeMode: DebtCycleCloseMode | null;
  requiredPaymentAtStart: number;
  requiredPaymentAtClose: number | null;
  totalDebtAtStart: number;
  totalDebtAtClose: number | null;
  note: string | null;
  noteAt: string | null;
  snapshot: DebtCycleSnapshot | null;
  closedBy: { id: number; name: string } | null;
}

export interface DebtCycleListResponse {
  customer: { id: number; name: string; code: string | null };
  data: DebtTrackingCycle[];
}

// ==================================================================
// API
// ==================================================================

export const debtTrackingApi = {
  getList: (params?: DebtTrackingParams): Promise<DebtTrackingListResponse> =>
    apiClient.get(`/debt-tracking`, params),

  getSummary: (params?: DebtTrackingParams): Promise<DebtTrackingSummary> =>
    apiClient.get(`/debt-tracking/summary`, params),

  notifySaleDebt: (customerIds: number[]): Promise<SaleDebtNotificationResponse> =>
    apiClient.post(`/debt-tracking/notify-sale`, { customerIds }),

  getDetail: (customerId: number): Promise<DebtTrackingDetail> =>
    apiClient.get(`/debt-tracking/${customerId}/detail`),

  /** Gợi ý số tiền tối thiểu cần thu = phần nợ đã đến hạn. */
  getSuggestedMinimum: (
    customerId: number
  ): Promise<{ customerId: number; suggestedMinimumPayment: number }> =>
    apiClient.get(`/debt-tracking/${customerId}/suggested-minimum`),

  getPolicy: (
    customerId: number
  ): Promise<{
    customer: { id: number; code: string; name: string; totalDebt: string };
    policy: DebtPolicy | null;
  }> => apiClient.get(`/debt-tracking/policy/${customerId}`),

  upsertPolicy: (
    customerId: number,
    payload: UpsertDebtPolicyPayload
  ): Promise<DebtPolicy> =>
    apiClient.put(`/debt-tracking/policy/${customerId}`, payload),

  /**
   * Chỉ gửi field thực sự muốn sửa. Backend phân quyền riêng cho từng cột,
   * gửi kèm cột không có quyền sẽ bị từ chối.
   */
  updateNote: (
    customerId: number,
    payload: { note?: string | null }
  ): Promise<DebtNote> =>
    apiClient.patch(`/debt-tracking/note/${customerId}`, payload),

  getCollectionAttempts: (customerId: number): Promise<{
    customerId: number;
    accountant: CollectionAttempt[];
    sales: CollectionAttempt[];
  }> => apiClient.get(`/debt-tracking/${customerId}/collection-attempts`),

  listDebtCycles: (customerId: number): Promise<DebtCycleListResponse> =>
    apiClient.get(`/debt-tracking/${customerId}/cycles`),

  closeDebtCycle: (customerId: number): Promise<DebtTrackingCycle> =>
    apiClient.post(`/debt-tracking/${customerId}/cycles/close`),

  createCollectionAttempt: (
    customerId: number,
    payload: { role: CollectionAttemptRole; attemptDate: string },
  ): Promise<CollectionAttempt> =>
    apiClient.post(`/debt-tracking/${customerId}/collection-attempts`, payload),

  editCollectionAttempt: (
    customerId: number,
    attemptId: number,
    payload: { attemptDate: string; reason: string },
  ): Promise<CollectionAttempt> =>
    apiClient.patch(
      `/debt-tracking/${customerId}/collection-attempts/${attemptId}`,
      payload,
    ),

  /** Ghi đè đánh giá tự động, bắt buộc nêu lý do. */
  updatePaymentHistory: (
    customerId: number,
    payload: { paymentHistoryOverride: PaymentHistory; reason: string }
  ): Promise<DebtPolicy> =>
    apiClient.patch(`/debt-tracking/payment-history/${customerId}`, payload),

  /** Tải file Excel. Dùng fetch trực tiếp vì apiClient trả JSON. */
  exportExcel: async (params?: DebtTrackingParams): Promise<Blob> => {
    const qs = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v === undefined || v === null || v === "") return;
      if (Array.isArray(v)) {
        v.forEach((item) => qs.append(k, String(item)));
      } else {
        qs.append(k, String(v));
      }
    });

    const res = await fetch(`${API_URL}/debt-tracking/export?${qs.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Xuất Excel thất bại");
    return res.blob();
  },

  // ---------------- Import Excel ----------------

  /** Tải file Excel mẫu. */
  downloadTemplate: async (): Promise<Blob> => {
    const res = await fetch(`${API_URL}/debt-tracking/import/template`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Tải file mẫu thất bại");
    return res.blob();
  },

  /** Bước 1: kiểm tra file, KHÔNG ghi DB. */
  previewImport: async (file: File): Promise<PolicyImportPreview> => {
    const form = new FormData();
    form.append("file", file);
    // Bỏ Content-Type để trình duyệt tự set boundary cho multipart.
    const headers = { ...getAuthHeaders() } as Record<string, string>;
    delete headers["Content-Type"];

    const res = await fetch(`${API_URL}/debt-tracking/import/preview`, {
      method: "POST",
      headers,
      body: form,
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Kiểm tra file thất bại");
    }
    return json;
  },

  /** Bước 2: ghi DB. Backend từ chối toàn bộ nếu còn dòng lỗi. */
  commitImport: async (file: File): Promise<PolicyImportResult> => {
    const form = new FormData();
    form.append("file", file);
    const headers = { ...getAuthHeaders() } as Record<string, string>;
    delete headers["Content-Type"];

    const res = await fetch(`${API_URL}/debt-tracking/import`, {
      method: "POST",
      headers,
      body: form,
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Import thất bại");
    }
    return json;
  },
};
