"use client";

import type { ReactNode } from "react";
import { Lock, RotateCcw } from "lucide-react";
import { FilterMultiSelect } from "@/components/ui/filters";
import type {
  KpiSaleFilters,
  KpiSaleOptions,
} from "@/lib/api/analytics-kpi-sale";
import { currentMonthFilter, kpiMonthOptions } from "./kpiFormat";
import { AnalyticsSelect } from "@/components/reports/analytics/shared/AnalyticsSelect";
import { formatDate, formatNumber } from "@/lib/utils";

/**
 * Bộ lọc chung của KPI Sale: Năm, Tháng (mặc định tháng hiện tại, chỉ có từ 11/2026),
 * dòng KPI. `extra` = các slicer riêng của từng trang.
 */
export function KpiSaleFilters<F extends KpiSaleFilters>({
  filters,
  onChange,
  options,
  userLabel = "Dòng KPI",
  showMonths = true,
  extra,
  hasExtra = false,
  onReset,
}: {
  filters: F;
  onChange: (f: F) => void;
  options?: KpiSaleOptions;
  userLabel?: string;
  showMonths?: boolean;
  extra?: ReactNode;
  hasExtra?: boolean;
  onReset?: () => void;
}) {
  const set = (patch: Partial<F>) => onChange({ ...filters, ...patch });
  const yearOptions = (options?.years ?? [filters.year])
    .slice()
    .reverse()
    .map((y) => ({ key: String(y), label: `Năm ${y}` }));
  const now = currentMonthFilter();
  const isDefault =
    filters.year === now.year &&
    (!showMonths || filters.months?.join() === now.months.join());
  const dirty = hasExtra || !isDefault || !!filters.users?.length;
  const setYear = (year: number) =>
    set({
      year,
      months: showMonths && year === now.year ? now.months : undefined,
    } as Partial<F>);

  return (
    <div className="dt-panel p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <AnalyticsSelect
          options={yearOptions}
          value={String(filters.year)}
          onChange={(k) => setYear(Number(k))}
          className="w-36"
        />
        {showMonths && (
          <div className="w-44">
            <FilterMultiSelect
              options={kpiMonthOptions(filters.year, options?.rulesFrom)}
              values={(filters.months ?? []).map(String)}
              onChange={(vals) =>
                set({
                  months: vals.map(Number).sort((a, b) => a - b),
                } as Partial<F>)
              }
              placeholder="Tháng: Tất cả"
              multiLabel={(n) => `${n} tháng`}
            />
          </div>
        )}
        <div className="w-60">
          <FilterMultiSelect
            options={(options?.users ?? []).map((u) => ({
              value: u.code,
              label: u.name,
            }))}
            values={filters.users ?? []}
            onChange={(vals) => set({ users: vals } as Partial<F>)}
            placeholder={`${userLabel}: Tất cả`}
            multiLabel={(n) => `${userLabel}: ${formatNumber(n)} người`}
          />
        </div>
        {options?.restricted && (
          <span
            className="inline-flex items-center gap-1.5 text-[12px] px-2.5 py-1 rounded-full"
            style={{ background: "#FBF3DF", color: "#7A5F1E" }}
            title="Bạn chỉ xem được khách và chỉ tiêu của mình (và khách chưa có người phụ trách)">
            <Lock className="w-3.5 h-3.5" />
            Chỉ số liệu của bạn
          </span>
        )}
        <div className="flex-1" />
        {dirty && (
          <button
            type="button"
            onClick={() =>
              onReset
                ? onReset()
                : onChange({
                    ...filters,
                    ...now,
                    users: undefined,
                  })
            }
            className="inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-2 rounded-lg hover:bg-gray-50"
            style={{ color: "var(--dt-text-secondary)" }}>
            <RotateCcw className="w-3.5 h-3.5" />
            Xoá lọc
          </button>
        )}
      </div>
      {extra && (
        <div className="grid gap-2.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {extra}
        </div>
      )}
    </div>
  );
}

/** Khung tải / lỗi dùng chung cho các trang KPI Sale. */
export function KpiState({
  error,
  loading,
  children,
}: {
  error: unknown;
  loading: boolean;
  children: ReactNode;
}) {
  if (error)
    return (
      <div className="dt-panel p-6 text-center text-[13px] text-red-600">
        Không tải được báo cáo: {(error as Error).message}
      </div>
    );
  if (loading)
    return (
      <div className="space-y-3">
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(208px,1fr))]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="dt-sk h-[110px] rounded-xl" />
          ))}
        </div>
        <div className="dt-sk h-[320px] rounded-xl" />
      </div>
    );
  return <>{children}</>;
}

export function UpdatedAt({ at }: { at?: string }) {
  if (!at) return null;
  return (
    <div
      className="text-[11.5px] text-right"
      style={{ color: "var(--dt-text-muted)" }}>
      Dữ liệu cập nhật vào lúc {formatDate(at)}
    </div>
  );
}
