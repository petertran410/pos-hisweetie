"use client";

import { RotateCcw } from "lucide-react";
import {
  FilterMultiSelect,
  FilterSearchableSelect,
} from "@/components/ui/filters";
import {
  MAIN_PRODUCT_TYPES,
  OTHER_TEAM_ID,
  OTHER_TEAM_LABEL,
  SALE_CHANNEL_OPTIONS,
  hasSalesScope,
  type AnalyticsMetric,
  type SaleChannel,
} from "@/lib/api/analytics-reports";
import {
  KD_NO_REP,
  KD_NO_REP_LABEL,
  type DkUnit,
  type KdFilters,
} from "@/lib/api/analytics-kinh-doanh";
import { useAnalyticsFilterOptions } from "@/lib/hooks/useAnalyticsReports";
import { useKdOptions } from "@/lib/hooks/useAnalyticsKinhDoanh";
import { METRIC_OPTIONS } from "../analyticsFormat";
import { CustomerStrip } from "./CustomerStrip";
import { SalesScopeRow } from "./SalesScopeRow";
import { AnalyticsSelect } from "@/components/reports/analytics/shared/AnalyticsSelect";

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: `Tháng ${i + 1}`,
}));

/** Các slicer có thể bật trên từng trang (đúng slicer của trang Power BI). */
export type KdFilterKey =
  | "months"
  | "metric"
  | "saleTeam"
  | "customerGroup"
  | "customerType"
  | "productGroup"
  | "visualProductGroup"
  | "productType"
  | "brand"
  | "category"
  | "product"
  | "parent"
  | "region"
  | "specialGroup"
  /** Phạm vi sổ bán hàng: loại hàng (chọn nhiều) + nút Hàng chính / Mọi loại hàng + bỏ / gồm nội bộ. */
  | "scope"
  /** Chỉ ô "Phạm vi loại hàng" (chọn nhiều, ở hàng ô hàng hóa), không kèm 2 nhóm nút của "scope". */
  | "productTypes"
  /** Bản chọn nhiều của brand / category / product. */
  | "brands"
  | "categories"
  /** Nguồn gốc hàng hoá (danh mục cấp 2), chọn nhiều. */
  | "origins"
  | "products"
  /** Người đại diện (đại lý ĐLCL Lermao), chọn nhiều. */
  | "representatives"
  | "channel";

interface Props {
  filters: KdFilters;
  onChange: (f: KdFilters) => void;
  show: KdFilterKey[];
  /** Ghi chú nhỏ bên phải (vd phạm vi áp dụng của bộ lọc). */
  note?: string;
  /** Thay danh sách chỉ số (vd thêm Lợi nhuận / Biên LN khi có quyền Quản trị). */
  metrics?: { key: string; label: string }[];
  /** Chỉ số đang chọn khi trang giữ riêng (vd Lợi nhuận — KdFilters chỉ có chỉ số bán hàng). */
  metric?: string;
  onMetricChange?: (key: string) => void;
  /**
   * Bộ lọc của dải Công nợ + Khách key khi khác bộ lọc của thanh (vd nhóm khách chọn bằng tab con);
   * false = không hiện dải (phần của trang không theo bộ lọc khách).
   */
  strip?: KdFilters | false;
  /** BC Định Kì: kỳ của dải Khách key (tuần / tháng / quý / năm chứa ngày mốc). */
  dk?: { unit: DkUnit; refDate?: string };
}

