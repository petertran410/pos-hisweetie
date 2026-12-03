"use client";

import { useMemo, useState } from "react";
import { DonutChart, Panel } from "../shared/AnalyticsCharts";
import { BLANK_LABEL, metricTitle } from "../analyticsFormat";
import type { AnalyticsMetric } from "@/lib/api/analytics-reports";
import type {
  BoduoReport,
  DlclFilters,
  Pivot,
} from "@/lib/api/analytics-khach-hang-dlcl";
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
  DlclBody,
  DlclCategories,
  DlclNote,
  DlclPeriodBadge,
  DlclRepNote,
  DlclReturnNote,
} from "./DlclPageFrame";

const TITLE = "Doanh số sản phẩm BODUO của các khách hàng KEY được chiết khấu";

const CUSTOMER_HEADER = "Người đại diện";
const CUSTOMER_LABELS = {
  value: "Giá trị",
  netAmount: "Tổng tiền hàng sau trả hàng",
  retQuantity: "Số lượng trả hàng",
  mom: "Tăng trưởng (%)",
};
const CATEGORY_LABELS = { value: "Giá trị", mom: "Tăng Trưởng (%)" };
const DETAIL_FIELDS: DetailField[] = [
  "date",
  "invoiceCode",
  "customerCode",
  "customerName",
  "representative",
  "productCode",
  "productName",
  "quantity",
  "amount",
];

// "Danh Mục Hàng Boduo": hàng = tháng, cột = danh mục (Top 5 sản phẩm).
const toCategoryPivot = (c: NonNullable<BoduoReport["byCategory"]>): Pivot => ({
  columns: c.columns,
  measures: ["value", "mom"],
  rows: c.rows.map((r) => ({
    label: r.label,
    cells: r.cells.map((x) => [x[0], x[1]]),
  })),
  total: c.total,
});

const toSheets = (
  d: BoduoReport,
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
  listSheet(
    "Theo tháng",
    [
      { label: "Tháng", format: "text" },
      { label: metricTitle(metric), format: "int" },
    ],
    d.trend.map((p) => [p.label, p.value]),
  ),
  listSheet(
    "Theo danh mục (VIP Cty)",
    [
      { label: "Danh mục hàng", format: "text" },
      { label: metricTitle(metric), format: "int" },
    ],
    d.pie.map((p) => [p.name ?? BLANK_LABEL, p.value]),
  ),
  ...(d.byCategory
    ? [
        pivotSheet(
          "Danh mục hàng Boduo",
          toCategoryPivot(d.byCategory),
          "Tháng",
          metric,
          CATEGORY_LABELS,
        ),
      ]
    : []),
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

/** Phân tích › Khách Hàng › ĐLCL Boduo — khách nhóm "KH ĐL BODUO", hàng thương mại Boduo. */
export function BoduoPage() {
  const [filters, setFilters] = useState<DlclFilters>({
    year: new Date().getFullYear(),
    metric: "amount",
  });
  const { data: options } = useDlclOptions();
  const { data, isLoading, isFetching, error } = useDlclReport<BoduoReport>(
    "dlcl-boduo",
    filters,
  );
  const metric = filters.metric ?? "amount";
  const tableKey = JSON.stringify(filters);
  // Hóa đơn của 1 hàng bảng theo khách (undefined = đóng).
  const [invoiceRow, setInvoiceRow] = useState<string | null | undefined>();
  const excelSheets = (d: BoduoReport, detailed: boolean) =>
    toSheets(d, metric, detailed);
  const byCategory = useMemo(
    () => (data?.byCategory ? toCategoryPivot(data.byCategory) : null),
    [data],
  );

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
              page="dlcl-boduo"
              title="ĐLCL Boduo"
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
                        "Người đại diện / Khách",
                        d.byCustomer.rows.map((r) => r.label),
                        d.detail,
                        (r) => r[12] ?? r[2],
                        {
                          rows: d.returns ?? [],
                          labelOf: (r) => r.representative ?? r.customerName,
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
              <DlclCategories program={d.program} />. Biểu đồ tròn giữ đúng
              Power BI: lọc khách <b>VIP Cty</b> (không phải nhóm Boduo).
              <DlclRepNote fallback="tên khách" />
              <DlclReturnNote />
            </DlclNote>
            <Panel title="Tình hình kinh doanh sản phẩm BODUO của các khách hàng KEY được chiết khấu">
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
            <div className="grid gap-3 xl:grid-cols-[3fr_2fr]">
              <Panel title={TITLE} subtitle="Theo tháng">
                <TrendLineChart
                  points={d.trend.map((p) => ({
                    label: p.label,
                    value: p.value,
                  }))}
                  metric={metric}
                  currentLabel="Giá trị"
                />
              </Panel>
              <Panel
                title={TITLE}
                subtitle="Theo danh mục hàng · khách VIP Cty">
                <DonutChart
                  rows={d.pie.map((p) => ({
                    name: p.name ?? BLANK_LABEL,
                    value: p.value,
                  }))}
                  metric={metric}
                />
              </Panel>
            </div>
            <Panel
              title="Danh Mục Hàng Boduo"
              subtitle="Top 5 sản phẩm theo chỉ số đang chọn">
              {byCategory && (
                <DlclPivotTable
                  key={`k-${tableKey}`}
                  pivot={byCategory}
                  rowHeader="Tháng"
                  metric={metric}
                  labels={CATEGORY_LABELS}
                />
              )}
            </Panel>
            <Panel title="Báo cáo chi tiết doanh số sản phẩm BODUO của các khách hàng KEY được chiết khấu">
              {d.detail && (
                <DlclDetailTable
                  detail={d.detail}
                  filename={`dlcl-boduo-${filters.year}.csv`}
                  fields={DETAIL_FIELDS}
                />
              )}
            </Panel>
          </>
        )}
      </DlclBody>
      {invoiceRow !== undefined && (
        <DlclRowInvoicesModal
          page="dlcl-boduo"
          filters={filters}
          label={invoiceRow}
          onClose={() => setInvoiceRow(undefined)}
        />
      )}
    </>
  );
}
