import { useAnalyticsQuery } from "@/lib/hooks/analyticsQuery";
import { useAnalyticsConfigMutation } from "@/lib/hooks/useAnalyticsReports";
import {
  expenseGroupApi,
  type ExpenseGroupKey,
} from "@/lib/api/analytics-expense-groups";
import { useAuthStore } from "@/lib/store/auth";

/** Phân tích › Cấu hình › Nhóm chi phí: khoản mục → nhóm của báo cáo Lãi thuần. */
export function useExpenseGroups() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  return useAnalyticsQuery({
    queryKey: ["reports", "analytics", "config", "expense-groups"],
    queryFn: () => expenseGroupApi.list(),
    enabled: hasHydrated && isAuthenticated,
  });
}

/** Lưu xong làm mới mọi số Phân tích (gồm Lãi thuần) — backend cũng xoá cache báo cáo. */
export function useSetExpenseGroup() {
  return useAnalyticsConfigMutation(
    (d: { item: string; group: ExpenseGroupKey | null }) =>
      expenseGroupApi.set(d),
    "Đã lưu nhóm chi phí",
  );
}
