"use client";

import { useState } from "react";
import { HBarChart, Panel } from "../shared/AnalyticsCharts";
import { BLANK_LABEL, metricTitle } from "../analyticsFormat";
import type { AnalyticsMetric } from "@/lib/api/analytics-reports";
import type {
  DlclFilters,
  PhuongHoangReport,
} from "@/lib/api/analytics-khach-hang-dlcl";
import { DT_COLORS } from "@/lib/dashboard/format";
import {
  useDlclOptions,
  useDlclReport,
} from "@/lib/hooks/useAnalyticsKhachHangDlcl";
import { DlclFilterBar } from "./DlclFilterBar";
import { DlclPivotTable } from "./DlclPivotTable";
import { DlclDetailTable } from "./DlclDetailTable";
import { TrendLineChart } from "./DlclCharts";
import { DlclExportButton } from "./DlclExportButton";
import { DlclRowInvoicesModal } from "./DlclRowInvoicesModal";
import {
  detailSheet,
  invoiceGroupSheet,
  listSheet,
  pivotSheet,
  type DlclSheet,
} from "./dlclExcel";
import type { DetailField } from "./dlclDetailFields";
import {
  AXIS_OPTIONS,
  AxisSeg,
  DlclBody,
  DlclCategories,
  DlclNote,
  DlclPeriodBadge,
  DlclRepNote,
  DlclReturnNote,
} from "./DlclPageFrame";

const CUSTOMER_HEADER = "Người đại diện / Tên Hàng Hóa";
const CUSTOMER_LABELS = {
  value: "Giá trị",
  netAmount: "Tổng tiền hàng sau trả hàng",
  retQuantity: "Số lượng trả hàng",
  mom: "Tăng trưởng (%)",
};
const PRODUCT_HEADER = "Tên hàng / Người đại diện";
const PRODUCT_LABELS = {
  quantity: "Số lượng hàng sau trả hàng",
  retQuantity: "Số lượng trả hàng",
  netAmount: "Tổng tiền hàng sau trả hàng",
};
const DETAIL_FIELDS: DetailField[] = [
  "date",
  "invoiceCode",
  "customerCode",
  "customerName",
  "representative",
  "productCode",
  "productName",
  "quantity",
  "price",
  "discount",
  "amount",
  "free",
  "parentName",
];

const toSheets = (
  d: PhuongHoangReport,
  metric: AnalyticsMetric,
  detailed = false,
): DlclSheet[] => [
  ...(d.byCustomer
    ? [
        pivotSheet(
          "Theo khách hàng",
          d.byCustomer,
          CUSTOMER_HEADER,
          metric,
          CUSTOMER_LABELS,
        ),
      ]
    : []),
  ...(d.byProduct
    ? [
        pivotSheet(
          "Theo hàng hóa",
          d.byProduct,
          PRODUCT_HEADER,
          "quantity",
          PRODUCT_LABELS,
        ),
      ]
    : []),
  listSheet(
    "Top 5 sản phẩm",
    [
      { label: "Tên hàng", format: "text" },
      { label: metricTitle(metric), format: "int" },
    ],
    d.top5.map((t) => [t.name ?? BLANK_LABEL, t.value]),
  ),
  listSheet(
    "Xu hướng",
    [
      {
        label: AXIS_OPTIONS.find((a) => a.key === d.axis)?.label ?? "",
        format: "text",
      },
      { label: metricTitle(metric), format: "int" },
    ],
    d.trend.map((p) => [p.label, p.value]),
  ),
  ...(d.detail
    ? [
        detailSheet(
          "Chi tiết",
          d.detail,
          DETAIL_FIELDS,
          detailed ? (d.returns ?? []) : undefined,
        ),
      ]
    : []),
];

