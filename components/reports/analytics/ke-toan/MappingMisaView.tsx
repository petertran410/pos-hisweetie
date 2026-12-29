"use client";

import { useMemo, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import {
  FilterMultiSelect,
  FilterSearchableSelect,
} from "@/components/ui/filters";
import { Panel } from "@/components/reports/analytics/shared/AnalyticsCharts";
import { BLANK_LABEL } from "@/components/reports/analytics/analyticsFormat";
import {
  KE_TOAN_BLANK,
  type MisaFilters,
  type MisaRow,
} from "@/lib/api/analytics-ke-toan";
import type { StockState } from "@/lib/api/analytics-ton-kho";
import { useMappingMisa } from "@/lib/hooks/useAnalyticsKeToan";
import { usePageSize } from "@/lib/hooks/usePageSize";
import { formatNumber } from "@/lib/utils";
import { StockDateFilter } from "../ton-kho/StockDateFilter";
import { StockTableTools, useStockTable } from "../ton-kho/StockTableTools";
import { TonKhoTable } from "../ton-kho/TonKhoTable";
import {
  ExportButton,
  exportSheets,
  fmtDate,
  LoadState,
  UpdatedAt,
  type KeToanColumn,
} from "./KeToanShared";
import {
  mappingColumns,
  mappingGroups,
  mappingTotals,
} from "./mappingMisaTable";

const EXPORT_COLUMNS: KeToanColumn<MisaRow>[] = [
  { key: "code", label: "Mã POS" },
  { key: "name", label: "Tên hàng" },
  { key: "productType", label: "Loại hàng" },
  { key: "category", label: "Nhóm hàng" },
  { key: "origin", label: "Nguồn gốc" },
  { key: "misaCode", label: "Mã Misa" },
  { key: "misaName", label: "Tên Misa" },
  { key: "misaUnit", label: "ĐVT Misa" },
  { key: "onhandHn", label: "Tồn Kho Hà Nội" },
  { key: "onhandSg", label: "Tồn Kho Sài Gòn" },
  {
    key: "total",
    label: "Tổng tồn",
    value: (r) => Math.round((r.onhandHn + r.onhandSg) * 10_000) / 10_000,
  },
];

const STOCK_OPTIONS: { value: StockState; label: string }[] = [
  { value: "nonzero", label: "Khác 0" },
  { value: "positive", label: "Còn hàng" },
  { value: "negative", label: "Tồn âm" },
  { value: "zero", label: "Hết hàng" },
];

/** Phân tích › Kế Toán › Mapping Misa: mã POS ↔ Mã Misa, kèm tồn POS đến hết ngày được chọn. */
export function MappingMisaView() {
  const [filters, setFilters] = useState<MisaFilters>({});
  const { data, isLoading, isFetching, error } = useMappingMisa(filters);
  const [limit, setLimit] = usePageSize("mappingMisaPageSize");
  const table = useStockTable();

  const groups = useMemo(() => mappingGroups(data?.rows ?? []), [data?.rows]);
  const columns = useMemo(() => mappingColumns(data?.rows ?? []), [data?.rows]);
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
    filters.stock
  );

  return (
    <>
      <div className="dt-panel p-4 flex flex-wrap items-center gap-2.5">
        <StockDateFilter
          value={filters.date}
          onChange={(date) => setFilters((f) => ({ ...f, date }))}
          minDate={data?.minDate}
        />
        <div className="w-56">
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
        <div className="w-80">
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
            onClick={() => setFilters((f) => ({ date: f.date }))}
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
          disabled={!data?.rows.length || isFetching}
          onExport={async () => {
            if (!data) return;
            await exportSheets(
              `Mapping-Misa_ton-het-ngay-${data.date}_xuat`,
              [
                {
                  name: "Mapping Mã Misa",
                  columns: EXPORT_COLUMNS,
                  rows: data.rows,
                  totals: {
                    ...data.totals,
                    code: "",
                    name: "",
                    productType: null,
                    category: null,
                    origin: null,
                    misaCode: null,
                    misaName: null,
                    misaUnit: null,
                  } satisfies MisaRow,
                },
              ],
            );
          }}
        />
      </div>

      <LoadState error={error} loading={isLoading || !data}>
        {data && (
          <Panel
            title={`Mapping Mã Misa, tồn POS đến hết ngày ${fmtDate(data.date)}`}
            subtitle={`${formatNumber(data.rows.length)} sản phẩm. Tồn tính theo thẻ kho, gồm cả hàng hư, cận date, khuyến mãi; không gồm hàng đang chuyển giữa chi nhánh. Xem được từ ngày ${fmtDate(data.minDate)}.`}
            right={
              <StockTableTools
                table={table}
                columns={columns}
                hasGroups={groups.some((g) => g.children.length)}
              />
            }>
            <TonKhoTable
              columns={visible}
              groups={groups}
              totals={data.rows.length ? mappingTotals(data.totals) : null}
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
