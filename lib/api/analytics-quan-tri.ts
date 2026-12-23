import { apiClient } from "@/lib/config/api";
import {
  salesScopeOf,
  type AnalyticsAxis,
  type SaleChannel,
  type SalesScopeFilters,
} from "@/lib/api/analytics-reports";
import type { KdFilters } from "@/lib/api/analytics-kinh-doanh";

// Báo cáo Phân tích › Quản Trị (thay report Power BI "Báo Cáo Quản Trị").
// Backend: /reports/analytics/quan-tri/*

/** view_by[mode] của Quản Trị (thêm Lợi Nhuận / % Lợi Nhuận). */
export type QtMetric =
  "amount" | "orders" | "quantity" | "customers" | "profit" | "margin";

/** Bookmark của trang Lợi Nhuận. */
export type QtProfitView = "team" | "customer" | "product" | "customerDetail";

export interface QtFilters extends SalesScopeFilters {
  year: number;
  months?: number[];
  axis?: AnalyticsAxis;
  metric?: QtMetric;
  /** id team; 0 = "6.Khác" (nhân viên ngoài team). */
  saleTeamId?: number;
  customerType?: string;
  parentName?: string;
  groupSource?: string;
  productGroup?: string;
  productType?: string;
  category?: string;
  origin?: string;
  brand?: string;
  productCode?: string;
  // Bộ lọc giống Kinh Doanh (số lợi nhuận khớp số bán hàng trên cùng trang).
  customerGroupId?: number;
  region?: string;
  visualProductGroup?: string;
  productTypes?: string[];
  excludeInternal?: boolean;
  channel?: SaleChannel;
  /** Lọc sản phẩm chọn nhiều: thương hiệu / danh mục / nguồn gốc / mã hàng. */
  brands?: string[];
  categories?: string[];
  origins?: string[];
  productCodes?: string[];
}

/** Bộ lọc của trang Kinh Doanh → bộ lọc API lợi nhuận (cùng sổ bán hàng). */
export function qtFiltersFromKd(f: KdFilters, metric?: QtMetric): QtFilters {
  return {
    ...salesScopeOf(f),
    year: f.year,
    months: f.months,
    axis: f.axis,
    metric,
    saleTeamId: f.saleTeamId,
    customerType: f.customerType,
    parentName: f.parentName,
    productGroup: f.productGroup,
    productType: f.productType,
    category: f.category,
    brand: f.brand,
    productCode: f.productCode,
    customerGroupId: f.customerGroupId,
    region: f.region,
    visualProductGroup: f.visualProductGroup,
    productTypes: f.productTypes,
    excludeInternal: f.excludeInternal,
    channel: f.channel,
    brands: f.brands,
    categories: f.categories,
    origins: f.origins,
    productCodes: f.productCodes,
  };
}

export interface QtPeriod {
  from: string;
  to: string;
  months: number[];
  year: number;
}

export interface QtMetricValues {
  amount: number;
  orders: number;
  customers: number;
  quantity: number;
  profit: number;
  margin: number | null;
}

export interface QtRow extends QtMetricValues {
  key: string | null;
}

export interface QtCard {
  current: number | null;
  previous: number | null;
  growth: number | null;
}

export interface QtGrowthCards {
  revenue: QtCard;
  /** Doanh số − giảm giá trên hoá đơn − hàng trả. */
  netRevenue: QtCard;
  /** Tổng Quan: sản lượng thuần (dòng có tiền − trả lại); trang khác: mọi dòng. */
  quantity: QtCard;
  /** Chỉ trang Tổng Quan: hàng tặng / 0 đồng. */
  freeQuantity?: QtCard;
  aov: QtCard;
  arpc: QtCard;
  /** gross_profit, % = growth_netProfit_samePeriod */
  grossProfit: QtCard;
  /** switch_margin (product_margin), % = growth_margin_samePeriod (_margin) */
  margin: QtCard;
}

