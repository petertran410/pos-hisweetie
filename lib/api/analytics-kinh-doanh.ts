import { apiClient } from "@/lib/config/api";
import type {
  AnalyticsBusinessFilters,
  AnalyticsMetric,
  DebtStatusFilter,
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
  /** Nguồn gốc hàng hoá (danh mục cấp 2). */
  origins?: string[];
  products: { code: string; name: string }[];
  parents: string[];
  customerTypes: string[];
  /** Nhóm khách buôn / chuỗi / lẻ (customer_groups) — ô chọn nhóm của Theo Dõi Nhóm Khách. */
  customerTypeGroups?: { id: number; name: string }[];
  /** Nhóm khách hàng đang dùng — bộ lọc Nhóm khách hàng. */
  customerGroups?: { id: number; name: string }[];
  /** Người bán trên hoá đơn — bộ lọc Người bán (code: phần trước @ của email). */
  sellers?: { id: number; name: string; code: string | null }[];
  specialGroups: string[];
  demandCustomers: { code: string; name: string }[];
  /** Người đại diện (đại lý ĐLCL Lermao) — bộ lọc Người đại diện. */
  representatives?: string[];
  /** Khách cha → người đại diện (nhiều người nối dấu phẩy) — cột của các bảng theo khách cha. */
  parentReps?: Record<string, string>;
}

/** 1 khách (tài khoản chính + phụ) của ô lọc Khách hàng. */
export interface KdCustomerOption {
  id: number;
  code: string;
  name: string;
}
export interface KdCustomerOptions {
  /** Số khách khớp; rows chỉ có các khách đầu danh sách. */
  total: number;
  rows: KdCustomerOption[];
}

export interface DateRange {
  from: string;
  to: string;
}

// ── Công nợ + khách key (dải dưới thanh lọc mọi trang) ──────────────────────
export interface KdDebtSummary {
  updatedAt: string;
  /** Σ công nợ hiện tại (đã trừ khách trả trước) = cộng cột Công nợ của bảng chi tiết. */
  total: number;
  owingCustomers: number;
  prepaid: number;
  /** Cần thanh toán ngay: hoá đơn tới hạn / quá hạn hoặc phần vượt hạn mức. */
  required: number;
  overdue: number;
  overLimit: number;
  overdueCustomers: number;
  due: number;
  dueCustomers: number;
  /** Nợ của khách chưa đặt hạn nợ (không tính được quá hạn). */
  noTerm: number;
  noTermCustomers: number;
}

/** 1 khách: gộp tài khoản chính + phụ cùng mã gốc. */
export interface KdDebtRow {
  base: string;
  name: string;
  groups: string | null;
  debt: number;
  required: number;
  /** Quá hạn / đến hạn theo hoá đơn (khách nợ theo ngày). */
  overdue: number;
  due: number;
  /** Vượt hạn mức (khách nợ theo hạn mức). */
  overLimit: number;
  maxDaysOverdue: number;
  status: DebtStatusFilter | null;
  policy: {
    ruleType: string;
    creditLimit: number | null;
    termDays: number | null;
    scheduleDays: number[] | null;
  } | null;
  salePic: string | null;
  lastPayment: { date: string; amount: number } | null;
}

export type KdKeyCustomers =
  | { period: null }
  | {
      period: DateRange;
      compareLabel: string | null;
      updatedAt: string;
      /** Khách key (khách cha) có mua trong kỳ / kỳ trước / tổng khách key. */
      bought: number;
      previous: number;
      growth: number | null;
      total: number;
    };

// ── BC Định Kì (báo cáo cho sếp) ─────────────────────────────────────────────
/** Loại kỳ: tuần (Thứ 2 – CN) / tháng / quý / năm chứa ngày mốc. */
export type DkUnit = "week" | "month" | "quarter" | "year";

export interface DkFilters extends KdFilters {
  unit: DkUnit;
}

/** Kỳ này / kỳ trước (cùng số ngày đã qua; kỳ trọn → trọn kỳ) / cùng kỳ năm trước. */
export interface DkPeriod {
  current: DateRange;
  previous: DateRange;
  lastYear: DateRange;
  full: DateRange;
  elapsedDays: number;
  totalDays: number;
}

export interface DkTriple {
  current: number;
  previous: number;
  lastYear: number;
}

/** Kế hoạch chia theo số ngày: tới hôm nay (tiến độ) và cả kỳ; null = chưa có chỉ tiêu. */
export interface DkPlan {
  planToDate: number | null;
  planFull: number | null;
}

export interface DkRow extends DkTriple {
  key: string | null;
  orders: number;
}

