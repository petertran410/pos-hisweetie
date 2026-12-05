import { apiClient } from "@/lib/config/api";
import type {
  AnalyticsBusinessFilters,
  AnalyticsMetric,
} from "@/lib/api/analytics-reports";

// Phân tích › Kinh Doanh — các trang BC Định Kì, Khách Hàng, Sản Phẩm, Đối Thủ.
// Backend: /reports/analytics/kinh-doanh/*

const BASE = "/reports/analytics/kinh-doanh";

export type KdScope =
  "all" | "keyLermao" | "vip" | "lermaoPh" | "toppingLermao";

export interface KdFilters extends AnalyticsBusinessFilters {
  metric?: AnalyticsMetric;
  scope?: KdScope;
  customerType?: string;
  productType?: string;
  brand?: string;
  category?: string;
  productCode?: string;
  /** Chọn nhiều (Kinh Doanh › Khách Hàng): thương hiệu / danh mục / mã hàng. */
  brands?: string[];
  categories?: string[];
  productCodes?: string[];
  /** Người đại diện (đại lý ĐLCL Lermao); KD_NO_REP = khách chưa có người đại diện. */
  representatives?: string[];
  specialGroup?: string;
  /** Ngày mốc thay cho "hôm nay" (BC Định Kì): xem lại tuần / tháng cũ. */
  refDate?: string;
}

/** Giá trị "(Chưa có người đại diện)" của bộ lọc Người đại diện (khớp backend). */
export const KD_NO_REP = "__none__";
export const KD_NO_REP_LABEL = "(Chưa có người đại diện)";

export interface KdOptions {
  productTypes: string[];
  brands: string[];
  categories: string[];
  products: { code: string; name: string }[];
  parents: string[];
  customerTypes: string[];
  /** Nhóm khách buôn / chuỗi / lẻ (customer_groups) — ô chọn nhóm của Theo Dõi Nhóm Khách. */
  customerTypeGroups?: { id: number; name: string }[];
  specialGroups: string[];
  demandCustomers: { code: string; name: string }[];
  /** Người đại diện (đại lý ĐLCL Lermao) — bộ lọc Người đại diện. */
  representatives?: string[];
  /** Khách cha → người đại diện (nhiều người nối dấu phẩy) — cột của các bảng theo khách cha. */
  parentReps?: Record<string, string>;
}

export interface DateRange {
  from: string;
  to: string;
}

// ── BC Định Kì ──────────────────────────────────────────────────────────────
export interface WeekCompareRow {
  key: string | null;
  thisWeek: number;
  lastWeek: number;
  plan?: number | null;
  rateThisWeek?: number | null;
  rateLastWeek?: number | null;
}

export interface PeriodicDetail {
  today: string;
  ranges: {
    thisWeek: DateRange;
    lastWeek: DateRange;
    thisMonth: DateRange;
    lastMonth: DateRange;
  };
  updatedAt: string;
  debt: {
    value: number;
    revenue: number;
    plan: number | null;
    rate: number | null;
  };
  o1: WeekCompareRow[];
  o2: WeekCompareRow[];
  staff: WeekCompareRow[];
  central: WeekCompareRow[];
  totals: { thisWeek: number; lastWeek: number };
  weekly: {
    columns: { key: string; label: string }[];
    rows: { group: string; values: Record<string, number> }[];
    total: Record<string, number>;
  };
}

export type DashboardView = "week" | "lastWeek" | "month";

export interface PeriodicDashboard {
  view: DashboardView;
  today: string;
  current: DateRange;
  previous: DateRange;
  updatedAt: string;
  finance: {
    revenue: { current: number; previous: number; growth: number | null };
    orders: { current: number; previous: number; growth: number | null };
    kpi: { actual: number; target: number | null; rate: number | null };
    central: { current: number; previous: number };
  };
  groups: {
    key: string;
    actual: number;
    previous: number;
    plan: number | null;
    rate: number | null;
    growth: number | null;
  }[];
  visual: {
    key: string;
    actual: number;
    previous: number;
    share: number | null;
    growth: number | null;
  }[];
  debt: { total: number; over30: number };
  customers: {
    newCurrent: number;
    newPrevious: number;
    newAmountCurrent: number;
    newAmountPrevious: number;
  };
  teams: {
    team: string;
    revenue: number;
    orders: number;
    newCustomers: number;
    target: number | null;
    rate: number | null;
  }[];
  topLermao: { name: string; quantity: number; amount: number }[];
  topPhuongHoang: { name: string; quantity: number; amount: number }[];
}

