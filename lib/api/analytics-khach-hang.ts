import { apiClient } from "@/lib/config/api";
import type {
  AnalyticsMetric,
  CardValue,
  MetricRow,
  SalesScopeFilters,
} from "@/lib/api/analytics-reports";

// Báo cáo Phân tích › Khách Hàng (thay report Power BI "Báo Cáo Khách Hàng").
// Backend: /reports/analytics/khach-hang/*

/** Bộ lọc chung (giống các tab Kinh Doanh): phạm vi loại hàng + lọc sản phẩm, đều chọn nhiều. */
export interface KhFilters extends SalesScopeFilters {
  year: number;
  months?: number[];
  /** Phạm vi loại hàng của sổ bán hàng; bỏ trống = mọi loại hàng. */
  productTypes?: string[];
  brands?: string[];
  categories?: string[];
  /** Mã hàng. */
  productCodes?: string[];
}

export interface KhPeriod {
  from: string;
  to: string;
  months: number[];
  year: number;
}

export interface KhFilterOptions {
  years: number[];
  customerTypes: string[];
  customerGroups: { id: number; name: string }[];
  customerNames: string[];
  regions: string[];
  productGroups: string[];
  productTypes: string[];
  brands: string[];
  productPhases: string[];
  products: { code: string; name: string }[];
}

// ── Tất Cả ──────────────────────────────────────────────────────────────────
export type KhMonthRow = MetricRow & { m: number };

// ── VIP / Key Persale ───────────────────────────────────────────────────────
/** Ô của bảng tổng hợp (giá trị theo chỉ số đang chọn; null = không có số). */
export interface KhWeeklyCells {
  /** Kỳ này. */
  cur: number | null;
  /** Kỳ trước (cùng kỳ so sánh với 10 KH tăng / giảm). */
  prev: number | null;
  /** (kỳ này − kỳ trước) / kỳ trước; null khi kỳ trước không có số. */
  growth: number | null;
  /** Ngày mua gần nhất tới hết kỳ này (yyyy-mm-dd). */
  last: string | null;
  /** Cột xu hướng trong kỳ này: m:YYYY-MM (tháng) / w:N (tuần); thiếu khoá = không có số. */
  t: Record<string, number>;
}

export interface KhWeekly {
  period: KhPeriod | null;
  productFilter: boolean;
  metric: AnalyticsMetric;
  updatedAt: string;
  weekOptions: { wk: number; label: string }[];
  /** Kỳ này (kỳ lọc / tuần chọn) so với kỳ trước (kỳ so sánh của các thẻ / tuần trước). */
  compare: {
    label: string;
    previousLabel: string;
    from: string;
    to: string;
    prevFrom: string;
    prevTo: string;
  } | null;
  /** Đầu / cuối cột "+/− %" khi xem Doanh số. */
  increase: { name: string; value: number }[];
  decrease: { name: string; value: number }[];
  table: {
    months: { key: string; label: string }[];
    weeks: { key: string; label: string }[];
    total: KhWeeklyCells;
    rows: {
      /** Khoá dòng (VIP: mã gốc; Key: tên khách cha). */
      key: string;
      /** VIP: tên mã chính (gộp mã phụ); Key: tên khách cha. */
      name: string;
      /** Khách cha để tra người đại diện. */
      parent: string | null;
      cells: KhWeeklyCells;
      products: { code: string; name: string; cells: KhWeeklyCells }[];
    }[];
  } | null;
}

export type KhWeeklyFilters = KhFilters & {
  week?: number;
  metric?: AnalyticsMetric;
};

// ── Repeat Customer ─────────────────────────────────────────────────────────
export interface KhHeatmap {
  columns: (string | null)[];
  rows: {
    key: string | null;
    total: number | null;
    cells: Record<string, number | null>;
  }[];
  totals: Record<string, number | null>;
  grand: number | null;
}

export interface KhRepeatAction {
  parentName: string;
  saleRep: string;
  productCode: string;
  productName: string;
  qtyPrev: number;
  revPrev: number;
  rev3m: number;
  lastDate: string | null;
}

export interface KhRepeat {
  month: {
    year: number;
    month: number;
    from: string;
    to: string;
    prevFrom: string;
    prevTo: string;
  } | null;
  needMonth: boolean;
  productFilter: boolean;
  updatedAt: string;
  cards?: {
    retention: number | null;
    retentionDeltaPp: number | null;
    repeat: number;
    previousCustomers: number;
    repeatMoM: number | null;
    repeatShare: number | null;
    reacquired: number;
    care: number;
    careRevenue: number;
  };
  byCustomerType?: { key: string | null; rate: number | null }[];
  byTeam?: KhHeatmap;
  byRegion?: KhHeatmap;
  actions?: KhRepeatAction[];
}

