import { keepPreviousData } from "@tanstack/react-query";
import { useAnalyticsQuery } from "@/lib/hooks/analyticsQuery";
import { dinhKiApi, type HangTuanFilters } from "@/lib/api/analytics-dinh-ki";
import { useAuthStore } from "@/lib/store/auth";

// Hook báo cáo Phân tích › Hằng Tuần + cấu hình người bán Hằng Tuần (các trang Định Kì đã
// gộp vào Kinh Doanh › BC Định Kì). Mutation cấu hình dùng chung
// useAnalyticsConfigMutation (lib/hooks/useAnalyticsReports) — tải lại mọi số
// liệu ["reports", "analytics", …] sau khi lưu.

function useReady() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  return hasHydrated && isAuthenticated;
}

const KEY = ["reports", "analytics", "dinh-ki"] as const;

function useReport<T>(key: unknown[], fn: () => Promise<T>) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, ...key],
    queryFn: fn,
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useHangTuan(p: HangTuanFilters) {
  return useReport(["hang-tuan", p], () => dinhKiApi.getHangTuan(p));
}

// ── Cấu hình ────────────────────────────────────────────────────────────────
export function useDkWeeklySellers() {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "config", "weekly-sellers"],
    queryFn: () => dinhKiApi.listWeeklySellers(),
    enabled: ready,
  });
}