export interface PeriodicRegion {
  today: string;
  month: DateRange;
  updatedAt: string;
  totalCurrent: number;
  regions: {
    region: string;
    current: number;
    previous: number;
    share: number | null;
    growth: number | null;
    activeCustomers: number;
    newCustomers: number;
    orders: number;
    aov: number | null;
    customerTypes: { le: number; buon: number; chuoi: number };
    topBrand: { name: string; amount: number; quantity: number }[];
    topTrade: { name: string; amount: number; quantity: number }[];
  }[];
}

// ── Pivot chung (matrix) ────────────────────────────────────────────────────
export type PivotDim =
  | "region"
  | "province"
  | "parent_name"
  | "customer_name"
  | "customer_type"
  | "sale_admin_pic"
  | "team"
  | "seller"
  | "product_name"
  | "product_type"
  | "brand"
  | "category"
  | "group2026"
  | "visual_group";

export interface PivotParams {
  rows: PivotDim[];
  path?: string[];
  cols?: "month" | "week" | "none";
  growth?: "mom" | "wow" | "none";
  detail?: boolean;
}

/** v[k] = [doanh số, số đơn, sản lượng, số khách]; g[k] = tăng trưởng. */
export interface PivotCells {
  v: Record<string, [number, number, number, number]>;
  g: Record<string, number | null>;
}

export interface PivotResult {
  dim: string;
  metric: AnalyticsMetric;
  columns: { key: string; label: string }[];
  rows: (PivotCells & { key: string | null })[];
  total: PivotCells | null;
}

// ── Khách Hàng ──────────────────────────────────────────────────────────────
export type CustomerSection =
  | "overview"
  | "region"
  | "detail"
  | "repeat"
  | "churn"
  | "demand"
  | "accounts"
  | "lermao"
  | "mutLermao"
  | "boduo"
  | "phuongHoang";

export interface GrowthCard {
  current: number | null;
  previous: number | null;
  growth: number | null;
}
export interface KeyValue {
  key: string | null;
  value: number;
}
/**
 * 1 tài khoản của mục Theo Dõi Nhóm Khách: khách trong nhóm đang chọn + tài khoản cùng mã gốc
 * (KH005032 ↔ KH005032.1), các tài khoản cùng mã gốc nằm liền nhau.
 */
export interface AccountRow {
  code: string;
  name: string;
  /** Người đại diện (đại lý ĐLCL Lermao có mẫu mã khớp mã khách); null = không có. */
  representative: string | null;
  /** Mã gốc (bỏ đuôi ".số" của tài khoản phụ). */
  base: string;
  /** false: tài khoản cùng mã gốc nằm ngoài nhóm khách. */
  inGroup: boolean;
  amount: number;
  invoiceDiscount: number;
  returnAmount: number;
  /** Tiền hàng − giảm giá hóa đơn − tiền hàng trả. */
  netRevenue: number;
  /** Giá vốn hàng bán sau trả. */
  cost: number;
  profit: number;
  margin: number | null;
  /** Công nợ hiện tại của riêng tài khoản. */
  debt: number;
  /** Công nợ chung = cộng mọi tài khoản cùng mã gốc. */
  familyDebt: number;
  /** Doanh thu thuần chung: cộng mọi tài khoản cùng mã gốc. */
  familyNetRevenue: number;
  /** Tổng tiền hàng chung: cộng mọi tài khoản cùng mã gốc. */
  familyAmount: number;
}

