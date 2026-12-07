import { apiClient } from "@/lib/config/api";

/** Nhắc khách đặt hàng (Báo cáo → CSKH): `/reports/cskh/reorder`. */
export type ReorderFilter = "due" | "reminded" | "open_order" | "control" | "all";
/** Sắp xếp danh sách (máy chủ sắp trước khi chia trang). */
export type ReorderSort = "late" | "run_out" | "consumption" | "items" | "last_purchase";
export type ReorderStatus = "due" | "not_due" | "lost" | "control" | "skip_open_order" | "skip_reminded";

/** Món khách sắp hết / đã hết hàng (ước tính theo tốc độ dùng từng món). */
export type ReorderProduct = {
  productId: number;
  code: string;
  name: string;
  unit: string | null;
  /** Số ngày khác nhau đã mua món trong 12 tháng. */
  times: number;
  lastPurchaseAt: string;
  daysSince: number;
  /** Khách dùng trung bình bao nhiêu (đơn vị cơ bản) / ngày. */
  perDay: number;
  /** Số lượng lần mua gần nhất. */
  lastQty: number;
  /** Lần mua gần nhất đủ dùng bao nhiêu ngày. */
  coverDays: number;
  /** Ngày dự kiến hết hàng (YYYY-MM-DD). */
  runOutAt: string;
  /** Còn bao nhiêu ngày là hết (âm = đã hết chừng ấy ngày). */
  daysLeft: number;
  ratio: number;
  /** Tiền hàng khách dùng / ngày theo giá niêm yết (null = món chưa có giá). */
  valuePerDay: number | null;
};

export type ReorderRow = {
  customerId: number;
  code: string | null;
  name: string;
  phone: string | null;
  branchName: string | null;
  salePicId: number | null;
  salePicName: string | null;
  status: ReorderStatus;
  cycleDays: number;
  purchaseDays: number;
  lastPurchaseAt: string;
  daysSince: number;
  ratio: number;
  openOrderCount: number;
  lastReminder: { sentAt: string; channel: string; userName: string | null } | null;
  /** Tiền hàng / ngày của các món cần nhắc (giá niêm yết); null = các món chưa có giá. */
  valuePerDay: number | null;
  /** Các món sắp hết / đã hết hàng, trễ nhất trước. */
  products: ReorderProduct[];
};

export type ReorderList = {
  date: string;
  total: number;
  page: number;
  pageSize: number;
  counts: Partial<Record<ReorderFilter, number>>;
  rows: ReorderRow[];
};

export type ReorderListQuery = {
  status?: ReorderFilter;
  salePicId?: number;
  branchId?: number;
  customerGroupId?: number;
  sort?: ReorderSort;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type GroupStat = {
  episodes: number;
  reordered: number;
  reorderRate: number | null;
  revenue: number;
  revenuePerCustomer: number | null;
  revenueMedian: number | null;
  pending: number;
};

export type ReorderMetrics = {
  from: string;
  to: string;
  overdue: { date: string; regulars: number; over15: number; lost: number; rate: number }[];
  reminders: { total: number; matured: number; converted: number; rate: number | null; windowDays: number };
  groups: { windowDays: number; treatment: GroupStat; reminded: GroupStat; control: GroupStat };
};

export type ReorderCustomerStatus = {
  date: string;
  regular: boolean;
  status: ReorderStatus | null;
  cycleDays: number | null;
  daysSince: number | null;
  lastPurchaseAt: string | null;
  openOrderCount: number;
  lastReminder: { sentAt: string; channel: string } | null;
  products: ReorderProduct[];
};

const base = "/reports/cskh/reorder";

export const customerReorderApi = {
  list: (q: ReorderListQuery): Promise<ReorderList> => apiClient.get(base, q),
  sales: (): Promise<{ id: number; name: string; customers: number }[]> => apiClient.get(`${base}/sales`),
  metrics: (q: { from: string; to: string; salePicId?: number }): Promise<ReorderMetrics> =>
    apiClient.get(`${base}/metrics`, q),
  customer: (id: number): Promise<ReorderCustomerStatus> => apiClient.get(`${base}/customers/${id}`),
  markReminded: (id: number, channel: "manual" | "salo" | "pos_chat" = "manual") =>
    apiClient.post(`${base}/customers/${id}/reminders`, { channel }),
};