export interface DkMover {
  key: string;
  name?: string | null;
  current: number;
  previous: number;
  delta: number;
}

export interface DkSales {
  unit: DkUnit;
  today: string;
  updatedAt: string;
  period: DkPeriod;
  cards: {
    sales: DkTriple & DkPlan;
    netRevenue: DkTriple;
    orders: DkTriple;
    aov: DkTriple;
    customers: DkTriple;
    newCustomers: DkTriple;
  };
  trend: { key: string; label: string; current: number; lastYear: number }[];
  teams: (DkRow & DkPlan & { newCustomers: number })[];
  channels: DkRow[];
  regions: DkRow[];
  groups: (DkRow & DkPlan)[];
  brands: DkRow[];
  customersUp: DkMover[];
  customersDown: DkMover[];
  productsUp: DkMover[];
  productsDown: DkMover[];
  /** 30 khách cha mua nhiều nhất kỳ trước (tìm khách lớn giảm mạnh). */
  prevTopCustomers: { key: string; current: number; previous: number }[];
}

export interface DkPl {
  netRevenue: number;
  cost: number;
  grossProfit: number;
  margin: number | null;
}

export interface DkProfit {
  unit: DkUnit;
  today: string;
  current: DkPl;
  previous: DkPl;
  lastYear: DkPl;
  teams: { key: string | null; current: DkPl; previous: DkPl }[];
}

// ── BC Định Kì › Tài chính (mỗi phần một quyền báo cáo gốc) ─────────────────
export interface DkCashBook {
  opening: number;
  receipts: number;
  payments: number;
  closing: number;
}

/** Tiền: sổ quỹ (như trang Sổ quỹ) + quỹ tiền mặt nội bộ — quyền reports:financial. */
export interface DkCash {
  unit: DkUnit;
  today: string;
  updatedAt: string;
  book: {
    current: DkCashBook;
    previous: DkCashBook;
    lastYear: DkCashBook;
    byMethod: {
      key: "cash" | "transfer" | "ewallet";
      receipts: number;
      payments: number;
    }[];
    receiptGroups: { key: string; current: number; previous: number }[];
    paymentGroups: { key: string; current: number; previous: number }[];
  };
  funds: {
    key: string;
    label: string;
    opening: number;
    receipts: number;
    payments: number;
    transfers: number;
    closing: number;
  }[];
  trend: { key: string; label: string; receipts: number; payments: number }[];
}

export interface DkReceivablePeriod {
  opening: number;
  sales: number;
  collected: number;
  refunded: number;
  returns: number;
  closing: number;
  /** Số ngày thu tiền bình quân. */
  dso: number | null;
}

/** Công nợ phải thu khách — quyền reports:customer_debt. */
export interface DkReceivables {
  unit: DkUnit;
  today: string;
  updatedAt: string;
  current: DkReceivablePeriod;
  previous: DkReceivablePeriod;
  lastYear: DkReceivablePeriod;
  trend: { key: string; label: string; closing: number }[];
  top: { key: string; name: string | null; debt: number }[];
  storedTotal: number;
}

export interface DkPayablePeriod {
  opening: number;
  purchases: number;
  production: number;
  fx: number;
  refundsReceived: number;
  paid: number;
  returns: number;
  closing: number;
  /** Số ngày trả tiền bình quân. */
  dpo: number | null;
}

/** Công nợ phải trả NCC + nhà sản xuất — quyền reports:supplier_debt. */
export interface DkPayables {
  unit: DkUnit;
  today: string;
  updatedAt: string;
  current: DkPayablePeriod;
  previous: DkPayablePeriod;
  lastYear: DkPayablePeriod;
  trend: { key: string; label: string; closing: number }[];
  top: { key: string; name: string | null; debt: number }[];
  storedTotal: number;
}

// ── BC Định Kì › Tài chính › Lãi thuần (backend: getFinance, quyền Quản Trị) ──
export type DkExpenseGroupKey =
  | "discount"
  | "import"
  | "selling"
  | "staff"
  | "admin"
  | "writeoff"
  | "excluded";

