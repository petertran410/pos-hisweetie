import { apiClient } from "@/lib/config/api";

// Phân tích › Tồn Kho Theo Ngày. Backend: /reports/analytics/ton-kho/*
// Quyền: reports:analytics_inventory (xem + xuất file).

const BASE = "/reports/analytics/ton-kho";

export type StockState = "nonzero" | "positive" | "negative" | "zero" | "all";

export interface TonKhoFilters {
  /** Tồn đến hết ngày này (YYYY-MM-DD). Bỏ trống = hôm nay. */
  date?: string;
  branchIds?: number[];
  productTypes?: string[];
  origins?: string[];
  categories?: string[];
  brands?: string[];
  productCodes?: string[];
  status?: "active" | "inactive";
  hasMisaCode?: "yes" | "no";
  /** Bỏ trống = "nonzero" (tồn khác 0). */
  stock?: StockState;
}

export interface TonKhoFilterOptions {
  /** Giá trị đại diện cho ô trống. */
  blank: string;
  branches: { id: number; name: string }[];
  productTypes: string[];
  origins: string[];
  categories: string[];
  brands: string[];
  products: { code: string; name: string; isActive: boolean }[];
}

export interface TonKhoRow {
  code: string;
  misaCode: string | null;
  name: string;
  unit: string | null;
  brand: string | null;
  productType: string | null;
  origin: string | null;
  category: string | null;
  isActive: boolean;
  /** branchId → tồn (không có khoá = 0). */
  stock: Record<string, number>;
  total: number;
  /** null = sản phẩm chưa có trong bảng giá. */
  prices: {
    wholesaleHcm: number | null;
    wholesaleHn: number | null;
    retailHcm: number | null;
    base: number | null;
  };
}

export interface TonKhoReport {
  date: string;
  today: string;
  /** Ngày sớm nhất có đủ thẻ kho. */
  minDate: string;
  branches: { id: number; name: string }[];
  rows: TonKhoRow[];
  totals: { stock: Record<string, number>; total: number };
  updatedAt: string;
}

const EXPORT_TIMEOUT_MS = 120_000;

function toQuery(filters: TonKhoFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value])
      params.append(key, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

export const analyticsTonKhoApi = {
  getFilterOptions: (): Promise<TonKhoFilterOptions> =>
    apiClient.get(`${BASE}/filter-options`),
  getReport: (filters: TonKhoFilters): Promise<TonKhoReport> =>
    apiClient.get(BASE, filters),
  /** File Excel theo đúng bộ lọc (backend tính lại, không lấy từ màn hình). */
  exportExcel: (filters: TonKhoFilters): Promise<Blob> =>
    apiClient.getBlob(`${BASE}/export${toQuery(filters)}`, EXPORT_TIMEOUT_MS),
};