/** Phân tích › Khách Hàng › ĐLCL Phượng Hoàng — khách nhóm "KH ĐL Trà Phượng Hoàng", hàng Phượng Hoàng. */
export function PhuongHoangPage() {
  const [filters, setFilters] = useState<DlclFilters>({
    year: new Date().getFullYear(),
    metric: "amount",
    axis: "month",
  });
  const { data: options } = useDlclOptions();
  const { data, isLoading, isFetching, error } =
    useDlclReport<PhuongHoangReport>("dlcl-phuong-hoang", filters);
  const metric = filters.metric ?? "amount";
  const tableKey = JSON.stringify(filters);
  // Hóa đơn của 1 hàng bảng theo khách (undefined = đóng).
  const [invoiceRow, setInvoiceRow] = useState<string | null | undefined>();
  const excelSheets = (d: PhuongHoangReport, detailed: boolean) =>
    toSheets(d, metric, detailed);

  return (
    <>
      <DlclFilterBar
        filters={filters}
        onChange={setFilters}
        options={options}
        withRep
        status={
          <>
            <DlclPeriodBadge period={data?.period} fetching={isFetching} />
            <DlclExportButton
              page="dlcl-phuong-hoang"
              title="ĐLCL Phượng Hoàng"
              filters={filters}
              options={options}
              data={data}
              disabled={isFetching || !!error}
              sheets={excelSheets}
              detailSheets={(d) =>
                d.detail && d.byCustomer
                  ? [
                      invoiceGroupSheet(
                        "Hóa đơn & trả hàng theo khách",
                        "Người đại diện / Khách cha",
                        d.byCustomer.rows.map((r) => r.label),
                        d.detail,
                        (r) => r[12] ?? r[11],
                        {
                          rows: d.returns ?? [],
                          labelOf: (r) => r.representative ?? r.parentName,
                        },
                      ),
                    ]
                  : []
              }
            />
          </>
        }
      />
      <DlclBody
        data={data}
        isLoading={isLoading}
        error={error}
        year={filters.year}>
        {(d) => (
          <>
            <DlclNote>
              Khách thuộc nhóm{" "}
              <b>{d.program.customerGroupName ?? "(chưa cấu hình)"}</b>, hàng{" "}
              <b>{d.program.productType}</b> · <b>{d.program.brand}</b>
              <DlclCategories program={d.program} />.
              <DlclRepNote fallback="tên khách cha" />
              <DlclReturnNote />
            </DlclNote>
            <div className="grid gap-3 xl:grid-cols-[2fr_3fr]">
              <Panel title="Top 5 sản phẩm bán chạy của KH Ưu tiên Phượng Hoàng">
                <HBarChart
                  rows={d.top5.map((t) => ({
                    name: t.name ?? BLANK_LABEL,
                    value: t.value,
                  }))}
                  metric={metric}
                  color={DT_COLORS.primaryMid}
                />
              </Panel>
              <Panel
                title="Xu hướng doanh số KH Ưu tiên Phượng Hoàng"
                right={
                  <AxisSeg
                    value={filters.axis ?? "month"}
                    options={AXIS_OPTIONS}
                    onChange={(axis) => setFilters((f) => ({ ...f, axis }))}
                  />
                }>
                <TrendLineChart
                  points={d.trend.map((p) => ({
                    label: p.label,
                    value: p.value,
                  }))}
                  metric={metric}
                  currentLabel="Giá trị"
                />
              </Panel>
            </div>
            <Panel title="Tình hình kinh doanh của KH Ưu tiên Phượng Hoàng">
              {d.byCustomer && (
                <DlclPivotTable
                  key={`c-${tableKey}`}
                  pivot={d.byCustomer}
                  onRowInvoices={setInvoiceRow}
                  rowHeader={CUSTOMER_HEADER}
                  metric={metric}
                  labels={CUSTOMER_LABELS}
                />
              )}
            </Panel>
            <Panel title="Các sản phẩm đã bán được cho KH Ưu tiên">
              {d.byProduct && (
                <DlclPivotTable
                  key={`p-${tableKey}`}
                  pivot={d.byProduct}
                  rowHeader={PRODUCT_HEADER}
                  metric="quantity"
                  labels={PRODUCT_LABELS}
                  maxHeight={440}
                />
              )}
            </Panel>
            <Panel title="Báo cáo chi tiết doanh số sản phẩm KH Ưu tiên Phượng Hoàng">
              {d.detail && (
                <DlclDetailTable
                  detail={d.detail}
                  filename={`dlcl-phuong-hoang-${filters.year}.csv`}
                  fields={DETAIL_FIELDS}
                />
              )}
            </Panel>
          </>
        )}
      </DlclBody>
      {invoiceRow !== undefined && (
        <DlclRowInvoicesModal
          page="dlcl-phuong-hoang"
          filters={filters}
          label={invoiceRow}
          onClose={() => setInvoiceRow(undefined)}
        />
      )}
    </>
  );
}
