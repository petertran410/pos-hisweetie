"use client";

import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { DatePickerInput } from "@/components/ui/DatePickerInput";
import {
  FilterMultiSelect,
  FilterSearchableSelect,
} from "@/components/ui/filters";
import type {
  StockState,
  TonKhoFilterOptions,
  TonKhoFilters,
} from "@/lib/api/analytics-ton-kho";
import { optionLabel } from "../mua-hang/muaHangFormat";
import { endOfLastMonth, shiftDay, todayVn } from "./tonKhoDate";

const STOCK_OPTIONS: { value: StockState; label: string }[] = [
  { value: "positive", label: "Còn hàng" },
  { value: "negative", label: "Tồn âm" },
  { value: "zero", label: "Hết hàng" },
  { value: "all", label: "Tất cả sản phẩm" },
];

type ListKey =
  "productTypes" | "origins" | "categories" | "brands" | "productCodes";

/** Bộ lọc Tồn Kho Theo Ngày: ngày xem + chi nhánh + các thuộc tính sản phẩm. */
export function TonKhoFilterBar({
  filters,
  onChange,
  options,
  minDate,
  right,
}: {
  filters: TonKhoFilters;
  onChange: (f: TonKhoFilters) => void;
  options?: TonKhoFilterOptions;
  minDate?: string;
  right?: ReactNode;
}) {
  const set = (patch: Partial<TonKhoFilters>) =>
    onChange({ ...filters, ...patch });
  const today = todayVn();
  const date = filters.date ?? today;
  // Hôm nay = không gửi ngày, để mở trang qua nửa đêm vẫn là ngày hiện tại.
  const setDate = (d: string) => set({ date: d && d < today ? d : undefined });
  const presets = [
    { label: "Hôm nay", date: today },
    { label: "Hôm qua", date: shiftDay(today, -1) },
    { label: "Cuối tháng trước", date: endOfLastMonth(today) },
  ];

  const list = (values: string[] = []) =>
    values.map((v) => ({ value: v, label: optionLabel(v, options?.blank) }));
  const multi = (
    key: ListKey,
    label: string,
    opts: { value: string; label: string }[],
  ) => (
    <FilterMultiSelect
      options={opts}
      values={filters[key] ?? []}
      onChange={(vals) => set({ [key]: vals.length ? vals : undefined })}
      placeholder={`${label}: Tất cả`}
      multiLabel={(n) => `${label}: ${n} mục`}
    />
  );

  const dirty = Object.entries(filters).some(
    ([k, v]) => k !== "date" && v !== undefined,
  );

  return (
    <div className="dt-panel p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className="text-[13px] font-medium"
          style={{ color: "var(--dt-text-secondary)" }}>
          Tồn đến hết ngày
        </span>
        <div className="w-36">
          <DatePickerInput
            value={date}
            onChange={setDate}
            minDate={minDate}
            maxDate={today}
          />
        </div>
        <div className="dt-seg dt-seg-sm">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              data-on={date === p.date}
              onClick={() => setDate(p.date)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        {dirty && (
          <button
            type="button"
            onClick={() => onChange({ date: filters.date })}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-2 rounded-lg hover:bg-gray-50"
            style={{ color: "var(--dt-text-secondary)" }}>
            <RotateCcw className="w-3.5 h-3.5" />
            Xoá lọc
          </button>
        )}
        {right}
      </div>
      <div className="grid gap-2.5 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <FilterMultiSelect
          options={(options?.branches ?? []).map((b) => ({
            value: String(b.id),
            label: b.name,
          }))}
          values={(filters.branchIds ?? []).map(String)}
          onChange={(vals) =>
            set({ branchIds: vals.length ? vals.map(Number) : undefined })
          }
          placeholder="Chi nhánh: Tất cả"
          multiLabel={(n) => `Chi nhánh: ${n} mục`}
        />
        {multi("productTypes", "Loại hàng", list(options?.productTypes))}
        {multi("origins", "Nguồn gốc", list(options?.origins))}
        {multi("categories", "Danh mục", list(options?.categories))}
        {multi("brands", "Thương hiệu", list(options?.brands))}
        <div className="xl:col-span-2">
          {multi(
            "productCodes",
            "Sản phẩm",
            (options?.products ?? []).map((p) => ({
              value: p.code,
              label: `${p.name} (${p.code})${p.isActive ? "" : " - ngừng KD"}`,
            })),
          )}
        </div>
        <FilterSearchableSelect
          options={STOCK_OPTIONS}
          value={filters.stock ?? ""}
          onChange={(v) => set({ stock: (v || undefined) as StockState })}
          placeholder="Tồn kho: Khác 0"
          searchable={false}
        />
        <FilterSearchableSelect
          options={[
            { value: "active", label: "Đang kinh doanh" },
            { value: "inactive", label: "Ngừng kinh doanh" },
          ]}
          value={filters.status ?? ""}
          onChange={(v) =>
            set({ status: (v || undefined) as TonKhoFilters["status"] })
          }
          placeholder="Trạng thái: Tất cả"
          searchable={false}
        />
        <FilterSearchableSelect
          options={[
            { value: "yes", label: "Đã có Mã Misa" },
            { value: "no", label: "Chưa có Mã Misa" },
          ]}
          value={filters.hasMisaCode ?? ""}
          onChange={(v) =>
            set({
              hasMisaCode: (v || undefined) as TonKhoFilters["hasMisaCode"],
            })
          }
          placeholder="Mã Misa: Tất cả"
          searchable={false}
        />
        <FilterSearchableSelect
          options={[
            { value: "diff", label: "Lệch với Misa" },
            { value: "match", label: "Khớp với Misa" },
          ]}
          value={filters.misa ?? ""}
          onChange={(v) =>
            set({ misa: (v || undefined) as TonKhoFilters["misa"] })
          }
          placeholder="So với Misa: Tất cả"
          searchable={false}
        />
      </div>
    </div>
  );
}
