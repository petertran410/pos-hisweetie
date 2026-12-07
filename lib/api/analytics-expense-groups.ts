import { apiClient } from "@/lib/config/api";

/** Nhóm chi phí của báo cáo Lãi thuần (BC Định Kì › Tài chính). */
export type ExpenseGroupKey =
  | "discount"
  | "import"
  | "selling"
  | "staff"
  | "admin"
  | "writeoff"
  | "excluded";
/** "unmapped": khoản mục chưa khớp luật mặc định và chưa được xếp nhóm (vẫn trừ vào lãi). */
export type ExpenseGroupOrUnmapped = ExpenseGroupKey | "unmapped";

export interface ExpenseGroupItem {
  item: string;
  /** Số phiếu từ ngày lên POS: phiếu chi nội bộ / đơn Lark PHIẾU CHI / phiếu hủy + xuất dùng. */
  nInternal: number;
  nLark: number;
  nStock: number;
  group: ExpenseGroupOrUnmapped;
  defaultGroup: ExpenseGroupOrUnmapped;
  /** Đã xếp nhóm khác nhóm mặc định ở Cấu hình. */
  overridden: boolean;
}

export interface ExpenseGroupList {
  groups: { key: ExpenseGroupKey; label: string }[];
  items: ExpenseGroupItem[];
}

const BASE = "/reports/analytics/kinh-doanh/config/expense-groups";

export const expenseGroupApi = {
  list: (): Promise<ExpenseGroupList> => apiClient.get(BASE),
  /** group = null → trả về nhóm mặc định. */
  set: (d: { item: string; group: ExpenseGroupKey | null }) =>
    apiClient.put(BASE, d),
};
