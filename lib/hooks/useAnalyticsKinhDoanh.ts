import { keepPreviousData } from "@tanstack/react-query";
import { useAnalyticsQuery } from "@/lib/hooks/analyticsQuery";
import {
  analyticsKdApi,
  CustomerSection,
  DkFilters,
  DkUnit,
  KdFilters,
  PivotParams,
} from "@/lib/api/analytics-kinh-doanh";
import { salesScopeOf } from "@/lib/api/analytics-reports";
import { useAuthStore } from "@/lib/store/auth";

// Hook cho Phân tích › Kinh Doanh (BC Định Kì, Khách Hàng, Sản Phẩm, Đối Thủ).

function useReady() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  return hasHydrated && isAuthenticated;
}

const KEY = ["reports", "analytics", "kinh-doanh"] as const;

/** Backend Kinh Doanh không dùng metric (chỉ đổi cách hiển thị) → bỏ khỏi khoá cache. */
function withoutMetric(params: unknown): unknown {
  if (!params || typeof params !== "object" || Array.isArray(params))
    return params;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params as Record<string, unknown>)) {
    if (k === "metric") continue;
    out[k] =
      v && typeof v === "object" && !Array.isArray(v) && "metric" in v
        ? withoutMetric(v)
        : v;
  }
  return out;
}

/** Query dùng chung của Kinh Doanh. */
function useKdQuery<T>(
  name: string,
  params: unknown,
  fn: () => Promise<T>,
  enabled = true,
) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, name, withoutMetric(params)],
    queryFn: fn,
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

const NO_PARENT_REPS: Record<string, string> = {};

/** Khách cha → người đại diện (từ /kinh-doanh/options) cho cột Người đại diện của bảng theo khách cha. */
export function useKdParentReps(): Record<string, string> {
  const { data } = useKdOptions();
  return data?.parentReps ?? NO_PARENT_REPS;
}

export function useKdOptions(enabled = true) {
  const ready = useReady();
  return useAnalyticsQuery({
    queryKey: [...KEY, "options"],
    queryFn: () => analyticsKdApi.options(),
    enabled: ready && enabled,
    staleTime: 5 * 60_000,
  });
}

/**
 * Danh sách của ô lọc Khách hàng, tìm ở server theo luật tìm khách chung. search = null: ô chưa mở
 * → chưa tải. searching: chưa có kết quả của đúng chữ đang gõ (rows rỗng, không trả kết quả cũ).
 */
export function useKdCustomerSearch(
  search: string | null,
  keyCustomer?: KdFilters["keyCustomer"],
) {
  const ready = useReady();
  const text = search?.trim() ?? "";
  const { data, isError } = useAnalyticsQuery({
    queryKey: [...KEY, "tim-khach", text, keyCustomer ?? null],
    queryFn: async () => ({
      text,
      keyCustomer,
      ...(await analyticsKdApi.searchCustomers({
        search: text || undefined,
        keyCustomer,
      })),
    }),
    enabled: ready && search !== null,
  });
  const current =
    data?.text === text && data.keyCustomer === keyCustomer ? data : undefined;
  return {
    rows: current?.rows ?? [],
    total: current?.total ?? 0,
    searching: !current && !isError,
    isError,
  };
}

/** Mã + tên các khách đang chọn ở ô lọc Khách hàng. */
export function useKdSelectedCustomers(ids?: number[]) {
  const ready = useReady();
  const { data } = useAnalyticsQuery({
    queryKey: [...KEY, "khach-dang-chon", ids ?? []],
    queryFn: () => analyticsKdApi.searchCustomers({ customerIds: ids }),
    enabled: ready && !!ids?.length,
    placeholderData: keepPreviousData,
  });
  return ids?.length ? data?.rows : undefined;
}

/** Công nợ là số hiện tại: chỉ gửi bộ lọc khách / người bán → đổi kỳ, đổi hàng không tải lại. */
const debtParams = (f: KdFilters): KdFilters => ({
  ...salesScopeOf(f),
  year: new Date().getFullYear(),
  customerGroupId: f.customerGroupId,
  representatives: f.representatives,
});

/** Thẻ Công nợ khách hàng (quyền Công nợ khách hàng). */
export function useKdDebtSummary(f: KdFilters, enabled = true) {
  const p = debtParams(f);
  return useKdQuery("cong-no", p, () => analyticsKdApi.debtSummary(p), enabled);
}

/** Bảng Chi tiết công nợ theo từng khách. */
export function useKdDebtRows(f: KdFilters) {
  const p = debtParams(f);
  return useKdQuery("cong-no-chi-tiet", p, () => analyticsKdApi.debtRows(p));
}