export interface QtOverview {
  period: QtPeriod | null;
  compareLabel: string | null;
  /** months: các tháng của kỳ so sánh (tháng rời → kỳ so sánh cũng rời). */
  compareRange: { from: string; to: string; months?: number[] } | null;
  axis: AnalyticsAxis;
  metric?: QtMetric;
  updatedAt: string;
  cards: QtGrowthCards | null;
  charts: {
    byYear: QtRow[];
    byPeriod: {
      key: string;
      label: string;
      current: QtRow;
      /** null = năm trước chưa có dữ liệu (trước hoá đơn đầu tiên). */
      previous: QtRow | null;
    }[];
    byVipWholesale: QtRow[];
    byCustomerType: QtRow[];
    byProductType: QtRow[];
    byBrand: QtRow[];
    byCategory: QtRow[];
  } | null;
}

// ── Lợi Nhuận ──────────────────────────────────────────────────────────────
export interface QtPlColumn {
  team: string | null;
  grossRevenue: number;
  discount: number;
  discountRate: number | null;
  returns: number;
  netRevenue: number;
  cost: number;
  grossProfit: number;
  margin: number | null;
}

export interface QtParentProfit {
  name: string;
  isVip: boolean;
  amount: number;
  netProfit: number;
  margin: number | null;
}

export interface QtDetailValues {
  amount: number;
  cost: number;
  profit: number;
  margin: number | null;
  quantity: number;
  discount: number;
}

export interface QtProductRow extends QtDetailValues {
  code: string | null;
  name: string | null;
  productType: string | null;
  origin: string | null;
  category: string | null;
  productGroup: string | null;
  byCustomerType: Record<string, { amount: number; profit: number }>;
}

export interface QtCustomerDetailRow extends QtDetailValues {
  customerType: string | null;
  parentName: string | null;
  allProductsProfit: number;
}

interface QtProfitBase {
  period: QtPeriod | null;
  updatedAt: string;
}

export interface QtProfitTeam extends QtProfitBase {
  view: "team";
  teams?: QtPlColumn[];
  total?: QtPlColumn;
}

export interface QtProfitCustomer extends QtProfitBase {
  view: "customer";
  byVip?: { key: string; netProfit: number }[];
  topProfit?: QtParentProfit[];
  thinMargin?: QtParentProfit[];
  categoryMix?: { parent: string; name: string | null; quantity: number }[];
  productMix?: { parent: string; name: string | null; quantity: number }[];
}

export interface QtProfitProduct extends QtProfitBase {
  view: "product";
  allProductsProfit?: number;
  total?: QtDetailValues;
  products?: QtProductRow[];
}

export interface QtProfitCustomerDetail extends QtProfitBase {
  view: "customerDetail";
  rows?: QtCustomerDetailRow[];
}

export type QtProfit =
  QtProfitTeam | QtProfitCustomer | QtProfitProduct | QtProfitCustomerDetail;

// ── Khách Hàng ─────────────────────────────────────────────────────────────
export interface QtCustomerTypeValues {
  aov: number | null;
  aoc: number | null;
  arpc: number | null;
  newCustomers: number;
  quantity: number;
  orders: number;
  revenue: number;
  cost: number;
  /** Lợi nhuận gộp: đã trừ giảm giá hoá đơn và hàng trả (cùng công thức với thẻ / P&L). */
  profit?: number;
  margin: number | null;
}

/** Ô bảng tháng: k = "cur:YYYY-MM" (tháng đang xem) | "prev:YYYY-MM" (tháng liền trước của nó). */
export interface QtPivotCell {
  k: string | null;
  value: number | null;
}

/**
 * Ô pivot gọn: mỗi mã (khách / sản phẩm) 1 dòng, `values[i]` ứng với `keys[i]`
 * ("cur:YYYY-MM" | "prev:YYYY-MM"); null = không có ô.
 */
export interface QtPivotRows {
  months: string[];
  keys: string[];
  rows: {
    group: string | null;
    code: string | null;
    name: string | null;
    values: (number | null)[];
  }[];
}

