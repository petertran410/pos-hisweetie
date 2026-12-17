import { apiClient } from "@/lib/config/api";

// Sổ quỹ Misa: đẩy tiền thu của khách sang MISA AMIS thành chứng từ
// "Thu tiền gửi". Khoá dòng ("sepay:123" | "cf:456") có dấu ":" nên luôn
// encodeURIComponent khi đưa vào URL.

export type ReceiptSourceType = "SEPAY" | "CASH_FLOW";
export type ReceiptSyncStatus =
  | "NOT_PUSHED"
  | "PENDING"
  | "SYNCED"
  | "FAILED"
  | "SKIP";
export type ReceiptIssue =
  | "unmatched"
  | "duplicate"
  | "unconfigured"
  | "changed"
  | "invalid"
  | "blocked";

export interface ReceiptCustomerMisa {
  accountObjectId: string;
  accountObjectCode: string | null;
  accountObjectName: string | null;
  address: string | null;
  matchedBy: "saved" | "tax_code" | "invoice_name";
}

export interface ReceiptCustomer {
  id: number;
  code: string | null;
  name: string | null;
  amount: number;
  cashFlowCodes: string[];
  hasTaxCode: boolean;
  misa: ReceiptCustomerMisa | null;
}

export interface ReceiptRow {
  key: string;
  sourceType: ReceiptSourceType;
  sourceId: number;
  /** "YYYY-MM-DD HH:mm:ss" giờ VN — chỉ hiển thị, không new Date. */
  date: string;
  refno: string;
  content: string | null;
  bank: {
    accountNumber: string | null;
    bankName: string | null;
    subAccount: string | null;
  };
  cashFlows: { id: number; code: string }[];
  customers: ReceiptCustomer[];
  lines: {
    accountObjectId: string | null;
    accountObjectCode: string | null;
    accountObjectName: string | null;
    amount: number;
    customerIds: number[];
  }[];
  amount: number;
  memo: string;
  debitAccount: string | null;
  misaBankAccountId: string | null;
  blockReasons: string[];
  warnings: string[];
  sync: {
    status: ReceiptSyncStatus;
    orgRefId: string | null;
    refno: string | null;
    syncedAt: string | null;
    callbackReceivedAt: string | null;
    errorMessage: string | null;
    note: string | null;
    unblockedAt: string | null;
    retries: number | null;
  };
  changedAfterPush: boolean;
  invalid: boolean;
  payloadHash: string;
}

export interface ReceiptSummary {
  byStatus: Record<ReceiptSyncStatus, number>;
  sepay: number;
  cashFlow: number;
  blocked: number;
  unmatched: number;
  changed: number;
  invalid: number;
  totalAmount: number;
}

export interface ReceiptListParams {
  from?: string;
  to?: string;
  source?: ReceiptSourceType;
  /** Số tài khoản thật, chọn nhiều (gửi dạng "A,B"). */
  accountNumber?: string[];
  status?: ReceiptSyncStatus[];
  issue?: ReceiptIssue;
  search?: string;
  page?: number;
  limit?: number;
}

export interface ReceiptListResponse {
  data: ReceiptRow[];
  total: number;
  page: number;
  limit: number;
  summary: ReceiptSummary;
}

export interface ReceiptVoucherDetail {
  description?: string;
  debit_account?: string;
  credit_account?: string;
  amount?: number;
  account_object_id?: string | null;
  account_object_code?: string | null;
  [k: string]: unknown;
}

export interface ReceiptVoucher {
  journal_memo?: string;
  org_refno?: string;
  posted_date?: string;
  account_object_id?: string | null;
  account_object_code?: string | null;
  account_object_name?: string | null;
  bank_account_number?: string | null;
  total_amount?: number;
  detail?: ReceiptVoucherDetail[];
  [k: string]: unknown;
}

export interface ReceiptPushResult {
  key: string;
  success: boolean;
  message: string;
}

export interface ReceiptBulkPushResult {
  success: boolean;
  total: number;
  successCount: number;
  failedCount: number;
  message: string;
  results: ReceiptPushResult[];
}

export interface MisaAccountObject {
  accountObjectId: string;
  accountObjectCode: string | null;
  accountObjectName: string | null;
  companyTaxCode: string | null;
  address: string | null;
}

export interface PosBankAccountLink {
  id: number;
  accountNumber: string;
  bankName: string | null;
  bankCode: string | null;
  accountHolder: string | null;
  vpsgCashFund: boolean;
  misaBankAccountMapId: number | null;
}