export interface CustomerSectionData {
  section: CustomerSection;
  updatedAt: string;
  period: { from: string; to: string } | null;
  metric?: AnalyticsMetric;
  // overview
  compareLabel?: string;
  compareRange?: DateRange;
  cards?: Record<
    | "revenue"
    | "newCustomers"
    | "keyPerSale"
    | "activeCustomers"
    | "vip"
    | "arpc"
    | "aov"
    | "newRevenue",
    GrowthCard
  >;
  trend?: {
    key: string;
    label: string;
    current?: number;
    previous?: number;
    value?: number;
  }[];
  waterfall?: {
    month: number;
    value: number;
    previous: number;
    growth: number | null;
  }[];
  byCustomerTypeMonth?: { month: number; key: string | null; value: number }[];
  byProductTypeMonth?: { month: number; key: string | null; value: number }[];
  topCustomers?: KeyValue[];
  byRegion?: KeyValue[];
  byCategory?: KeyValue[];
  byProvince?: KeyValue[];
  byCustomerType?: {
    key: string | null;
    quantity: number;
    orders: number;
    revenue: number;
    aov: number | null;
    aoc: number | null;
    arpc: number | null;
    newCustomers: number;
  }[];
  // region
  axisKeys?: { key: string; label: string }[];
  table?: {
    key: string | null;
    revenue: number;
    activeCustomers: number;
    aov: number | null;
    newCustomers: number;
  }[];
  /** Loại khách × vùng (+ byProvince ở trên): 2 khối chuyển từ Quản Trị › Khách Hàng. */
  byTypeRegion?: {
    customerType: string | null;
    region: string | null;
    value: number;
  }[];
  // detail (WoW)
  week?: (DateRange & { label: string; previous: DateRange }) | null;
  increase?: {
    key: string | null;
    current: number;
    previous: number;
    growth: number | null;
  }[];
  decrease?: {
    key: string | null;
    current: number;
    previous: number;
    growth: number | null;
  }[];
  // repeat
  months?: (string | number)[];
  byGroup?: { key: string; rate: number | null }[];
  byGroupRegion?: {
    group: string | null;
    region: string | null;
    rate: number | null;
  }[];
  picByTeamRegion?: {
    team: string | null;
    region: string | null;
    value: number;
  }[];
  pivot?: RepeatPivotRow[];
  customers?: {
    code: string;
    name: string;
    /** Người đại diện (đại lý ĐLCL Lermao); null = chưa có. */
    representative?: string | null;
    parentName: string | null;
    group: string;
    province: string | null;
    lastOrder: string | null;
    ytd: number | null;
    lastMonth: number | null;
    currentMonth: number | null;
    mom: number | null;
  }[];
  customerCount?: number;
  // demand
  unit?: "base" | "bulk";
  rows?: {
    code: string;
    name: string;
    demand: Record<string, number>;
    actual: Record<string, number>;
  }[];
  /** Dòng Tổng của bảng Demand (theo tháng). */
  total?: {
    demand: Record<string, number>;
    actual: Record<string, number>;
  };
  // accounts (Theo Dõi Nhóm Khách) — null: chưa chọn nhóm khách
  accounts?: AccountRow[] | null;
}

export interface RepeatCell {
  revenue: number;
  orders: number;
  active: number;
  newCustomers: number;
  picTotal: number;
  rate: number | null;
}
export interface RepeatPivotRow {
  key: string | null;
  cells: Record<string, RepeatCell>;
  total: RepeatCell;
  children?: {
    key: string | null;
    cells: Record<string, RepeatCell>;
    total: RepeatCell;
  }[];
}

export interface ChurnData {
  period: DateRange | null;
  today: string;
  group: string;
  metric: AnalyticsMetric;
  customerCount: number;
  customers: {
    code: string | null;
    name: string | null;
    /** Người đại diện (đại lý ĐLCL Lermao); null = chưa có. */
    representative?: string | null;
    lastOrder: string | null;
    churnDays: number | null;
    value: number;
    products: { name: string | null; value: number }[];
  }[];
  bySalePic: { key: string; value: number }[];
}

// ── Sản Phẩm ────────────────────────────────────────────────────────────────
export interface ProductPageData {
  period: (DateRange & { months: number[] }) | null;
  updatedAt: string;
  metric: AnalyticsMetric;
  lermaoPhTotal: number;
  /** % kế hoạch: doanh số kỳ / tổng chỉ tiêu doanh số (KPI Sale) các tháng trong kỳ. */
  target?: { revenue: number; plan: number | null; rate: number | null };
  /** Top 10 bán chạy (hàng thương hiệu + thương mại) theo chỉ số đang chọn. */
  top10?: { code: string | null; name: string | null; value: number }[];
  byBrand: SeriesSet;
  byCategory: SeriesSet;
  waterfall: {
    month: number;
    value: number;
    previous: number;
    growth: number | null;
  }[];
}
export interface SeriesSet {
  keys: (string | null)[];
  points: { key: string | null; month: number; value: number }[];
}
export interface InventoryData {
  branches: string[];
  rows: { product: string; values: Record<string, number[]> }[];
}