export interface DkFinancePl {
  /** Doanh thu thuần (sổ bán hàng). */
  netRevenue: number;
  /** Chiết khấu KH trả sau (đơn Lark "Chi phí chiết khấu bán hàng"). */
  customerDiscount: number;
  /** Doanh thu thuần sau chiết khấu. */
  revenue: number;
  /** Giá vốn lúc bán. */
  cost: number;
  grossProfit: number;
  grossMargin: number | null;
  /** Thu phí giao hàng (cộng vào lãi). */
  shipping: number;
  importCost: number;
  sellingCost: number;
  staffCost: number;
  adminCost: number;
  writeoffCost: number;
  unmappedCost: number;
  expense: number;
  netProfit: number;
  netMargin: number | null;
  /** Tiền đã chi nhưng không tính vào lãi lỗ (trả NCC, TSCĐ, tạm ứng, hoàn tiền KH). */
  excluded: number;
  /** Kỳ cắt ngang ngày lên POS → chỉ tính từ startDate. */
  partial: boolean;
}

export interface DkFinance {
  unit: string;
  today: string;
  /** Ngày lên POS: trước ngày này không có sổ chi phí đầy đủ. */
  startDate: string;
  groups: { key: DkExpenseGroupKey; label: string }[];
  /** null = kỳ nằm hẳn trước ngày lên POS. */
  current: DkFinancePl | null;
  previous: DkFinancePl | null;
  lastYear: DkFinancePl | null;
  items: {
    item: string;
    group: DkExpenseGroupKey | "unmapped";
    current: number;
    previous: number | null;
    lastYear: number | null;
    nInternal: number;
    nLark: number;
    nStock: number;
  }[];
  trend: {
    key: string;
    label: string;
    revenue: number | null;
    grossProfit: number | null;
    expense: number | null;
    netProfit: number | null;
  }[];
  /** Phiếu chi nội bộ đang chờ duyệt trong kỳ (chưa trừ vào lãi). */
  pending: { count: number; amount: number };
}

// ── BC Định Kì › Kho (mỗi phần một quyền báo cáo gốc) ──────────────────────
export interface DkStockRules {
  deadDays: number;
  overstockDays: number;
  salesWindowDays: number;
  lowCoverDays: number;
}

export interface DkStockPeriod {
  /** null = không có số tồn (trước ngày có ảnh chụp tồn). */
  opening: number | null;
  closing: number | null;
  /** Giá vốn xuất bán trong kỳ (thẻ kho). */
  cogs: number;
  /** Số ngày tồn kho. */
  dio: number | null;
}

export interface DkStockMove {
  inQty: number;
  outQty: number;
  inValue: number;
  outValue: number;
}

export interface DkStockItem {
  key: string;
  name: string | null;
  qty: number;
  value: number;
  sold: number;
  coverDays: number | null;
}

/** Tồn kho & xuất nhập — quyền reports:product_inoutstock. */
export interface DkStock {
  unit: DkUnit;
  today: string;
  updatedAt: string;
  snapshotStart: string;
  rules: DkStockRules;
  current: DkStockPeriod;
  previous: DkStockPeriod;
  lastYear: DkStockPeriod;
  trend: { key: string; label: string; value: number | null }[];
  branches: { key: string; current: number; previous: number | null }[];
  productTypes: { key: string; value: number }[];
  categories: { key: string; value: number }[];
  movements: {
    key: string;
    label: string;
    current: DkStockMove;
    previous: DkStockMove;
    lastYear: DkStockMove;
  }[];
  slow: {
    asOf: string;
    stockValue: number;
    dead: { count: number; value: number; top: DkStockItem[] };
    overstock: { count: number; value: number; top: DkStockItem[] };
  } | null;
}

export interface DkLossPeriod {
  shortage: number;
  surplus: number;
  audits: number;
  destroyed: number;
  destructions: number;
  /** Hao hụt = kiểm kho thiếu + hàng huỷ. */
  loss: number;
}

/** Hao hụt — quyền reports:product_damage. */
export interface DkLosses {
  unit: DkUnit;
  today: string;
  updatedAt: string;
  current: DkLossPeriod;
  previous: DkLossPeriod;
  lastYear: DkLossPeriod;
  trend: { key: string; label: string; shortage: number; destroyed: number }[];
  topShortage: {
    key: string;
    name: string | null;
    qty: number;
    value: number;
  }[];
}

export interface DkCoverItem {
  key: string;
  name: string | null;
  stock: number;
  dailySales: number;
  coverDays: number | null;
}

