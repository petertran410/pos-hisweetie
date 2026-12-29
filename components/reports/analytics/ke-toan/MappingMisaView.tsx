"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Loader2, RotateCcw, Search } from "lucide-react";
import {
  FilterMultiSelect,
  FilterSearchableSelect,
} from "@/components/ui/filters";
import { Panel } from "@/components/reports/analytics/shared/AnalyticsCharts";
import { BLANK_LABEL } from "@/components/reports/analytics/analyticsFormat";
import { KE_TOAN_BLANK, type MisaFilters } from "@/lib/api/analytics-ke-toan";
import type { StockState } from "@/lib/api/analytics-ton-kho";
import { useMappingMisa } from "@/lib/hooks/useAnalyticsKeToan";
import { usePageSize } from "@/lib/hooks/usePageSize";
import { formatNumber } from "@/lib/utils";
import { StockDateFilter } from "../ton-kho/StockDateFilter";
import { StockTableTools, useStockTable } from "../ton-kho/StockTableTools";
import { TonKhoGuide } from "../ton-kho/TonKhoGuide";
import { TonKhoTable } from "../ton-kho/TonKhoTable";
import {
  ExportButton,
  exportSheets,
  fmtDate,
  LoadState,
  UpdatedAt,
} from "./KeToanShared";
import {
  MAPPING_HIDDEN,
  mappingColumns,
  mappingExportColumns,
  mappingGroups,
  mappingTotals,
  searchMapping,
} from "./mappingMisaTable";

const STOCK_OPTIONS: { value: StockState; label: string }[] = [
  { value: "nonzero", label: "Khác 0" },
  { value: "positive", label: "Còn hàng" },
  { value: "negative", label: "Tồn âm" },
  { value: "zero", label: "Hết hàng" },
];

/** Phân tích › Kế Toán › Mapping Misa: mã POS ↔ Mã Misa, so tồn POS với Misa đến hết ngày được chọn. */
export function MappingMisaView() {
  const [filters, setFilters] = useState<MisaFilters>({});
  const { data, isLoading, isFetching, error } = useMappingMisa(filters);
  const [limit, setLimit] = usePageSize("mappingMisaPageSize");
  const table = useStockTable(MAPPING_HIDDEN);
  const [search, setSearch] = useState("");
  const keyword = useDeferredValue(search);

  const rows = useMemo(
    () => searchMapping(data?.rows ?? [], keyword),
    [data?.rows, keyword],
  );
  const groups = useMemo(() => mappingGroups(rows), [rows]);
  const columns = useMemo(() => (data ? mappingColumns(data) : []), [data]);
  const visible = useMemo(
    () => columns.filter((c) => !table.hidden.includes(c.key)),
    [columns, table.hidden],
  );

  const typeOptions = (data?.options.productTypes ?? []).map((t) => ({
    value: t,
    label: t === KE_TOAN_BLANK ? BLANK_LABEL : t,
  }));
  const nameOptions = (data?.options.productNames ?? []).map((n) => ({
    value: n,
    label: n,
  }));
  const dirty = !!(
    filters.productTypes?.length ||
    filters.productNames?.length ||
    filters.stock ||
    search
  );

  return (
    <>
      <div className="dt-panel p-4 flex flex-wrap items-center gap-2.5">
        <StockDateFilter
          value={filters.date}
          onChange={(date) => setFilters((f) => ({ ...f, date }))}
          minDate={data?.minDate}
        />
        <div className="relative w-60">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã, tên hàng, mã Misa..."
            aria-label="Tìm sản phẩm"
            className="w-full pl-8 pr-3 py-1.5 text-[13px] border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-brand"
          />
        </div>
        <div className="w-44">
          <FilterMultiSelect
            options={typeOptions}
            values={filters.productTypes ?? []}
            onChange={(vals) =>
              setFilters((f) => ({
                ...f,
                productTypes: vals.length ? vals : undefined,
              }))
            }
            placeholder="Loại Hàng: Tất cả"
            multiLabel={(n) => `Loại Hàng: ${formatNumber(n)} loại`}
          />
        </div>
        <div className="w-56">
          <FilterMultiSelect
            options={nameOptions}
            values={filters.productNames ?? []}
            onChange={(vals) =>
              setFilters((f) => ({
                ...f,
                productNames: vals.length ? vals : undefined,
              }))
            }
            placeholder="Tên Hàng: Tất cả"
            searchPlaceholder="Tìm tên hàng..."
            multiLabel={(n) => `Tên Hàng: ${formatNumber(n)} mặt hàng`}
            panelWidth={420}
          />
        </div>
        <div className="w-44">
          <FilterSearchableSelect
            options={STOCK_OPTIONS}
            value={filters.stock ?? ""}
            onChange={(v) =>
              setFilters((f) => ({
                ...f,
                stock: (v || undefined) as MisaFilters["stock"],
              }))
            }
            placeholder="Tồn kho: Tất cả"
            searchable={false}
          />
        </div>
        {dirty && (
          <button
            type="button"
            onClick={() => {
              setFilters((f) => ({ date: f.date }));
              setSearch("");
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-1.5 rounded-lg hover:bg-gray-50"
            style={{ color: "var(--dt-text-secondary)" }}>
            <RotateCcw className="w-3.5 h-3.5" />
            Xoá lọc
          </button>
        )}
        <div className="flex-1" />
        {isFetching && (
          <Loader2
            className="w-4 h-4 animate-spin"
            style={{ color: "var(--dt-text-muted)" }}
          />
        )}
        <ExportButton
          disabled={!rows.length || isFetching}
          onExport={async () => {
            if (!data) return;
            await exportSheets(`Mapping-Misa_ton-het-ngay-${data.date}_xuat`, [
              {
                name: "Mapping Mã Misa",
                columns: mappingExportColumns(data),
                rows,
              },
            ]);
          }}
        />
      </div>

      <LoadState error={error} loading={isLoading || !data}>
        {data && (
          <Panel
            title={`Mapping Mã Misa, tồn đến hết ngày ${fmtDate(data.date)}`}
            subtitle={`${formatNumber(rows.length)} sản phẩm. Tồn POS tính theo thẻ kho, gồm cả hàng hư, cận date, khuyến mãi; không gồm hàng đang chuyển giữa chi nhánh. Xem được từ ngày ${fmtDate(data.minDate)}.`}
            right={
              <StockTableTools
                table={table}
                columns={columns}
                hasGroups={groups.some((g) => g.children.length)}
              />
            }>
            <TonKhoGuide misa={data.misa} branches={data.branches} />
            <TonKhoTable
              columns={visible}
              groups={groups}
              totals={
                rows.length
                  ? mappingTotals(rows, groups, data.misa.status === "ok")
                  : null
              }
              isOpen={table.isOpen}
              onToggle={table.toggleGroup}
              pageSize={limit}
              onPageSizeChange={setLimit}
            />
          </Panel>
        )}
      </LoadState>
      <UpdatedAt at={data?.updatedAt} />
    </>
  );
}
