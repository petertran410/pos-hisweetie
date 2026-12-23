"use client";

import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { FilterMultiSelect } from "@/components/ui/filters";
import type {
  DlclFilters,
  DlclOptions,
} from "@/lib/api/analytics-khach-hang-dlcl";
import { KD_NO_REP, KD_NO_REP_LABEL } from "@/lib/api/analytics-kinh-doanh";
import { hasSalesScope, salesScopeOf } from "@/lib/api/analytics-reports";
import { useKdOptions } from "@/lib/hooks/useAnalyticsKinhDoanh";
import { METRIC_OPTIONS } from "../analyticsFormat";
import { CustomerStrip } from "../kinh-doanh/CustomerStrip";
import { SalesScopeRow } from "../kinh-doanh/SalesScopeRow";
import { AnalyticsSelect } from "@/components/reports/analytics/shared/AnalyticsSelect";

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: `Tháng ${i + 1}`,
}));

/** Ô lọc hàng (chọn nhiều, như KdFilterBar) có thể tắt theo trang (vd trang có filter cố định). */
export type DlclSlicer = "productTypes" | "brands" | "categories" | "products";

/** Số cột lưới (class viết sẵn để Tailwind giữ lại). */
const XL_COLS: Record<number, string> = {
  3: "xl:grid-cols-3",
  4: "xl:grid-cols-4",
  5: "xl:grid-cols-5",
  6: "xl:grid-cols-6",
};
const MD_SPAN: Record<number, string> = {
  1: "md:col-span-1",
  2: "md:col-span-2",
  3: "md:col-span-3",
};

interface Props {
  filters: DlclFilters;
  onChange: (f: DlclFilters) => void;
  options?: DlclOptions;
  /** Ẩn "Tính toán bởi" (trang không dùng switch_dynamics_metrics). */
  hideMetric?: boolean;
  /** Chọn nhiều năm (trang Xuất Data). */
  multiYear?: boolean;
  hide?: DlclSlicer[];
  /** Phần tử thêm ở hàng đầu (vd chọn cột đại lý). */
  extra?: ReactNode;
  /** Giá trị giữ nguyên khi "Xoá lọc". */
  keep?: (keyof DlclFilters)[];
  /** Hiện ở cuối hàng đầu (kỳ đang xem, đang tải…). */
  status?: ReactNode;
  /** Hiện ô Người đại diện (các trang ĐLCL). */
  withRep?: boolean;
}