export interface QtCustomers {
  period: QtPeriod | null;
  metric: QtMetric;
  updatedAt: string;
  cards?: {
    activeCustomers: number;
    newCustomers: number;
    newCustomerRevenue: number;
    aov: number | null;
    arpc: number | null;
  };
  byMonthType?: { month: number; key: string | null; value: number }[];
  byMonthStatus?: { month: number; key: string | null; value: number }[];
  byType?: (QtCustomerTypeValues & { key: string })[];
  byTypeTotal?: QtCustomerTypeValues;
  byTypeRegion?: {
    customerType: string | null;
    region: string | null;
    value: number | null;
  }[];
  byRegion?: { key: string | null; value: number | null }[];
  byProvince?: { key: string | null; value: number }[];
  pivot?: QtPivotRows & {
    typeMonths: (QtPivotCell & { customerType: string | null })[];
    monthTotals: QtPivotCell[];
  };
}

// ── Sản Phẩm ───────────────────────────────────────────────────────────────
export interface QtProducts {
  period: QtPeriod | null;
  compareLabel?: string;
  compareRange?: { from: string; to: string; months?: number[] };
  metric: QtMetric;
  axis: AnalyticsAxis;
  updatedAt: string;
  cards?: QtGrowthCards & {
    metricValue: number | null;
    netMargin: number | null;
    target: { revenue: number; plan: number | null; rate: number | null };
  };
  trend?: (QtMetricValues & { key: string; label: string })[];
  products?: (QtMetricValues & { code: string | null; name: string | null })[];
  pivot?: QtPivotRows & {
    categoryMonths: (QtPivotCell & { category: string | null })[];
    monthTotals: (QtPivotCell & { all: number | null })[];
    rowTotals: {
      category: string | null;
      code: string | null;
      value: number | null;
    }[];
    categoryTotals: { category: string | null; value: number | null }[];
    grandTotal: { value: number | null; all: number | null };
  };
}

export interface QtFilterOptions {
  years: number[];
  saleTeams: { id: number; name: string }[];
  customerTypes: string[];
  groupSources: string[];
  vipWholesaleParents: string[];
  vipParents: string[];
  parents: string[];
  productTypes: string[];
  productGroups: string[];
  categories: string[];
  origins: string[];
  brands: string[];
  products: {
    code: string;
    name: string;
    category: string | null;
    brand: string | null;
  }[];
}

// ── Cấu hình ───────────────────────────────────────────────────────────────
export type QtExclusionKind = "customer" | "seller";

export interface QtExclusion {
  id: number;
  kind: QtExclusionKind;
  code: string;
  note: string | null;
  isActive: boolean;
  /** Tên khách / nhân viên (tra theo mã). */
  label: string | null;
}

const BASE = "/reports/analytics/quan-tri";

export const analyticsQuanTriApi = {
  getFilterOptions: (): Promise<QtFilterOptions> =>
    apiClient.get(`${BASE}/filter-options`),
  getOverview: (p: QtFilters): Promise<QtOverview> =>
    apiClient.get(`${BASE}/tong-quan`, p),
  getProfit: (p: QtFilters & { view: QtProfitView }): Promise<QtProfit> =>
    apiClient.get(`${BASE}/loi-nhuan`, p),
  getCustomers: (p: QtFilters): Promise<QtCustomers> =>
    apiClient.get(`${BASE}/khach-hang`, p),
  getProducts: (p: QtFilters): Promise<QtProducts> =>
    apiClient.get(`${BASE}/san-pham`, p),

  listExclusions: (): Promise<QtExclusion[]> =>
    apiClient.get(`${BASE}/config/exclusions`),
  createExclusion: (data: {
    kind: QtExclusionKind;
    code: string;
    note?: string;
  }) => apiClient.post(`${BASE}/config/exclusions`, data),
  updateExclusion: (id: number, data: { note?: string; isActive?: boolean }) =>
    apiClient.patch(`${BASE}/config/exclusions/${id}`, data),
  deleteExclusion: (id: number) =>
    apiClient.delete(`${BASE}/config/exclusions/${id}`),
};
