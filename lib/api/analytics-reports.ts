import { apiClient } from "@/lib/config/api";

// Báo cáo "Phân tích" (thay Power BI). Backend: /reports/analytics/*

export type AnalyticsAxis = "month" | "day" | "weekday";
export type AnalyticsMetric = "amount" | "orders" | "quantity" | "customers";

/** Nhóm kênh bán của sổ bán hàng (backend: SALE_CHANNEL_GROUPS). */
export type SaleChannel = "Direct Selling" | "Online" | "Other";
export const SALE_CHANNEL_OPTIONS: { value: SaleChannel; label: string }[] = [
  { value: "Direct Selling", label: "Bán trực tiếp" },
  { value: "Online", label: "Online" },
  { value: "Other", label: "Kênh khác" },
];
/** Loại hàng của nút chọn nhanh "Hàng chính" (phạm vi cũ của Quản Trị). */
export const MAIN_PRODUCT_TYPES = [
  "Hàng OEM",
  "Hàng thương hiệu",
  "Hàng thương mại",
];
/** Team của nhân viên ngoài các team sale (saleTeamId = 0). */
export const OTHER_TEAM_ID = 0;
export const OTHER_TEAM_LABEL = "6.Khác (ngoài team)";

/** Tình trạng nợ như trang Theo dõi công nợ; NO_TERM = còn nợ nhưng chưa đặt hạn nợ. */
export type DebtStatusFilter = "OVERDUE" | "DUE" | "NORMAL" | "NO_TERM";

/** Bộ lọc khách / người bán dùng chung mọi trang Kinh Doanh (backend: SalesScopeQueryDto). */
export interface SalesScopeFilters {
  /** Nhóm khách hàng (customer_groups.id), chọn nhiều. */
  customerGroupIds?: number[];
  /** Đích danh khách (customers.id), chọn nhiều: tính cả tài khoản chính + phụ. */
  customerIds?: number[];
  /** Người bán ghi trên hoá đơn (users.id), chọn nhiều. */
  sellerIds?: number[];
  /** Công nợ hiện tại của khách (cộng tài khoản chính + phụ). */
  debtState?: "owing" | "none";
  debtStatus?: DebtStatusFilter[];
  /** key = khách thuộc nhóm có chữ KEY / VIP (như tab Key PerSale). */
  keyCustomer?: "key" | "normal";
}

export const DEBT_STATE_OPTIONS = [
  { value: "owing", label: "Còn nợ" },
  { value: "none", label: "Không nợ" },
];
export const DEBT_STATUS_OPTIONS: { value: DebtStatusFilter; label: string }[] =
  [
    { value: "OVERDUE", label: "Quá hạn" },
    { value: "DUE", label: "Đến hạn" },
    { value: "NORMAL", label: "Bình thường" },
    { value: "NO_TERM", label: "Chưa đặt hạn nợ" },
  ];
export const KEY_CUSTOMER_OPTIONS = [
  { value: "key", label: "Chỉ khách key" },
  { value: "normal", label: "Chỉ khách thường" },
];

/** Chỉ lấy bộ lọc khách / người bán (chuyển bộ lọc giữa các API). */
export const salesScopeOf = (f: SalesScopeFilters): SalesScopeFilters => ({
  customerGroupIds: f.customerGroupIds,
  customerIds: f.customerIds,
  sellerIds: f.sellerIds,
  debtState: f.debtState,
  debtStatus: f.debtStatus,
  keyCustomer: f.keyCustomer,
});

export const hasSalesScope = (f: SalesScopeFilters) =>
  Object.values(salesScopeOf(f)).some((v) =>
    Array.isArray(v) ? v.length > 0 : !!v,
  );

export interface AnalyticsBusinessFilters extends SalesScopeFilters {
  year: number;
  months?: number[];
  axis?: AnalyticsAxis;
  /** id team sale; 0 = nhân viên ngoài team ("6.Khác"). */
  saleTeamId?: number;
  customerGroupId?: number;
  productGroup?: string;
  visualProductGroup?: string;
  parentName?: string;
  region?: string;
  // Phạm vi sổ bán hàng (dùng chung mọi trang Kinh Doanh).
  /** Chỉ tính các loại hàng này; bỏ trống = mọi loại hàng. */
  productTypes?: string[];
  /** false = gồm cả khách / nhân viên nội bộ (mặc định bỏ). */
  excludeInternal?: boolean;
  channel?: SaleChannel;
  /** Lọc sản phẩm chọn nhiều: thương hiệu / danh mục / nguồn gốc / mã hàng. */
  brands?: string[];
  categories?: string[];
  /** Nguồn gốc hàng hoá (danh mục cấp 2). */
  origins?: string[];
  productCodes?: string[];
}