export interface BankAccountMap {
  id: number;
  accountNumber: string;
  bankName: string | null;
  misaBankAccountId: string | null;
  debitAccount: string | null;
  sepayCount: number;
  isVpsg: boolean;
  configured: boolean;
  posAccounts: PosBankAccountLink[];
}

export interface MisaBankAccount {
  id: number;
  bankAccountId: string;
  bankAccountNumber: string | null;
  bankName: string | null;
  bankBranchName: string | null;
  accountHolder: string | null;
  inactive: boolean;
}

export interface BankAccountMapsResponse {
  maps: BankAccountMap[];
  posAccounts: PosBankAccountLink[];
  misaBankAccounts: MisaBankAccount[];
}

const k = (key: string) => encodeURIComponent(key);

/** Bỏ tham số rỗng; mảng (status, accountNumber) gửi dạng "A,B" (backend tự tách). */
const toQuery = (params: ReceiptListParams): Record<string, string | number> => {
  const out: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length > 0) out[name] = value.join(",");
      continue;
    }
    out[name] = value as string | number;
  }
  return out;
};

export const misaReceiptApi = {
  list: (params: ReceiptListParams): Promise<ReceiptListResponse> =>
    apiClient.get(`/misa/receipt/list`, toQuery(params)),

  /** Cùng bộ lọc với `list`, không phân trang. */
  pushCandidates: (
    params: Omit<ReceiptListParams, "page" | "limit">
  ): Promise<{ total: number; keys: string[] }> =>
    apiClient.get(`/misa/receipt/push-candidates`, toQuery(params)),

  preview: (key: string): Promise<{ row: ReceiptRow; voucher: ReceiptVoucher }> =>
    apiClient.post(`/misa/receipt/preview/${k(key)}`),

  create: (key: string, force?: boolean): Promise<ReceiptPushResult> =>
    apiClient.post(
      `/misa/receipt/create/${k(key)}`,
      force ? { force: true } : {}
    ),

  bulkCreate: (
    keys: string[],
    force?: boolean,
    timeoutMs?: number
  ): Promise<ReceiptBulkPushResult> =>
    apiClient.post(
      `/misa/receipt/bulk-create`,
      { keys, ...(force ? { force: true } : {}) },
      timeoutMs
    ),

  remove: (key: string): Promise<{ success: boolean; message: string }> =>
    apiClient.post(`/misa/receipt/delete/${k(key)}`),

  retry: (): Promise<{
    success: boolean;
    retriedCount: number;
    total: number;
    results: ReceiptPushResult[];
  }> => apiClient.post(`/misa/receipt/retry`),

  reconcile: (): Promise<{
    success: boolean;
    applied: number;
    message: string;
  }> => apiClient.post(`/misa/receipt/reconcile`),

  unblock: (key: string): Promise<{ success: boolean }> =>
    apiClient.post(`/misa/receipt/unblock/${k(key)}`),

  markManual: (key: string, note?: string): Promise<{ success: boolean }> =>
    apiClient.post(
      `/misa/receipt/mark-manual/${k(key)}`,
      note ? { note } : {}
    ),

  unmarkManual: (key: string): Promise<{ success: boolean }> =>
    apiClient.post(`/misa/receipt/unmark-manual/${k(key)}`),

  searchAccountObjects: (
    search: string,
    limit = 20
  ): Promise<MisaAccountObject[]> =>
    apiClient.get(`/misa/account-objects`, {
      ...(search ? { search } : {}),
      limit,
    }),

  setCustomerAccountObject: (
    customerId: number,
    accountObjectId: string | null
  ): Promise<{ success: boolean }> =>
    apiClient.patch(`/misa/customers/${customerId}/account-object`, {
      accountObjectId,
    }),

  createAccountObject: (
    customerId: number
  ): Promise<{ success: boolean; message: string; accountObjectId?: string }> =>
    apiClient.post(`/misa/customers/${customerId}/create-account-object`),

  bankAccountMaps: (): Promise<BankAccountMapsResponse> =>
    apiClient.get(`/misa/bank-account-maps`),

  updateBankAccountMap: (
    id: number,
    body: { misaBankAccountId?: string | null; debitAccount?: string | null }
  ): Promise<unknown> => apiClient.patch(`/misa/bank-account-maps/${id}`, body),

  linkPosBankAccount: (
    posBankAccountId: number,
    mapId: number | null
  ): Promise<unknown> =>
    apiClient.patch(`/misa/pos-bank-accounts/${posBankAccountId}/map`, {
      mapId,
    }),

  syncMisaBankAccounts: (): Promise<{ success: boolean; count: number }> =>
    apiClient.post(`/misa/bank-accounts/sync`),
};
