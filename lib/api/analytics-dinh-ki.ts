import { apiClient } from "@/lib/config/api";

// Báo cáo Phân tích › Hằng Tuần + cấu hình người bán Hằng Tuần (thay Power BI). Các trang
// Định Kì đã gộp vào Kinh Doanh › BC Định Kì (lib/api/analytics-kinh-doanh.ts).
// Backend: /reports/analytics/dinh-ki/*  (quyền reports:analytics_periodic)

// ── Hằng Tuần ────────────────────────────────────────────────────────────────
export interface HangTuanFilters {
  year: number;
  months?: number[];
  weeks?: string[];
  saleTeamIds?: number[];
  sellerGroups?: string[];
}

export interface HangTuanMetrics {
  kpi: number;
  revenue: number;
  kpiPct: number | null;
  previousMtd: number;
  mom: number | null;
  thisWeek: number;
  lastWeek: number;
  wow: number | null;
}

export interface HangTuanOptions {
  weeks: { start: string; label: string }[];
  teams: { id: number; name: string }[];
  sellerGroups: string[];
}

export type HangTuanReport =
  | { empty: true; options: HangTuanOptions; updatedAt: string }
  | {
      empty: false;
      options: HangTuanOptions;
      updatedAt: string;
      refDate: string;
      selection: { from: string; to: string; weeks: number };
      cards: {
        revenueMtd: number;
        previousMtd: number;
        mom: number | null;
        kpi: number;
        remaining: number;
        achieved: number | null;
        revenueNew: number;
        deptKpi: number;
        deptRemaining: number;
        selectedWeek: number;
        selectedWeekRemaining: number;
        deptSelectedWeek: number;
        deptSelectedWeekRemaining: number;
      };
      byMonth: { key: string; revenue: number }[];
      pivot: (HangTuanMetrics & {
        name: string;
        users: (HangTuanMetrics & { name: string })[];
      })[];
      total: HangTuanMetrics;
      cumulative: {
        date: string;
        label: string;
        revenue: number;
        kpi: number;
      }[];
    };

// ── Cấu hình (người bán Hằng Tuần) ─────────────────────────────────────────
export interface DkWeeklySeller {
  userId: number;
  name: string;
  email: string;
  teamName: string | null;
  sellerGroup: string | null;
  sortOrder: number | null;
}

const BASE = "/reports/analytics/dinh-ki";
const CFG = `${BASE}/config`;

export const dinhKiApi = {
  getHangTuan: (p: HangTuanFilters): Promise<HangTuanReport> =>
    apiClient.get(`${BASE}/hang-tuan`, p),

  // Cấu hình
  listWeeklySellers: (): Promise<DkWeeklySeller[]> =>
    apiClient.get(`${CFG}/weekly-sellers`),
  setWeeklySeller: (
    userId: number,
    data: { sellerGroup: string; sortOrder?: number },
  ) => apiClient.put(`${CFG}/weekly-sellers/${userId}`, data),
  removeWeeklySeller: (userId: number) =>
    apiClient.delete(`${CFG}/weekly-sellers/${userId}`),
};