/** Thanh lọc các trang ĐLCL / Biên Thương Mại / Chi Tiết / Xuất Data (thay slicer Power BI). */
export function DlclFilterBar({
  filters,
  onChange,
  options,
  hideMetric,
  multiYear,
  hide = [],
  extra,
  keep = [],
  status,
  withRep,
}: Props) {
  // Danh sách hàng: cùng nguồn với các tab Kinh Doanh.
  const { data: kd } = useKdOptions();
  const set = (patch: Partial<DlclFilters>) =>
    onChange({ ...filters, ...patch });
  const strOpts = (list: string[] = []) =>
    list.map((v) => ({ value: v, label: v }));
  /** Mảng rỗng → bỏ tham số. */
  const list = (vals: string[]) => (vals.length ? vals : undefined);
  const on = (s: DlclSlicer) => !hide.includes(s);

  const years = (options?.years ?? [filters.year]).slice().reverse();
  const hasExtra =
    hasSalesScope(filters) ||
    !!filters.months?.length ||
    !!filters.representatives?.length ||
    !!filters.productTypes?.length ||
    !!filters.brands?.length ||
    !!filters.categories?.length ||
    !!filters.productCodes?.length;

  // Hàng ô lọc: Người đại diện (nếu có) + ô hàng; Tên sản phẩm là ô dài (2 cột) như KdFilterBar.
  const cells: { key: string; el: ReactNode; wide?: boolean }[] = [];
  if (withRep)
    cells.push({
      key: "rep",
      el: (
        <FilterMultiSelect
          options={[
            ...strOpts(options?.representatives),
            { value: KD_NO_REP, label: KD_NO_REP_LABEL },
          ]}
          values={filters.representatives ?? []}
          onChange={(vals) => set({ representatives: list(vals) })}
          placeholder="Người đại diện: Tất cả"
          multiLabel={(n) => `${n} người đại diện`}
        />
      ),
    });
  if (on("productTypes"))
    cells.push({
      key: "productTypes",
      el: (
        <FilterMultiSelect
          options={strOpts(kd?.productTypes)}
          values={filters.productTypes ?? []}
          onChange={(vals) => set({ productTypes: list(vals) })}
          placeholder="Phạm vi loại hàng: Tất cả"
          multiLabel={(n) => `${n} loại hàng`}
        />
      ),
    });
  if (on("brands"))
    cells.push({
      key: "brands",
      el: (
        <FilterMultiSelect
          options={strOpts(kd?.brands)}
          values={filters.brands ?? []}
          onChange={(vals) => set({ brands: list(vals) })}
          placeholder="Thương hiệu: Tất cả"
          multiLabel={(n) => `${n} thương hiệu`}
        />
      ),
    });
  if (on("categories"))
    cells.push({
      key: "categories",
      el: (
        <FilterMultiSelect
          options={strOpts(kd?.categories)}
          values={filters.categories ?? []}
          onChange={(vals) => set({ categories: list(vals) })}
          placeholder="Danh mục hàng: Tất cả"
          multiLabel={(n) => `${n} danh mục`}
        />
      ),
    });
  if (on("products"))
    cells.push({
      key: "products",
      wide: true,
      el: (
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
      ),
    });
  const spans = cells.reduce((n, c) => n + (c.wide ? 2 : 1), 0);
  const normal = cells.filter((c) => !c.wide).length;
  const mdWide = MD_SPAN[3 - (normal % 3)] ?? "md:col-span-3";

  const reset = () => {
    const next: DlclFilters = { year: filters.year };
    for (const k of [
      "metric",
      "axis",
      "columns",
      "years",
      ...keep,
    ] as (keyof DlclFilters)[]) {
      if (filters[k] !== undefined)
        (next as unknown as Record<string, unknown>)[k] = filters[k];
    }
    onChange(next);
  };

  return (
    <>
      <div className="dt-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {multiYear ? (
            <div className="w-44">
              <FilterMultiSelect
                options={years.map((y) => ({
                  value: String(y),
                  label: `Năm ${y}`,
                }))}
                values={(filters.years?.length
                  ? filters.years
                  : [filters.year]
                ).map(String)}
                onChange={(vals) => {
                  const ys = vals.map(Number).sort((a, b) => a - b);
                  if (!ys.length) return;
                  set({ years: ys, year: ys[ys.length - 1] });
                }}
                placeholder="Chọn năm"
                multiLabel={(n) => `${n} năm`}
              />
            </div>
          ) : (
            <AnalyticsSelect
              options={years.map((y) => ({
                key: String(y),
                label: `Năm ${y}`,
              }))}
              value={String(filters.year)}
              onChange={(k) => set({ year: Number(k) })}
              className="w-36"
            />
          )}
          <div className="w-44">
            <FilterMultiSelect
              options={MONTH_OPTIONS}
              values={(filters.months ?? []).map(String)}
              onChange={(vals) =>
                set({ months: vals.map(Number).sort((a, b) => a - b) })
              }
              placeholder="Cả năm"
              multiLabel={(n) => `${n} tháng`}
            />
          </div>
          {!hideMetric && (
            <div className="dt-seg" title="Tính toán bởi">
              {METRIC_OPTIONS.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  data-on={(filters.metric ?? "amount") === o.key}
                  onClick={() => set({ metric: o.key })}>
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {extra}
          <div className="flex-1" />
          {status}
          {hasExtra && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-2 rounded-lg hover:bg-gray-50"
              style={{ color: "var(--dt-text-secondary)" }}>
              <RotateCcw className="w-3.5 h-3.5" />
              Xoá lọc
            </button>
          )}
        </div>

        <SalesScopeRow filters={filters} onChange={set} />
        {cells.length > 0 && (
          <div
            className={`grid gap-2.5 grid-cols-2 md:grid-cols-3 ${XL_COLS[Math.min(spans, 6)] ?? "xl:grid-cols-6"}`}>
            {cells.map((c) => (
              <div
                key={c.key}
                // Ô dài: trọn phần còn lại của hàng ở màn hình vừa, 2 cột khi đủ rộng.
                className={
                  c.wide ? `col-span-2 ${mdWide} xl:col-span-2` : undefined
                }>
                {c.el}
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Chọn nhiều năm (Xuất Data): số khách key tính theo năm gần nhất đang chọn. */}
      <CustomerStrip
        filters={{
          ...salesScopeOf(filters),
          year: filters.year,
          months: filters.months,
          productTypes: filters.productTypes,
          brands: filters.brands,
          categories: filters.categories,
          productCodes: filters.productCodes,
          representatives: filters.representatives,
        }}
      />
    </>
  );
}