/** Cảnh báo kho — quyền reports:analytics_purchasing. */
export interface DkStockAlerts {
  unit: DkUnit;
  today: string;
  updatedAt: string;
  rules: DkStockRules;
  damaged: { qty: number; value: number; sku: number };
  nearExpiry: { qty: number; value: number; sku: number };
  promo: { qty: number; value: number; sku: number };
  newDamaged: {
    current: { qty: number; value: number };
    previous: { qty: number; value: number };
    lastYear: { qty: number; value: number };
  };
  inTransit: { count: number; value: number };
  outOfStock: { count: number; top: DkCoverItem[] };
  lowStock: { count: number; top: DkCoverItem[] };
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

/** 1 khách VIP Cty trong 10 KH VIP tăng / giảm mua (mục Chi Tiết). */
export interface KdVipChange {
  /** Mã gốc. */
  key: string;
  /** Tên tài khoản chính. */
  name: string;
  /** Khách cha của tài khoản chính (tra người đại diện). */
  parent: string | null;
  current: number;
  previous: number;
  growth: number | null;
}

export interface CustomerSectionData {
  section: CustomerSection;
  updatedAt: string;
  period: { from: string; to: string } | null;
  metric?: AnalyticsMetric;
  // overview
  compareLabel?: string;
  /** months: các tháng của kỳ so sánh (tháng rời → kỳ so sánh cũng rời). */
  compareRange?: DateRange & { months?: number[] };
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
  // detail: 10 KH key — kỳ đang lọc so với kỳ so sánh của các thẻ "Tất Cả"
  compare?: { label: string; previousLabel: string } | null;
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
  /** 10 KH VIP Cty (gộp mã chính + mã phụ) — cùng kỳ với 10 KH key. */
  vip?: {
    increase: KdVipChange[];
    decrease: KdVipChange[];
  };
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
  /** Tìm khách để chọn đích danh (tên / mã / SĐT); customerIds: lấy tên các khách đang chọn. */
  searchCustomers: (p: {
    search?: string;
    keyCustomer?: KdFilters["keyCustomer"];
    customerIds?: number[];
  }): Promise<KdCustomerOptions> => apiClient.get(`${BASE}/tim-khach`, p),
  /** Công nợ theo bộ lọc khách của trang — quyền reports:customer_debt. */
  debtSummary: (f: KdFilters): Promise<KdDebtSummary> =>
    apiClient.get(`${BASE}/cong-no`, f),
  debtRows: (f: KdFilters): Promise<{ updatedAt: string; rows: KdDebtRow[] }> =>
    apiClient.get(`${BASE}/cong-no/chi-tiet`, f),
  keyCustomers: (f: KdFilters): Promise<KdKeyCustomers> =>
    apiClient.get(`${BASE}/khach-key`, f),
  periodicKeyCustomers: (f: DkFilters): Promise<KdKeyCustomers> =>
    apiClient.get(`${BASE}/bc-dinh-ki/khach-key`, f),
  periodicSales: (f: DkFilters): Promise<DkSales> =>
    apiClient.get(`${BASE}/bc-dinh-ki/kinh-doanh`, f),
  /** Giá vốn / lợi nhuận gộp — cần quyền reports:analytics_management. */
  periodicProfit: (f: DkFilters): Promise<DkProfit> =>
    apiClient.get(`${BASE}/bc-dinh-ki/loi-nhuan`, f),
  /** Tài chính › Lãi thuần — quyền reports:analytics_management. */
  periodicFinance: (f: DkFilters): Promise<DkFinance> =>
    apiClient.get(`${BASE}/bc-dinh-ki/tai-chinh`, f),
  /** Kho › Tồn kho & xuất nhập — quyền reports:product_inoutstock. */
  periodicStock: (f: DkFilters): Promise<DkStock> =>
    apiClient.get(`${BASE}/bc-dinh-ki/kho/ton`, f),
  /** Kho › Hao hụt — quyền reports:product_damage. */
  periodicStockLosses: (f: DkFilters): Promise<DkLosses> =>
    apiClient.get(`${BASE}/bc-dinh-ki/kho/hao-hut`, f),
  /** Kho › Cảnh báo — quyền reports:analytics_purchasing. */
  periodicStockAlerts: (f: DkFilters): Promise<DkStockAlerts> =>
    apiClient.get(`${BASE}/bc-dinh-ki/kho/canh-bao`, f),
  /** Tài chính › Tiền — quyền reports:financial. */
  periodicCash: (f: DkFilters): Promise<DkCash> =>
    apiClient.get(`${BASE}/bc-dinh-ki/tai-chinh/tien`, f),
  /** Tài chính › Công nợ phải thu — quyền reports:customer_debt. */
  periodicReceivables: (f: DkFilters): Promise<DkReceivables> =>
    apiClient.get(`${BASE}/bc-dinh-ki/tai-chinh/phai-thu`, f),
  /** Tài chính › Công nợ phải trả — quyền reports:supplier_debt. */
  periodicPayables: (f: DkFilters): Promise<DkPayables> =>
    apiClient.get(`${BASE}/bc-dinh-ki/tai-chinh/phai-tra`, f),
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