/** Chỉ giữ các bộ lọc API Tổng Quan nhận (backend chặn tham số lạ). */
export function businessParams(f: AnalyticsBusinessFilters) {
  return {
    ...salesScopeOf(f),
    year: f.year,
    months: f.months,
    axis: f.axis,
    saleTeamId: f.saleTeamId,
    customerGroupId: f.customerGroupId,
    productGroup: f.productGroup,
    visualProductGroup: f.visualProductGroup,
    parentName: f.parentName,
    region: f.region,
    productTypes: f.productTypes,
    excludeInternal: f.excludeInternal,
    channel: f.channel,
    brands: f.brands,
    categories: f.categories,
    origins: f.origins,
    productCodes: f.productCodes,
  } satisfies AnalyticsBusinessFilters;
}

export interface MetricValues {
  amount: number;
  orders: number;
  customers: number;
  quantity: number;
}

export interface MetricRow extends MetricValues {
  key: string | null;
}

export interface CardValue {
  current: number | null;
  previous: number | null;
  growth: number | null;
}

export interface BusinessOverview {
  period: { from: string; to: string; months: number[]; year: number } | null;
  compareLabel: string | null;
  /** months: các tháng của kỳ so sánh (tháng rời → kỳ so sánh cũng rời). */
  compareRange?: { from: string; to: string; months?: number[] };
  productFilter: boolean;
  axis: AnalyticsAxis;
  updatedAt: string;
  cards: {
    revenue: CardValue;
    /** Doanh số − giảm giá trên hoá đơn − hàng trả. */
    netRevenue: CardValue;
    /** Sản lượng thuần: SL dòng có tiền − SL trả lại. */
    quantity: CardValue;
    /** Hàng tặng / 0 đồng: SL dòng 0 đồng − SL trả lại của dòng 0 đồng. */
    freeQuantity: CardValue;
    aov: CardValue;
    arpc: CardValue;
  } | null;
  charts: {
    total: MetricRow;
    byYear: MetricRow[];
    byPeriod: {
      key: string;
      label: string;
      current: MetricRow;
      /** null = năm trước chưa có dữ liệu (trước hoá đơn đầu tiên), khác 0 = không bán được. */
      previous: MetricRow | null;
    }[];
    byVipCustomer: MetricRow[];
    byCustomerType: MetricRow[];
    byProductType: MetricRow[];
    byBrand: MetricRow[];
    byCategory: MetricRow[];
  } | null;
}

export interface AnalyticsFilterOptions {
  years: number[];
  saleTeams: { id: number; code: string; name: string }[];
  customerGroups: { id: number; name: string }[];
  productGroups: string[];
  visualProductGroups: string[];
  vipParents: string[];
  regions: string[];
}

// ── Cấu hình ────────────────────────────────────────────────────────────────
export interface ParentRule {
  id: number;
  matchType: "code" | "name_contains";
  pattern: string;
  parentName: string;
  priority: number;
  isActive: boolean;
}

export interface SaleTeam {
  id: number;
  code: string;
  name: string;
  isSale: boolean;
  sortOrder: number;
  _count?: { members: number };
}

export interface TeamMember {
  userId: number;
  name: string;
  email: string;
  isActive: boolean;
  teamId: number | null;
}

export interface ProductGroupRow {
  id: number;
  productCode: string;
  productName: string | null;
  groupName: string;
}

/**
 * Quy tắc nhóm hàng hiển thị (1.Boduo…): xét theo "Thứ tự" tăng dần, sản phẩm khớp quy tắc
 * đầu tiên thì vào nhóm đó; không khớp → "Khác". Điều kiện null = không xét.
 */
