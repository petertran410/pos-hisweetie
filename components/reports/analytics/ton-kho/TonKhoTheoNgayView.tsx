"use client";

import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { ColumnToggle } from "@/components/shared/ColumnToggle";
import { ExportMenu } from "@/components/reports/ExportMenu";
import type { TonKhoFilters, TonKhoRow } from "@/lib/api/analytics-ton-kho";
import {
  useExportTonKho,
  useTonKhoFilterOptions,
  useTonKhoTheoNgay,
} from "@/lib/hooks/useAnalyticsTonKho";
import { formatNumber } from "@/lib/utils";
import { PagedTable, type KeToanColumn } from "../ke-toan/KeToanShared";
import { ErrorBox, LoadingBlock, UpdatedAt } from "../mua-hang/MuaHangCommon";
import { fmtDate } from "../mua-hang/muaHangFormat";
import { Panel } from "../shared/AnalyticsCharts";
import { TonKhoFilterBar } from "./TonKhoFilterBar";

type Column = KeToanColumn<TonKhoRow> & { label: string };

/** Số tồn: tối đa 4 chữ số lẻ như file Excel; 0 / không có → để trống. */
const qty = (v: unknown) =>
  typeof v === "number" && v !== 0 ? formatNumber(v, "en-US", { max: 4 }) : "";
const price = (v: unknown) => (typeof v === "number" ? formatNumber(v) : "");
const negative = (v: unknown) =>
  typeof v === "number" && v < 0 ? "#C0392B" : undefined;

const text = (
  key: string,
  label: string,
  value: (r: TonKhoRow) => string | null,
): Column => ({ key, label, value, sortable: true });

const PRODUCT_COLUMNS: Column[] = [
  text("code", "Mã POS", (r) => r.code),
  text("misaCode", "Mã Misa", (r) => r.misaCode),
  {
    ...text("name", "Tên hàng", (r) => r.name),
    format: (v) => <span className="block min-w-[260px]">{String(v)}</span>,
  },
  text("unit", "ĐVT", (r) => r.unit),
  text("productType", "Loại hàng", (r) => r.productType),
  text("origin", "Nguồn gốc", (r) => r.origin),
  text("category", "Danh mục", (r) => r.category),
  text("brand", "Thương hiệu", (r) => r.brand),
  text("status", "Trạng thái", (r) =>
    // Dòng tổng không có mã hàng.
    !r.code ? null : r.isActive ? "Đang kinh doanh" : "Ngừng kinh doanh",
  ),
];

const priceColumn = (
  key: keyof TonKhoRow["prices"],
  label: string,
): Column => ({
  key,
  label,
  align: "right",
  value: (r) => r.prices[key],
  format: price,
  sortable: true,
});
const PRICE_COLUMNS: Column[] = [
  priceColumn("wholesaleHcm", "Bảng giá buôn HCM"),
  priceColumn("wholesaleHn", "Bảng giá buôn HN"),
  priceColumn("retailHcm", "Bảng giá lẻ HCM"),
  priceColumn("base", "Bảng giá chung"),
];

/** Cột ẩn sẵn cho bảng đỡ rộng; file Excel luôn có đủ cột. */
const HIDDEN_BY_DEFAULT = [
  "productType",
  "origin",
  "category",
  "brand",
  "status",
];

export function TonKhoTheoNgayView() {
  const [filters, setFilters] = useState<TonKhoFilters>({});
  const [hidden, setHidden] = useState<string[]>(HIDDEN_BY_DEFAULT);
  const { data: options } = useTonKhoFilterOptions();
  const { data, isLoading, isFetching, error } = useTonKhoTheoNgay(filters);
  const exportFile = useExportTonKho();

  const columns = useMemo<Column[]>(() => {
    const stockColumn = (
      key: string,
      label: string,
      value: (r: TonKhoRow) => number | undefined,
    ): Column => ({
      key,
      label,
      align: "right",
      value,
      format: qty,
      color: negative,
      sortable: true,
    });
    return [
      ...PRODUCT_COLUMNS,
      ...(data?.branches ?? []).map((b) =>
        stockColumn(`branch-${b.id}`, b.name, (r) => r.stock[b.id]),
      ),
      stockColumn("total", "Tổng tồn", (r) => r.total),
      ...PRICE_COLUMNS,
    ];
  }, [data?.branches]);
  const visible = useMemo(
    () => columns.filter((c) => !hidden.includes(c.key)),
    [columns, hidden],
  );

  const totals: TonKhoRow | null = data?.rows.length
    ? {
        code: "",
        misaCode: null,
        name: "",
        unit: null,
        brand: null,
        productType: null,
        origin: null,
        category: null,
        isActive: true,
        stock: data.totals.stock,
        total: data.totals.total,
        prices: {
          wholesaleHcm: null,
          wholesaleHn: null,
          retailHcm: null,
          base: null,
        },
      }
    : null;

  return (
    <>
      <TonKhoFilterBar
        filters={filters}
        onChange={setFilters}
        options={options}
        minDate={data?.minDate}
        right={
          <>
            {isFetching && (
              <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
            )}
            <ExportMenu
              variant="outline"
              disabled={!data?.rows.length || isFetching}
              onExportOverview={async () => {
                if (!data) return;
                // Lỗi đã báo bằng toast trong hook.
                await exportFile
                  .mutateAsync({
                    filters,
                    fileName: `ton-kho-den-het-ngay-${fmtDate(data.date).replaceAll("/", "-")}.xlsx`,
                  })
                  .catch(() => undefined);
              }}
            />
          </>
        }
      />
      {error ? (
        <ErrorBox error={error} />
      ) : isLoading || !data ? (
        <LoadingBlock />
      ) : (
        <Panel
          title={`Tồn kho đến hết ngày ${fmtDate(data.date)}`}
          subtitle={`Tính theo thẻ kho, gồm cả hàng hư, cận date, khuyến mãi; không gồm hàng đang chuyển giữa chi nhánh. Giá bán là giá hiện tại. Xem được từ ngày ${fmtDate(data.minDate)}.`}
          right={
            <ColumnToggle
              columns={columns.map((c) => ({
                key: c.key,
                label: c.label,
                visible: !hidden.includes(c.key),
              }))}
              onToggle={(key) =>
                setHidden((h) =>
                  h.includes(key) ? h.filter((k) => k !== key) : [...h, key],
                )
              }
            />
          }>
          <PagedTable
            columns={visible}
            rows={data.rows}
            totals={totals}
            rowKey={(r) => r.code}
            pageSize={50}
            empty="Không có sản phẩm nào khớp bộ lọc"
          />
          <UpdatedAt at={data.updatedAt} count={data.rows.length} />
        </Panel>
      )}
    </>
  );
}
