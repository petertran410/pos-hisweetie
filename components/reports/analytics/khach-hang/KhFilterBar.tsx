"use client";

import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import {
  FilterMultiSelect,
  FilterSearchableSelect,
} from "@/components/ui/filters";
import {
  hasSalesScope,
  type AnalyticsMetric,
} from "@/lib/api/analytics-reports";
import type {
  KhFilterOptions,
  KhFilters,
} from "@/lib/api/analytics-khach-hang";
import { useKdOptions } from "@/lib/hooks/useAnalyticsKinhDoanh";
import { METRIC_OPTIONS } from "../analyticsFormat";
import { CustomerStrip } from "../kinh-doanh/CustomerStrip";
import { SalesScopeRow } from "../kinh-doanh/SalesScopeRow";
import { AnalyticsSelect } from "@/components/reports/analytics/shared/AnalyticsSelect";

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: `Tháng ${i + 1}`,
}));

interface Props {
  filters: KhFilters;
  onChange: (f: KhFilters) => void;
  options?: KhFilterOptions;
  /** Tính toán bởi (view_by). Bỏ trống = trang không có slicer này. */
  metric?: AnalyticsMetric;
  onMetricChange?: (m: AnalyticsMetric) => void;
  /** Trang cần đúng 1 tháng (SELECTEDVALUE(dim_date[MonthStartDate])). */
  singleMonth?: boolean;
  /** Điều khiển riêng của trang (vd "Chọn Tuần"), đặt ở hàng đầu. */
  extra?: ReactNode;
  /** false = không hiện dải Công nợ + Khách key (trang đã có dải ở thanh lọc khác). */
  strip?: boolean;
}

/**
 * Thanh lọc các tab VIP / Key PerSale / Khách Mới / Repeat: cùng bộ lọc với các tab Kinh Doanh
 * (KdFilterBar — Phạm vi loại hàng, Thương hiệu, Danh mục hàng, Tên sản phẩm; chọn nhiều, cùng danh sách chọn).
 */
export function KhFilterBar({
  filters,
  onChange,
  options,
  metric,
  onMetricChange,
  singleMonth = false,
  extra,
  strip = true,
}: Props) {
  const { data: kd } = useKdOptions();
  const set = (patch: Partial<KhFilters>) => onChange({ ...filters, ...patch });
  const str = (v?: string | number) =>
    v === undefined || v === null ? "" : String(v);
  const strOpts = (list: string[] = []) =>
    list.map((v) => ({ value: v, label: v }));
  /** Mảng rỗng → bỏ tham số. */
  const list = (vals: string[]) => (vals.length ? vals : undefined);

  const hasExtra =
    hasSalesScope(filters) ||
    !!filters.productTypes?.length ||
    !!filters.brands?.length ||
    !!filters.categories?.length ||
    !!filters.productCodes?.length ||
    (!singleMonth && !!filters.months?.length);

  const yearOptions = (options?.years ?? [filters.year])
    .slice()
    .reverse()
    .map((y) => ({ key: String(y), label: `Năm ${y}` }));

  return (
    <>
      <div className="dt-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <AnalyticsSelect
            options={yearOptions}
            value={String(filters.year)}
            onChange={(k) => set({ year: Number(k) })}
            className="w-36"
          />
          <div className="w-44">
            {singleMonth ? (
              <FilterSearchableSelect
                options={MONTH_OPTIONS}
                value={str(filters.months?.[0])}
                onChange={(v) => v && set({ months: [Number(v)] })}
                allowDeselect={false}
                showClearOption={false}
                placeholder="Chọn tháng"
              />
            ) : (
              <FilterMultiSelect
                options={MONTH_OPTIONS}
                values={(filters.months ?? []).map(String)}
                onChange={(vals) =>
                  set({ months: vals.map(Number).sort((a, b) => a - b) })
                }
                placeholder="Cả năm"
                multiLabel={(n) => `${n} tháng`}
              />
            )}
          </div>
          {metric && onMetricChange && (
            <div className="dt-seg">
              {METRIC_OPTIONS.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  data-on={metric === o.key}
                  onClick={() => onMetricChange(o.key)}>
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {extra}
          <div className="flex-1" />
          {hasExtra && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  year: filters.year,
                  months: singleMonth ? filters.months : undefined,
                })
              }
              className="inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-2 rounded-lg hover:bg-gray-50"
              style={{ color: "var(--dt-text-secondary)" }}>
              <RotateCcw className="w-3.5 h-3.5" />
              Xoá lọc
            </button>
          )}
        </div>

        <SalesScopeRow filters={filters} onChange={set} />
        <div className="grid gap-2.5 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          <FilterMultiSelect
            options={strOpts(kd?.productTypes)}
            values={filters.productTypes ?? []}
            onChange={(vals) => set({ productTypes: list(vals) })}
            placeholder="Phạm vi loại hàng: Tất cả"
            multiLabel={(n) => `${n} loại hàng`}
          />
          <FilterMultiSelect
            options={strOpts(kd?.brands)}
            values={filters.brands ?? []}
            onChange={(vals) => set({ brands: list(vals) })}
            placeholder="Thương hiệu: Tất cả"
            multiLabel={(n) => `${n} thương hiệu`}
          />
          <FilterMultiSelect
            options={strOpts(kd?.categories)}
            values={filters.categories ?? []}
            onChange={(vals) => set({ categories: list(vals) })}
            placeholder="Danh mục hàng: Tất cả"
            multiLabel={(n) => `${n} danh mục`}
          />
          {/* Ô dài như KdFilterBar: trọn hàng ở màn hình vừa, 2 cột khi đủ rộng. */}
          <div className="col-span-2 md:col-span-3 xl:col-span-2">
            <FilterMultiSelect
              options={(kd?.products ?? []).map((p) => ({
                value: p.code,
                label: p.name,
                hint: p.code,
              }))}
              values={filters.productCodes ?? []}
              onChange={(vals) => set({ productCodes: list(vals) })}
              placeholder="Tên sản phẩm: Tất cả"
              searchPlaceholder="Tìm tên sản phẩm..."
              multiLabel={(n) => `${n} sản phẩm`}
            />
          </div>
        </div>
      </div>
      {strip && <CustomerStrip filters={filters} />}
    </>
  );
}