// ── New Customer ────────────────────────────────────────────────────────────
/** Doanh thu thuần / giá vốn / lợi nhuận gộp (bỏ trống khi máy chủ chưa cập nhật bản có lợi nhuận). */
export interface KhProfit {
  netRevenue?: number;
  cost?: number;
  profit?: number;
  /** Lợi nhuận gộp / doanh thu thuần. */
  margin?: number | null;
}

export interface KhNewCustomers {
  period: KhPeriod | null;
  compareLabel?: string;
  compareRange?: { from: string; to: string; months?: number[] };
  updatedAt: string;
  cards: {
    newCustomers: CardValue;
    revenueNew: CardValue;
    netRevenue?: CardValue;
    profit?: CardValue;
    margin?: CardValue;
  } | null;
  byMonth: ({
    m: number;
    newCustomers: number;
    revenueNew: number;
    activeCustomers: number;
  } & KhProfit)[];
  /** Khách cha mua trong tháng: mới / quay lại (có mua tháng trước) / tái kích hoạt. */
  byMonthStatus?: {
    m: number;
    newCustomers: number;
    repeat: number;
    reacquired: number;
  }[];
  list: ({
    parentName: string | null;
    firstDate: string | null;
    customerType: string | null;
    region: string | null;
    orders: number;
    amount: number;
  } & KhProfit)[];
}

// ── Churn Customer ──────────────────────────────────────────────────────────
// ── Demand ──────────────────────────────────────────────────────────────────
// ── Cấu hình ────────────────────────────────────────────────────────────────
export type KhListKey =
  "key_persale" | "vip_layer2" | "demand_maycha" | "internal_customers";
export interface KhCustomerListRow {
  id: number;
  customerCode: string;
  customerName: string | null;
  inPos: boolean;
  note: string | null;
}
export interface KhSalePic {
  id: number;
  groupName: string;
  teamName: string | null;
  sortOrder: number;
}
export interface KhSaleRepRule {
  id: number;
  salePic: string;
  customerType: string | null;
  region: string | null;
  saleRep: string;
  priority: number;
}

const BASE = "/reports/analytics/khach-hang";
const CFG = `${BASE}/config`;

export const analyticsKhachHangApi = {
  getFilterOptions: (): Promise<KhFilterOptions> =>
    apiClient.get(`${BASE}/bo-loc`),
  getNewCustomers: (p: KhFilters): Promise<KhNewCustomers> =>
    apiClient.get(`${BASE}/khach-moi`, p),

  // Cấu hình
  listCustomerList: (listKey: KhListKey): Promise<KhCustomerListRow[]> =>
    apiClient.get(`${CFG}/customer-lists`, { listKey }),
  addCustomerList: (data: {
    listKey: KhListKey;
    customerCode: string;
    note?: string;
  }) => apiClient.post(`${CFG}/customer-lists`, data),
  deleteCustomerList: (id: number) =>
    apiClient.delete(`${CFG}/customer-lists/${id}`),
  listSalePics: (): Promise<KhSalePic[]> => apiClient.get(`${CFG}/sale-pics`),
  createSalePic: (data: Omit<KhSalePic, "id">) =>
    apiClient.post(`${CFG}/sale-pics`, data),
  updateSalePic: (id: number, data: Partial<Omit<KhSalePic, "id">>) =>
    apiClient.patch(`${CFG}/sale-pics/${id}`, data),
  deleteSalePic: (id: number) => apiClient.delete(`${CFG}/sale-pics/${id}`),
  listSaleRepRules: (): Promise<KhSaleRepRule[]> =>
    apiClient.get(`${CFG}/sale-rep-rules`),
  createSaleRepRule: (data: Omit<KhSaleRepRule, "id">) =>
    apiClient.post(`${CFG}/sale-rep-rules`, data),
  updateSaleRepRule: (id: number, data: Partial<Omit<KhSaleRepRule, "id">>) =>
    apiClient.patch(`${CFG}/sale-rep-rules/${id}`, data),
  deleteSaleRepRule: (id: number) =>
    apiClient.delete(`${CFG}/sale-rep-rules/${id}`),

  getRepeat: (p: KhFilters): Promise<KhRepeat> =>
    apiClient.get(`${BASE}/khach-quay-lai`, p),
  getWeekly: (kind: "vip" | "key", p: KhWeeklyFilters): Promise<KhWeekly> =>
    apiClient.get(`${BASE}/${kind === "vip" ? "vip" : "key-persale"}`, p),
};