/** Số khách key có mua trong kỳ; dk: kỳ của BC Định Kì (tuần / tháng / quý / năm). */
export function useKdKeyCustomers(
  f: KdFilters,
  dk?: { unit: DkUnit; refDate?: string },
) {
  // axis chỉ đổi trục biểu đồ, không đổi số khách → bỏ để không tải lại.
  const p = { ...f, ...dk, axis: undefined };
  return useKdQuery("khach-key", p, () =>
    dk
      ? analyticsKdApi.periodicKeyCustomers({ ...p, unit: dk.unit })
      : analyticsKdApi.keyCustomers(p),
  );
}

/** BC Định Kì › Tóm tắt + Kinh doanh (cùng 1 khoá: 2 tab dùng chung cache). */
export function useBcDinhKiSales(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-kinh-doanh",
    f,
    () => analyticsKdApi.periodicSales(f),
    enabled,
  );
}

/** BC Định Kì: lợi nhuận gộp theo kỳ — chỉ gọi khi có quyền Quản Trị. */
export function useBcDinhKiProfit(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-loi-nhuan",
    f,
    () => analyticsKdApi.periodicProfit(f),
    enabled,
  );
}

/** BC Định Kì › Kho: tồn kho & xuất nhập (quyền Xuất nhập tồn). */
export function useBcDinhKiStock(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-kho-ton",
    f,
    () => analyticsKdApi.periodicStock(f),
    enabled,
  );
}

/** BC Định Kì › Kho: hao hụt (quyền Hàng huỷ). */
export function useBcDinhKiStockLosses(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-kho-hao-hut",
    f,
    () => analyticsKdApi.periodicStockLosses(f),
    enabled,
  );
}

/** BC Định Kì › Kho: cảnh báo kho (quyền Thu mua / Chuyển kho). */
export function useBcDinhKiStockAlerts(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-kho-canh-bao",
    f,
    () => analyticsKdApi.periodicStockAlerts(f),
    enabled,
  );
}

/** BC Định Kì › Tài chính: lãi thuần (quyền Quản Trị). */
export function useBcDinhKiNetProfit(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-lai-thuan",
    f,
    () => analyticsKdApi.periodicFinance(f),
    enabled,
  );
}

/** BC Định Kì › Tài chính: sổ quỹ + quỹ nội bộ (quyền Báo cáo tài chính). */
export function useBcDinhKiCash(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-tien",
    f,
    () => analyticsKdApi.periodicCash(f),
    enabled,
  );
}

/** BC Định Kì › Tài chính: công nợ phải thu (quyền Báo cáo công nợ khách). */
export function useBcDinhKiReceivables(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-phai-thu",
    f,
    () => analyticsKdApi.periodicReceivables(f),
    enabled,
  );
}

/** BC Định Kì › Tài chính: công nợ phải trả (quyền Báo cáo công nợ NCC). */
export function useBcDinhKiPayables(f: DkFilters, enabled = true) {
  return useKdQuery(
    "bc-dinh-ki-phai-tra",
    f,
    () => analyticsKdApi.periodicPayables(f),
    enabled,
  );
}

export function useKdPivot(f: KdFilters, p: PivotParams, enabled = true) {
  return useKdQuery(
    "pivot",
    { ...f, ...p },
    () => analyticsKdApi.pivot(f, p),
    enabled,
  );
}

export function useKdCustomer(
  f: KdFilters,
  section: CustomerSection,
  extra?: { unit?: "base" | "bulk"; demandCustomer?: string },
  enabled = true,
) {
  return useKdQuery(
    "khach-hang",
    { ...f, ...extra, section },
    () => analyticsKdApi.customer(f, section, extra),
    enabled,
  );
}

export function useKdChurn(f: KdFilters, group: string, enabled = true) {
  return useKdQuery(
    "khach-hang-churn",
    { ...f, group },
    () => analyticsKdApi.churn(f, group),
    enabled,
  );
}

export function useKdProduct(f: KdFilters) {
  return useKdQuery("san-pham", f, () => analyticsKdApi.product(f));
}

export function useKdInventory(f: KdFilters, enabled = true) {
  return useKdQuery(
    "san-pham-ton-kho",
    f,
    () => analyticsKdApi.inventory(f),
    enabled,
  );
}

export function useKdCompetitor(f: KdFilters) {
  return useKdQuery("doi-thu", f, () => analyticsKdApi.competitor(f));
}
