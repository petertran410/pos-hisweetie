import { apiClient } from "@/lib/config/api";

// Phân tích › KPI Sale (thay dataset + report "KPI Sale" của Power BI).
// Backend: /reports/analytics/kpi-sale/*  — số liệu đã áp phân quyền theo người xem.

const BASE = "/reports/analytics/kpi-sale";
const CFG = `${BASE}/config`;

export interface KpiSaleFilters {
  year: number;
  months?: number[];
  /** Mã nhân viên (phần trước @ email). */
  users?: string[];
}

export interface KpiSaleDailyFilters extends KpiSaleFilters {
  from?: string;
  to?: string;
  sellers?: number[];
  groups?: string[];
  invoiceCode?: string;
  page?: number;
  pageSize?: number;
}

export interface KpiSaleOrderFilters extends KpiSaleFilters {
  salePics?: string[];
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface KpiUser {
  code: string;
  name: string;
}

export interface KpiWeek {
  year: number;
  week: number;
  from: string;
  to: string;
}

export interface KpiPeriod {
  year: number;
  months: number[];
  from: string;
  to: string;
}

export interface KpiSaleOptions {
  years: number[];
  /** Ngày hoá đơn đầu tiên có số KPI Sale (2026-11-01). */
  rulesFrom: string;
  restricted: boolean;
  viewerCode: string | null;
  users: KpiUser[];
  productGroups: string[];
  salePics: string[];
  week: KpiWeek;
}

export interface KpiIncomeRow {
  code: string;
  name: string;
  ym: string;
  kpi: number | null;
  revenue: number | null;
  kpiProduct: number | null;
  pct: number | null;
  remain: number | null;
}

export interface KpiProductMixCell {
  code: string;
  name: string;
  ym: string;
  group: string | null;
  kpi: number | null;
  revenue: number | null;
}

export interface KpiSaleIncome {
  period: KpiPeriod;
  restricted: boolean;
  week: KpiWeek;
  users: KpiUser[];
  cards: {
    kpi: number | null;
    revenue: number | null;
    weekRevenue: number | null;
    remain: number | null;
  };
  income: {
    rows: KpiIncomeRow[];
    totals: Omit<KpiIncomeRow, "code" | "name" | "ym">;
  };
  productMix: KpiProductMixCell[];
  updatedAt: string;
}

export interface KpiDailyRow {
  pic: string | null;
  seller: string | null;
  code: string;
  date: string;
  customerCode: string | null;
  customerName: string | null;
  customerType: string | null;
  productName: string | null;
  group: string | null;
  revenue: number | null;
  check: "Có" | "Không";
  productType: string | null;
}

export interface KpiPage<T> {
  page: number;
  pageSize: number;
  total: number;
  sum: number | null;
  rows: T[];
}

export interface KpiSaleDaily {
  period: KpiPeriod;
  restricted: boolean;
  byGroup: { group: string | null; revenue: number }[];
  byCheck: { key: "Có" | "Không"; revenue: number }[];
  expected: {
    code: string | null;
    name: string | null;
    group: string | null;
    revenue: number | null;
    income: number | null;
  }[];
  detail: KpiPage<KpiDailyRow>;
  sellers: { id: number; name: string }[];
  updatedAt: string;
}

export interface KpiSaleOrder {
  period: KpiPeriod;
  restricted: boolean;
  bySeller: {
    sellerId: number | null;
    seller: string | null;
    rep: string | null;
    revenue: number | null;
    invoices: number;
  }[];
  customers: KpiPage<{
    code: string | null;
    name: string | null;
    salePic: string | null;
    rep: string | null;
    revenue: number | null;
  }>;
  updatedAt: string;
}

// ── Cấu hình ────────────────────────────────────────────────────────────────
export interface KpiRevenueTarget {
  id: number;
  year: number;
  month: number;
  saleCode: string;
  kpiValue: number;
  basicSalary: number;
}

export interface KpiProductTarget {
  id: number;
  year: number;
  month: number;
  saleCode: string;
  productGroup: string;
  kpiValue: number;
}

export interface KpiIncomeRule {
  id: number;
  saleCode: string;
  customerTypes: string[];
  productTypes: string[];
  productGroups: string[];
  isActive: boolean;
  note: string | null;
}

export interface KpiProductMap {
  id: number;
  fromCode: string;
  toCode: string;
  fromName: string | null;
  toName: string | null;
  note: string | null;
}

export interface KpiConfigOptions {
  users: KpiUser[];
  customerGroups: string[];
  customerTypes: string[];
  productTypes: string[];
  productGroups: string[];
  regions: string[];
}

// ── Quy tắc tính KPI (từ 01/11/2026) ────────────────────────────────────────
/** Điều kiện của dòng KPI: các ô phải cùng đúng, ô trống = không xét. */
export interface KpiRule {
  id: number;
  unitId: number;
  sellerIds: number[];
  salePicIds: number[];
  customerGroupIds: number[];
  groupNameContains: string[];
  nameContains: string[];
  validFrom: string | null;
  validTo: string | null;
  isActive: boolean;
  note: string | null;
}

/** Dòng KPI: tên hiển thị + nhân viên gắn chỉ tiêu; hoá đơn thuộc dòng xếp trên khớp trước. */
export interface KpiUnit {
  id: number;
  priority: number;
  name: string;
  userId: number;
  userName: string;
  code: string;
  teamName: string | null;
  isActive: boolean;
  note: string | null;
  rules: KpiRule[];
}

export interface KpiUnitList {
  /** false = chưa chạy SQL tạo bảng. */
  ready: boolean;
  rulesFrom: string;
  units: KpiUnit[];
}

export interface KpiRuleOptions {
  people: { id: number; name: string; code: string; isActive: boolean }[];
  groups: { id: number; name: string }[];
  rulesFrom: string;
}

export interface KpiRulePreview {
  /** Số hoá đơn của tháng khớp điều kiện (chưa xét các dòng KPI khác). */
  invoices: number;
  total: number;
  rows: {
    code: string | null;
    name: string;
    salePic: string | null;
    groups: string | null;
  }[];
}

/** Áp quy tắc hiện tại lên hoá đơn một tháng (chỉ đếm hoá đơn). */
export interface KpiRuleCheck {
  year: number;
  month: number;
  total: number;
  units: {
    unitId: number;
    name: string;
    invoices: number;
    /** hits: hoá đơn khớp điều kiện; invoices: hoá đơn được tính nhờ điều kiện. */
    rules: { ruleId: number; hits: number; invoices: number }[];
  }[];
  overlaps: { names: string[]; invoices: number; samples: string[] }[];
  unmatched: {
    salePic: string | null;
    customerType: string | null;
    invoices: number;
    customers: number;
    samples: string[];
  }[];
}

/** Chỉ tiêu của một dòng KPI; productGroup null = KPI doanh số. */
export interface KpiUnitTarget {
  unitId: number;
  month: number;
  productGroup: string | null;
  kpiValue: number;
}

export interface KpiMonthLock {
  year: number;
  month: number;
  invoices: number;
  /** Lý do chưa chốt được; null = chốt được (hoặc đã chốt). */
  blocker: string | null;
  locked: boolean;
  lockedAt: string | null;
  lockedBy: string | null;
  lockedInvoices: number;
  matchedInvoices: number;
  lateInvoices: number;
}

/** Dòng KPI ở trang Logic: điều kiện ghi bằng tên. */
export interface KpiUnitView {
  id: number;
  name: string;
  code: string;
  rules: {
    id: number;
    sellers: string[];
    salePics: string[];
    groups: string[];
    groupNameContains: string[];
    nameContains: string[];
    validFrom: string | null;
    validTo: string | null;
  }[];
}

export interface KpiSaleLogic {
  period: KpiPeriod;
  restricted: boolean;
  exclude: { productCode: string; from: string };
  rulesFrom: string;
  kpiUnits: KpiUnitView[];
  incomeRules: KpiIncomeRule[];
  productMaps: KpiProductMap[];
  split: {
    code: string | null;
    name: string | null;
    customerType: string | null;
    productType: string | null;
    revenue: number | null;
    income: number | null;
  }[];
  updatedAt: string;
}

export type KpiConfigTable =
  "revenue-targets" | "product-targets" | "income-rules" | "product-maps";

export const kpiSaleApi = {
  options: (): Promise<KpiSaleOptions> => apiClient.get(`${BASE}/options`),
  saleIncome: (p: KpiSaleFilters): Promise<KpiSaleIncome> =>
    apiClient.get(`${BASE}/sale-income`, p),
  daily: (p: KpiSaleDailyFilters): Promise<KpiSaleDaily> =>
    apiClient.get(`${BASE}/theo-ngay`, {
      ...p,
      invoiceCode: p.invoiceCode || undefined,
    }),
  orderOnBehalf: (p: KpiSaleOrderFilters): Promise<KpiSaleOrder> =>
    apiClient.get(`${BASE}/len-don-ho`, {
      ...p,
      search: p.search || undefined,
    }),
  logic: (p: KpiSaleFilters): Promise<KpiSaleLogic> =>
    apiClient.get(`${BASE}/logic`, p),

  // Cấu hình
  configOptions: (): Promise<KpiConfigOptions> =>
    apiClient.get(`${CFG}/options`),
  listRevenueTargets: (year?: number): Promise<KpiRevenueTarget[]> =>
    apiClient.get(`${CFG}/revenue-targets`, { year }),
  listProductTargets: (year?: number): Promise<KpiProductTarget[]> =>
    apiClient.get(`${CFG}/product-targets`, { year }),
  listIncomeRules: (): Promise<KpiIncomeRule[]> =>
    apiClient.get(`${CFG}/income-rules`),
  listProductMaps: (): Promise<KpiProductMap[]> =>
    apiClient.get(`${CFG}/product-maps`),
  create: (table: KpiConfigTable, data: object) =>
    apiClient.post(`${CFG}/${table}`, data),
  update: (table: KpiConfigTable, id: number, data: object) =>
    apiClient.patch(`${CFG}/${table}/${id}`, data),
  remove: (table: KpiConfigTable, id: number) =>
    apiClient.delete(`${CFG}/${table}/${id}`),

  // Quy tắc tính KPI + chốt tháng
  ruleOptions: (): Promise<KpiRuleOptions> =>
    apiClient.get(`${CFG}/rule-options`),
  listUnits: (): Promise<KpiUnitList> => apiClient.get(`${CFG}/units`),
  createUnit: (data: Partial<KpiUnit>) => apiClient.post(`${CFG}/units`, data),
  updateUnit: (id: number, data: Partial<KpiUnit>) =>
    apiClient.patch(`${CFG}/units/${id}`, data),
  reorderUnits: (ids: number[]) =>
    apiClient.patch(`${CFG}/units/order`, { ids }),
  removeUnit: (id: number) => apiClient.delete(`${CFG}/units/${id}`),
  createRule: (data: Partial<KpiRule>) => apiClient.post(`${CFG}/rules`, data),
  updateRule: (id: number, data: Partial<KpiRule>) =>
    apiClient.patch(`${CFG}/rules/${id}`, data),
  removeRule: (id: number) => apiClient.delete(`${CFG}/rules/${id}`),
  previewRule: (
    r: Omit<KpiRule, "id" | "unitId" | "isActive" | "note">,
    year: number,
    month: number,
  ): Promise<KpiRulePreview> =>
    apiClient.get(`${CFG}/rule-preview`, {
      year,
      month,
      sellerIds: r.sellerIds.join(",") || undefined,
      salePicIds: r.salePicIds.join(",") || undefined,
      customerGroupIds: r.customerGroupIds.join(",") || undefined,
      groupNameContains: r.groupNameContains.join("|") || undefined,
      nameContains: r.nameContains.join("|") || undefined,
      validFrom: r.validFrom || undefined,
      validTo: r.validTo || undefined,
    }),
  listUnitTargets: (year: number): Promise<KpiUnitTarget[]> =>
    apiClient.get(`${CFG}/unit-targets`, { year }),
  saveUnitTargets: (
    id: number,
    year: number,
    values: Omit<KpiUnitTarget, "unitId">[],
  ) => apiClient.patch(`${CFG}/units/${id}/targets`, { year, values }),
  checkRules: (year: number, month: number): Promise<KpiRuleCheck> =>
    apiClient.get(`${CFG}/rule-check`, { year, month }),
  listLocks: (): Promise<{ ready: boolean; months: KpiMonthLock[] }> =>
    apiClient.get(`${CFG}/locks`),
  lockMonth: (year: number, month: number) =>
    apiClient.post(`${CFG}/locks`, { year, month }),
  unlockMonth: (year: number, month: number) =>
    apiClient.delete(`${CFG}/locks/${year}/${month}`),
};