export interface VisualGroupRule {
  id: number;
  priority: number;
  productCode: string | null;
  /** Tên hàng của productCode (chỉ để hiển thị). */
  productName: string | null;
  productType: string | null;
  origin: string | null;
  brand: string | null;
  category: string | null;
  nameContains: string | null;
  /** null = mọi báo cáo; sale = Kinh Doanh, Định Kì…; purchasing = Thu Mua, Chuyển Kho. */
  reportScope: "sale" | "purchasing" | null;
  visualGroup: string;
}
export type VisualGroupRuleInput = Omit<VisualGroupRule, "id" | "productName">;
/** Giá trị chọn được cho điều kiện (sản phẩm đang hoạt động). */
export type VisualGroupRuleOptions = Record<
  "productType" | "origin" | "brand" | "category",
  string[]
>;

const CFG = "/reports/analytics/config";

export const analyticsReportApi = {
  getBusinessOverview: (
    p: AnalyticsBusinessFilters,
  ): Promise<BusinessOverview> =>
    apiClient.get("/reports/analytics/business-overview", businessParams(p)),
  getFilterOptions: (): Promise<AnalyticsFilterOptions> =>
    apiClient.get("/reports/analytics/filter-options"),
  /** Xoá số liệu lưu tạm (5 phút) ở backend để tính lại ngay. */
  refresh: (): Promise<{ success: boolean }> =>
    apiClient.post("/reports/analytics/refresh"),

  // Quy tắc khách cha
  listParentRules: (search?: string): Promise<ParentRule[]> =>
    apiClient.get(`${CFG}/parent-rules`, { search: search || undefined }),
  previewParent: (
    search: string,
  ): Promise<{ code: string; name: string; parent_name: string }[]> =>
    apiClient.get(`${CFG}/parent-rules/preview`, { search }),
  createParentRule: (
    data: Omit<ParentRule, "id" | "isActive"> & { isActive?: boolean },
  ) => apiClient.post(`${CFG}/parent-rules`, data),
  updateParentRule: (id: number, data: Partial<Omit<ParentRule, "id">>) =>
    apiClient.patch(`${CFG}/parent-rules/${id}`, data),
  deleteParentRule: (id: number) =>
    apiClient.delete(`${CFG}/parent-rules/${id}`),

  // Team sale
  listTeams: (): Promise<SaleTeam[]> => apiClient.get(`${CFG}/sale-teams`),
  createTeam: (data: {
    code: string;
    name: string;
    isSale?: boolean;
    sortOrder?: number;
  }) => apiClient.post(`${CFG}/sale-teams`, data),
  updateTeam: (
    id: number,
    data: { name?: string; isSale?: boolean; sortOrder?: number },
  ) => apiClient.patch(`${CFG}/sale-teams/${id}`, data),
  deleteTeam: (id: number) => apiClient.delete(`${CFG}/sale-teams/${id}`),

  // Thành viên team
  listMembers: (search?: string): Promise<TeamMember[]> =>
    apiClient.get(`${CFG}/sale-team-members`, { search: search || undefined }),
  setMember: (userId: number, teamId: number | null) =>
    apiClient.put(`${CFG}/sale-team-members/${userId}`, { teamId }),

  // Nhóm hàng 2026
  listProductGroups: (p: {
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    data: ProductGroupRow[];
    total: number;
    page: number;
    limit: number;
  }> =>
    apiClient.get(`${CFG}/product-groups`, {
      ...p,
      search: p.search || undefined,
    }),
  createProductGroup: (data: { productCode: string; groupName: string }) =>
    apiClient.post(`${CFG}/product-groups`, data),
  updateProductGroup: (id: number, groupName: string) =>
    apiClient.patch(`${CFG}/product-groups/${id}`, { groupName }),
  deleteProductGroup: (id: number) =>
    apiClient.delete(`${CFG}/product-groups/${id}`),

  // Quy tắc nhóm hàng hiển thị
  listVisualGroupRules: (): Promise<VisualGroupRule[]> =>
    apiClient.get(`${CFG}/product-visual-groups`),
  visualGroupRuleOptions: (): Promise<VisualGroupRuleOptions> =>
    apiClient.get(`${CFG}/product-visual-groups/options`),
  createVisualGroupRule: (data: VisualGroupRuleInput) =>
    apiClient.post(`${CFG}/product-visual-groups`, data),
  updateVisualGroupRule: (id: number, data: VisualGroupRuleInput) =>
    apiClient.patch(`${CFG}/product-visual-groups/${id}`, data),
  deleteVisualGroupRule: (id: number) =>
    apiClient.delete(`${CFG}/product-visual-groups/${id}`),
};