// ── Đối Thủ ─────────────────────────────────────────────────────────────────
export interface PlanCell {
  actual: number;
  plan: number | null;
  rate: number | null;
}
export interface NewCustomerCell {
  revenue: number;
  orders: number;
  customers: number;
}
export interface CompetitorData {
  period: (DateRange & { months: number[] }) | null;
  updatedAt: string;
  debt: {
    value: number;
    revenue: number;
    plan: number | null;
    rate: number | null;
  };
  brandCompare: {
    lermao: BrandSide;
    boduo: BrandSide;
    topLermao: { name: string | null; amount: number; quantity: number }[];
    topBoduo: { name: string | null; amount: number; quantity: number }[];
    flavors: { flavor: string; lermao: number; boduo: number }[];
  };
  teams: string[];
  staffMonth: { key: string; label: string; cells: Record<string, PlanCell> }[];
  staffWeek: { key: string; label: string; cells: Record<string, PlanCell> }[];
  weeks: { key: string; label: string }[];
  groupWeek: { key: string | null; cells: Record<string, PlanCell> }[];
  newTeams: string[];
  newCustomers: {
    key: string;
    cells: Record<string, NewCustomerCell>;
    weeks: {
      key: string;
      label: string;
      cells: Record<string, NewCustomerCell>;
    }[];
  }[];
  newCustomerList: {
    team: string | null;
    code: string | null;
    name: string | null;
    month: string | null;
    lastDate: string | null;
    orders: number;
    revenue: number;
  }[];
}
export interface BrandSide {
  revenue: number;
  quantity: number;
  orders: number;
  customers: number;
}

// ── Cấu hình ────────────────────────────────────────────────────────────────
export interface KdVisualTarget {
  id: number;
  visualProductGroup: string;
  year: number;
  month: number;
  kpiValue: number;
}
export interface KdJamFlavor {
  id: number;
  productCode: string;
  productName: string | null;
  brand: string;
  jamFlavor: string;
}

const CFG = `${BASE}/config`;

export const analyticsKdConfigApi = {
  listVisualTargets: (year?: number): Promise<KdVisualTarget[]> =>
    apiClient.get(`${CFG}/visual-targets`, { year }),
  upsertVisualTarget: (d: Omit<KdVisualTarget, "id">) =>
    apiClient.post(`${CFG}/visual-targets`, d),
  updateVisualTarget: (id: number, kpiValue: number) =>
    apiClient.patch(`${CFG}/visual-targets/${id}`, { kpiValue }),
  deleteVisualTarget: (id: number) =>
    apiClient.delete(`${CFG}/visual-targets/${id}`),
  listJamFlavors: (): Promise<KdJamFlavor[]> =>
    apiClient.get(`${CFG}/jam-flavors`),
  createJamFlavor: (d: {
    productCode: string;
    brand: string;
    jamFlavor: string;
  }) => apiClient.post(`${CFG}/jam-flavors`, d),
  updateJamFlavor: (id: number, d: { brand?: string; jamFlavor?: string }) =>
    apiClient.patch(`${CFG}/jam-flavors/${id}`, d),
  deleteJamFlavor: (id: number) => apiClient.delete(`${CFG}/jam-flavors/${id}`),
};

export const analyticsKdApi = {
  options: (): Promise<KdOptions> => apiClient.get(`${BASE}/options`),
  periodicDetail: (f: KdFilters): Promise<PeriodicDetail> =>
    apiClient.get(`${BASE}/bc-dinh-ki`, f),
  periodicDashboard: (
    f: KdFilters,
    view: DashboardView,
  ): Promise<PeriodicDashboard> =>
    apiClient.get(`${BASE}/bc-dinh-ki/dashboard`, { ...f, view }),
  periodicRegion: (f: KdFilters): Promise<PeriodicRegion> =>
    apiClient.get(`${BASE}/bc-dinh-ki/vung`, f),
  pivot: (f: KdFilters, p: PivotParams): Promise<PivotResult> =>
    apiClient.get(`${BASE}/pivot`, { ...f, ...p }),
  customer: (
    f: KdFilters,
    section: CustomerSection,
    extra?: { unit?: "base" | "bulk"; demandCustomer?: string },
  ): Promise<CustomerSectionData> =>
    apiClient.get(`${BASE}/khach-hang`, { ...f, ...extra, section }),
  churn: (f: KdFilters, churnGroup: string): Promise<ChurnData> =>
    apiClient.get(`${BASE}/khach-hang/churn`, { ...f, churnGroup }),
  product: (f: KdFilters): Promise<ProductPageData> =>
    apiClient.get(`${BASE}/san-pham`, f),
  inventory: (f: KdFilters): Promise<InventoryData> =>
    apiClient.get(`${BASE}/san-pham/ton-kho`, f),
  competitor: (f: KdFilters): Promise<CompetitorData> =>
    apiClient.get(`${BASE}/doi-thu`, f),
};
