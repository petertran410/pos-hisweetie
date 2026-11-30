import {
  keepPreviousData,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useAnalyticsQuery } from "@/lib/hooks/analyticsQuery";
import { toast } from "sonner";
import {
  kpiSaleApi,
  type KpiConfigTable,
  type KpiRule,
  type KpiUnitTarget,
  type KpiSaleDailyFilters,
  type KpiSaleFilters,
  type KpiSaleOrderFilters,
} from "@/lib/api/analytics-kpi-sale";
import { useAuthStore } from "@/lib/store/auth";

// Hook cho Phân tích › KPI Sale (theo mẫu useAnalyticsReports).

const KEY = ["reports", "analytics", "kpi-sale"] as const;

function useReady() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  return hasHydrated && isAuthenticated;
}

export function useKpiSaleOptions() {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "options"],
    queryFn: () => kpiSaleApi.options(),
    enabled: ready,
    staleTime: 5 * 60_000,
  });
}

export function useKpiSaleIncome(f: KpiSaleFilters) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "sale-income", f],
    queryFn: () => kpiSaleApi.saleIncome(f),
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useKpiSaleDaily(f: KpiSaleDailyFilters) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "theo-ngay", f],
    queryFn: () => kpiSaleApi.daily(f),
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useKpiSaleOrder(f: KpiSaleOrderFilters) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "len-don-ho", f],
    queryFn: () => kpiSaleApi.orderOnBehalf(f),
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useKpiSaleLogic(f: KpiSaleFilters) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "logic", f],
    queryFn: () => kpiSaleApi.logic(f),
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

// ── Cấu hình ────────────────────────────────────────────────────────────────
const CFG_KEY = [...KEY, "config"] as const;

export function useKpiConfigOptions() {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...CFG_KEY, "options"],
    queryFn: () => kpiSaleApi.configOptions(),
    enabled: ready,
    staleTime: 5 * 60_000,
  });
}

export function useKpiConfigList<T>(
  table: KpiConfigTable,
  fetcher: () => Promise<T[]>,
  extraKey: unknown = null,
) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...CFG_KEY, table, extraKey],
    queryFn: fetcher,
    enabled: ready,
    placeholderData: keepPreviousData,
  });
}

/** Thêm / sửa / xoá 1 dòng cấu hình; xong thì tải lại cấu hình + số liệu KPI Sale. */
export function useKpiConfigMutation() {
  const qc = useQueryClient();
  const done = (msg: string) => () => {
    qc.invalidateQueries({ queryKey: KEY });
    toast.success(msg);
  };
  const fail = (e: Error) => toast.error(e.message || "Không lưu được");
  return {
    create: useMutation({
      mutationFn: (a: { table: KpiConfigTable; data: object }) =>
        kpiSaleApi.create(a.table, a.data),
      onSuccess: done("Đã thêm"),
      onError: fail,
    }),
    update: useMutation({
      mutationFn: (a: { table: KpiConfigTable; id: number; data: object }) =>
        kpiSaleApi.update(a.table, a.id, a.data),
      onSuccess: done("Đã lưu"),
      onError: fail,
    }),
    remove: useMutation({
      mutationFn: (a: { table: KpiConfigTable; id: number }) =>
        kpiSaleApi.remove(a.table, a.id),
      onSuccess: done("Đã xoá"),
      onError: fail,
    }),
  };
}

// ── Quy tắc tính KPI + chốt tháng ───────────────────────────────────────────
export function useKpiRuleOptions() {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...CFG_KEY, "rule-options"],
    queryFn: () => kpiSaleApi.ruleOptions(),
    enabled: ready,
    staleTime: 5 * 60_000,
  });
}

export function useKpiUnits() {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...CFG_KEY, "units"],
    queryFn: () => kpiSaleApi.listUnits(),
    enabled: ready,
    placeholderData: keepPreviousData,
  });
}

export type KpiPreviewInput = {
  rule: Parameters<typeof kpiSaleApi.previewRule>[0];
  year: number;
  month: number;
};

/** Khách / hoá đơn khớp điều kiện đang nhập; null = chưa bấm "Xem thử". */
export function useKpiRulePreview(input: KpiPreviewInput | null) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...CFG_KEY, "rule-preview", input],
    queryFn: () =>
      kpiSaleApi.previewRule(input!.rule, input!.year, input!.month),
    enabled: ready && !!input,
  });
}

/** Chỉ tiêu cả năm của mọi dòng KPI. */
export function useKpiUnitTargets(year: number) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...CFG_KEY, "unit-targets", year],
    queryFn: () => kpiSaleApi.listUnitTargets(year),
    enabled: ready,
    placeholderData: keepPreviousData,
  });
}

export function useKpiRuleCheck(year: number, month: number, enabled: boolean) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...CFG_KEY, "rule-check", year, month],
    queryFn: () => kpiSaleApi.checkRules(year, month),
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useKpiLocks() {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...CFG_KEY, "locks"],
    queryFn: () => kpiSaleApi.listLocks(),
    enabled: ready,
  });
}

/**
 * Sửa quy tắc / chốt tháng: đổi số của KPI Sale, Kinh Doanh, Định Kì, Hằng Tuần nên
 * tải lại mọi báo cáo Phân tích.
 */
export function useKpiRuleMutations() {
  const qc = useQueryClient();
  const done = (msg: string) => () => {
    qc.invalidateQueries({ queryKey: ["reports", "analytics"] });
    toast.success(msg);
  };
  const fail = (e: Error) => toast.error(e.message || "Không lưu được");
  const opts = (msg: string) => ({ onSuccess: done(msg), onError: fail });
  return {
    saveUnit: useMutation({
      mutationFn: (a: {
        id?: number;
        data: {
          name?: string;
          userId?: number;
          isActive?: boolean;
          note?: string | null;
        };
      }) =>
        a.id
          ? kpiSaleApi.updateUnit(a.id, a.data)
          : kpiSaleApi.createUnit(a.data),
      ...opts("Đã lưu dòng KPI"),
    }),
    reorderUnits: useMutation({
      mutationFn: (ids: number[]) => kpiSaleApi.reorderUnits(ids),
      ...opts("Đã đổi thứ tự"),
    }),
    removeUnit: useMutation({
      mutationFn: (id: number) => kpiSaleApi.removeUnit(id),
      ...opts("Đã xoá dòng KPI"),
    }),
    saveRule: useMutation({
      mutationFn: (a: { id?: number; data: Partial<Omit<KpiRule, "id">> }) =>
        a.id
          ? kpiSaleApi.updateRule(a.id, a.data)
          : kpiSaleApi.createRule(a.data),
      ...opts("Đã lưu điều kiện"),
    }),
    removeRule: useMutation({
      mutationFn: (id: number) => kpiSaleApi.removeRule(id),
      ...opts("Đã xoá điều kiện"),
    }),
    saveTargets: useMutation({
      mutationFn: (a: {
        id: number;
        year: number;
        values: Omit<KpiUnitTarget, "unitId">[];
      }) => kpiSaleApi.saveUnitTargets(a.id, a.year, a.values),
      ...opts("Đã lưu KPI"),
    }),
    lockMonth: useMutation({
      mutationFn: (a: { year: number; month: number }) =>
        kpiSaleApi.lockMonth(a.year, a.month),
      ...opts("Đã chốt tháng"),
    }),
    unlockMonth: useMutation({
      mutationFn: (a: { year: number; month: number }) =>
        kpiSaleApi.unlockMonth(a.year, a.month),
      ...opts("Đã mở chốt tháng"),
    }),
  };
}