/** Số cột lưới hàng ô lọc (class viết sẵn để Tailwind giữ lại). */
const XL_COLS: Record<number, string> = {
  2: "xl:grid-cols-2",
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

/** Slicer lấy danh sách từ /kinh-doanh/options (các slicer khác dùng filter-options chung). */
const KD_OPTION_KEYS: KdFilterKey[] = [
  "scope",
  "productTypes",
  "brands",
  "categories",
  "origins",
  "products",
  "representatives",
  "customerType",
  "specialGroup",
  "parent",
  "productType",
  "brand",
  "category",
  "product",
];

/**
 * Thanh lọc các trang Kinh Doanh (thay slicer Power BI). Mọi trang đều có hàng ô lọc khách / người bán
 * (SalesScopeRow) và dải Công nợ khách hàng + Số khách key (CustomerStrip) ngay dưới thanh.
 */
export function KdFilterBar({
  filters,
  onChange,
  show,
  note,
  metrics,
  metric,
  onMetricChange,
  strip,
  dk,
}: Props) {
  const on = (k: KdFilterKey) => show.includes(k);
  const { data: base } = useAnalyticsFilterOptions();
  // Chỉ tải danh sách Kinh Doanh khi trang có slicer cần tới (vd. Đối Thủ chỉ lọc tháng).
  const { data: kd } = useKdOptions(KD_OPTION_KEYS.some(on));
  const set = (patch: Partial<KdFilters>) => onChange({ ...filters, ...patch });
  const str = (v?: string | number) =>
    v === undefined || v === null ? "" : String(v);
  const strOpts = (list: string[] = []) =>
    list.map((v) => ({ value: v, label: v }));

  const hasExtra =
    hasSalesScope(filters) ||
    !!filters.months?.length ||
    filters.saleTeamId !== undefined ||
    !!filters.productTypes?.length ||
    filters.excludeInternal === false ||
    !!filters.channel ||
    !!filters.customerGroupId ||
    !!filters.customerType ||
    !!filters.productGroup ||
    !!filters.visualProductGroup ||
    !!filters.productType ||
    !!filters.brand ||
    !!filters.category ||
    !!filters.productCode ||
    !!filters.brands?.length ||
    !!filters.categories?.length ||
    !!filters.origins?.length ||
    !!filters.productCodes?.length ||
    !!filters.representatives?.length ||
    !!filters.parentName ||
    !!filters.region ||
    !!filters.specialGroup;

  const yearOptions = (base?.years ?? [filters.year])
    .slice()
    .reverse()
    .map((y) => ({ key: String(y), label: `Năm ${y}` }));

  // wide: ô dài gấp đôi (Tên sản phẩm chọn nhiều).
  const selects: { key: KdFilterKey; el: React.ReactNode; wide?: boolean }[] = [
    {
      key: "saleTeam",
      el: (
        <FilterSearchableSelect
          options={[
            ...(base?.saleTeams ?? []).map((t) => ({
              value: String(t.id),
              label: t.name,
            })),
            { value: String(OTHER_TEAM_ID), label: OTHER_TEAM_LABEL },
          ]}
          value={str(filters.saleTeamId)}
          onChange={(v) =>
            set({ saleTeamId: v === "" ? undefined : Number(v) })
          }
          placeholder="Nhóm bán: Tất cả"
        />
      ),
    },
    {
      key: "channel",
      el: (
        <FilterSearchableSelect
          options={SALE_CHANNEL_OPTIONS}
          value={str(filters.channel)}
          onChange={(v) => set({ channel: (v || undefined) as SaleChannel })}
          placeholder="Kênh bán: Tất cả"
        />
      ),
    },
    {
      key: "customerType",
      el: (
        <FilterSearchableSelect
          options={strOpts(kd?.customerTypes)}
          value={str(filters.customerType)}
          onChange={(v) => set({ customerType: v || undefined })}
          placeholder="Nhóm khách: Tất cả"
        />
      ),
    },
    {
      key: "customerGroup",
      el: (
        <FilterSearchableSelect
          options={(base?.customerGroups ?? []).map((g) => ({
            value: String(g.id),
            label: g.name,
          }))}
          value={str(filters.customerGroupId)}
          onChange={(v) => set({ customerGroupId: v ? Number(v) : undefined })}
          placeholder="Nhóm đặc biệt: Tất cả"
        />
      ),
    },
    {
      key: "specialGroup",
      el: (
        <FilterSearchableSelect
          options={strOpts(kd?.specialGroups)}
          value={str(filters.specialGroup)}
          onChange={(v) => set({ specialGroup: v || undefined })}
          placeholder="Nhóm khách đặc biệt: Tất cả"
        />
      ),
    },
    {
      key: "parent",
      el: (
        <FilterSearchableSelect
          options={strOpts(kd?.parents)}
          value={str(filters.parentName)}
          onChange={(v) => set({ parentName: v || undefined })}
          placeholder="Tên khách cha: Tất cả"
        />
      ),
    },
    {
      key: "region",
      el: (
        <FilterSearchableSelect
          options={strOpts(base?.regions)}
          value={str(filters.region)}
          onChange={(v) => set({ region: v || undefined })}
          placeholder="Vùng miền: Tất cả"
        />
      ),
    },
    {
      key: "productGroup",
      el: (
        <FilterSearchableSelect
          options={strOpts(base?.productGroups)}
          value={str(filters.productGroup)}
          onChange={(v) => set({ productGroup: v || undefined })}
          placeholder="Nhóm hàng 2026: Tất cả"
        />
      ),
    },
    {
      key: "visualProductGroup",
      el: (
        <FilterSearchableSelect
          options={strOpts(base?.visualProductGroups)}
          value={str(filters.visualProductGroup)}
          onChange={(v) => set({ visualProductGroup: v || undefined })}
          placeholder="Nhóm hàng (sale): Tất cả"
        />
      ),
    },
    {
      key: "productType",
      el: (
        <FilterSearchableSelect
          options={strOpts(kd?.productTypes)}
          value={str(filters.productType)}
          onChange={(v) => set({ productType: v || undefined })}
          placeholder="Loại hàng: Tất cả"
        />
      ),
    },
    {
      key: "brand",
      el: (
        <FilterSearchableSelect
          options={strOpts(kd?.brands)}
          value={str(filters.brand)}
          onChange={(v) => set({ brand: v || undefined })}
          placeholder="Thương hiệu: Tất cả"
        />
      ),
    },
    {
      key: "category",
      el: (
        <FilterSearchableSelect
          options={strOpts(kd?.categories)}
          value={str(filters.category)}
          onChange={(v) => set({ category: v || undefined })}
          placeholder="Danh mục hàng: Tất cả"
        />
      ),
    },
    {
      key: "product",
      el: (
        <FilterSearchableSelect
          options={(kd?.products ?? []).map((p) => ({
            value: p.code,
            label: p.name,
          }))}
          value={str(filters.productCode)}
          onChange={(v) => set({ productCode: v || undefined })}
          placeholder="Tên sản phẩm: Tất cả"
        />
      ),
    },
    {
      key: "representatives",
      el: (
        <FilterMultiSelect
          options={[
            ...strOpts(kd?.representatives),
            { value: KD_NO_REP, label: KD_NO_REP_LABEL },
          ]}
          values={filters.representatives ?? []}
          onChange={(vals) =>
            set({ representatives: vals.length ? vals : undefined })
          }
          placeholder="Người đại diện: Tất cả"
          multiLabel={(n) => `${n} người đại diện`}
        />
      ),
    },
    {
      key: "productTypes",
      el: (
        <FilterMultiSelect
          options={strOpts(kd?.productTypes)}
          values={filters.productTypes ?? []}
          onChange={(vals) =>
            set({ productTypes: vals.length ? vals : undefined })
          }
          placeholder="Phạm vi loại hàng: Tất cả"
          multiLabel={(n) => `${n} loại hàng`}
        />
      ),
    },
    {
      key: "origins",
      el: (
        <FilterMultiSelect
          options={strOpts(kd?.origins)}
          values={filters.origins ?? []}
          onChange={(vals) => set({ origins: vals.length ? vals : undefined })}
          placeholder="Nguồn gốc: Tất cả"
          searchPlaceholder="Tìm nguồn gốc..."
          multiLabel={(n) => `${n} nguồn gốc`}
        />
      ),
    },
    {
      key: "brands",
      el: (
        <FilterMultiSelect
          options={strOpts(kd?.brands)}
          values={filters.brands ?? []}
          onChange={(vals) => set({ brands: vals.length ? vals : undefined })}
          placeholder="Thương hiệu: Tất cả"
          multiLabel={(n) => `${n} thương hiệu`}
        />
      ),
    },
    {
      key: "categories",
      el: (
        <FilterMultiSelect
          options={strOpts(kd?.categories)}
          values={filters.categories ?? []}
          onChange={(vals) =>
            set({ categories: vals.length ? vals : undefined })
          }
          placeholder="Danh mục hàng: Tất cả"
          multiLabel={(n) => `${n} danh mục`}
        />
      ),
    },
    {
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
          onChange={(vals) =>
            set({ productCodes: vals.length ? vals : undefined })
          }
          placeholder="Tên sản phẩm: Tất cả"
          searchPlaceholder="Tìm tên sản phẩm..."
          multiLabel={(n) => `${n} sản phẩm`}
        />
      ),
    },
  ];
  const visible = selects.filter((s) => on(s.key));
  // Có ô dài: lưới vừa khít số ô (ô dài = 2 cột) thay cho lưới 6 cột cố định.
  const spans = visible.reduce((n, s) => n + (s.wide ? 2 : 1), 0);
  // Màn hình vừa (3 cột): ô dài lấp phần còn lại của hàng cuối.
  const normal = visible.filter((s) => !s.wide).length;
  const mdWide = MD_SPAN[3 - (normal % 3)] ?? "md:col-span-3";
  const gridCls = visible.some((s) => s.wide)
    ? `grid-cols-2 md:grid-cols-3 ${XL_COLS[Math.min(spans, 6)] ?? "xl:grid-cols-6"}`
    : "grid-cols-2 md:grid-cols-3 xl:grid-cols-6";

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
          {on("months") && (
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
          )}
          {on("metric") && (
            <div className="dt-seg">
              {(metrics ?? METRIC_OPTIONS).map((o) => (
                <button
                  key={o.key}
                  type="button"
                  data-on={(metric ?? filters.metric ?? "amount") === o.key}
                  onClick={() =>
                    onMetricChange
                      ? onMetricChange(o.key)
                      : set({ metric: o.key as AnalyticsMetric })
                  }>
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {on("scope") && (
            <div className="w-56">
              <FilterMultiSelect
                options={strOpts(kd?.productTypes)}
                values={filters.productTypes ?? []}
                onChange={(vals) =>
                  set({ productTypes: vals.length ? vals : undefined })
                }
                placeholder="Phạm vi loại hàng: Tất cả"
                multiLabel={(n) => `${n} loại hàng`}
              />
            </div>
          )}
          {on("scope") && (
            <>
              <div className="dt-seg dt-seg-sm">
                <button
                  type="button"
                  title="Chỉ tính Hàng OEM, Hàng thương hiệu, Hàng thương mại"
                  data-on={
                    (filters.productTypes ?? []).length ===
                      MAIN_PRODUCT_TYPES.length &&
                    MAIN_PRODUCT_TYPES.every((t) =>
                      (filters.productTypes ?? []).includes(t),
                    )
                  }
                  onClick={() =>
                    set({ productTypes: [...MAIN_PRODUCT_TYPES] })
                  }>
                  Hàng chính
                </button>
                <button
                  type="button"
                  data-on={!filters.productTypes?.length}
                  onClick={() => set({ productTypes: undefined })}>
                  Mọi loại hàng
                </button>
              </div>
              <div className="dt-seg dt-seg-sm">
                <button
                  type="button"
                  title="Bỏ khách / nhân viên trong Cấu hình › Loại trừ nội bộ"
                  data-on={filters.excludeInternal !== false}
                  onClick={() => set({ excludeInternal: undefined })}>
                  Bỏ nội bộ
                </button>
                <button
                  type="button"
                  data-on={filters.excludeInternal === false}
                  onClick={() => set({ excludeInternal: false })}>
                  Gồm nội bộ
                </button>
              </div>
            </>
          )}
          <div className="flex-1" />
          {note && (
            <span
              className="text-[12px]"
              style={{ color: "var(--dt-text-muted)" }}>
              {note}
            </span>
          )}
          {hasExtra && (
            <button
              type="button"
              onClick={() =>
                onChange({ year: filters.year, metric: filters.metric })
              }
              className="inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-2 rounded-lg hover:bg-gray-50"
              style={{ color: "var(--dt-text-secondary)" }}>
              <RotateCcw className="w-3.5 h-3.5" />
              Xoá lọc
            </button>
          )}
        </div>
        <SalesScopeRow filters={filters} onChange={set} />
        {visible.length > 0 && (
          <div className={`grid gap-2.5 ${gridCls}`}>
            {visible.map((s) => (
              <div
                key={s.key}
                // Ô dài: trọn hàng ở màn hình vừa, 2 cột khi đủ rộng để cả hàng nằm 1 dòng.
                className={
                  s.wide ? `col-span-2 ${mdWide} xl:col-span-2` : undefined
                }>
                {s.el}
              </div>
            ))}
          </div>
        )}
      </div>
      {strip !== false && <CustomerStrip filters={strip ?? filters} dk={dk} />}
    </>
  );
}
