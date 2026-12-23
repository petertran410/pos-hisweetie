import { keepPreviousData, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAnalyticsQuery } from "@/lib/hooks/analyticsQuery";
import {
  analyticsTonKhoApi,
  type TonKhoFilters,
} from "@/lib/api/analytics-ton-kho";
import { useAuthStore } from "@/lib/store/auth";

// Hook cho Phân tích › Tồn Kho Theo Ngày (theo mẫu useAnalyticsMuaHang).

const KEY = ["reports", "analytics", "ton-kho"] as const;

function useReady() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  return hasHydrated && isAuthenticated;
}

export function useTonKhoFilterOptions() {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "filter-options"],
    queryFn: () => analyticsTonKhoApi.getFilterOptions(),
    enabled: ready,
  });
}

export function useTonKhoTheoNgay(filters: TonKhoFilters) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "report", filters],
    queryFn: () => analyticsTonKhoApi.getReport(filters),
    enabled: ready,
    placeholderData: keepPreviousData,
  });
}

export function useExportTonKho() {
  return useMutation({
    mutationFn: async ({
      filters,
      fileName,
    }: {
      filters: TonKhoFilters;
      fileName: string;
    }) => {
      const blob = await analyticsTonKhoApi.exportExcel(filters);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(a.href);
    },
    onSuccess: () => toast.success("Xuất file thành công"),
    onError: (e: Error) => toast.error(e.message || "Không xuất được file"),
  });
}
