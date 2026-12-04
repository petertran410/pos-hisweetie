"use client";

import { useState } from "react";
import { Panel } from "../shared/AnalyticsCharts";
import { metricTitle } from "../analyticsFormat";
import type { AnalyticsMetric } from "@/lib/api/analytics-reports";
import type {
  DlclFilters,
  MutLermaoReport,
} from "@/lib/api/analytics-khach-hang-dlcl";
import {
  useDlclOptions,
  useDlclReport,
} from "@/lib/hooks/useAnalyticsKhachHangDlcl";
import { DlclFilterBar } from "./DlclFilterBar";
import { DlclPivotTable } from "./DlclPivotTable";
import { DlclDetailTable } from "./DlclDetailTable";
import { MomWaterfall } from "./DlclCharts";
import { DlclExportButton } from "./DlclExportButton";
import { DlclRowInvoicesModal } from "./DlclRowInvoicesModal";
import {
  detailSheet,
  invoiceGroupSheet,
  listSheet,
  pivotSheet,
  type DlclSheet,
} from "./dlclExcel";
import { measureLabel } from "./dlclFormat";
import type { DetailField } from "./dlclDetailFields";
import {
  DlclBody,
  DlclCategories,
  DlclNote,
  DlclPeriodBadge,
  DlclRepNote,
  DlclReturnNote,
} from "./DlclPageFrame";

const CUSTOMER_HEADER = "Người đại diện / Tên Hàng";
const PRODUCT_HEADER = "Tên Hàng / Người đại diện";
const PRODUCT_LABELS = {
  amount: "Tổng tiền hàng",
  netAmount: "Tổng tiền hàng sau trả hàng",
  quantity: "Số lượng hàng sau trả hàng",
  retQuantity: "Số lượng trả hàng",
  mom: "Tăng trưởng MoM (%)",
};
const DETAIL_FIELDS: DetailField[] = [
  "date",
  "invoiceCode",
  "customerName",
  "customerCode",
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
  d: MutLermaoReport,
  metric: AnalyticsMetric,
  detailed = false,
): DlclSheet[] => [
  ...(d.byCustomer
    ? [pivotSheet("Theo khách hàng", d.byCustomer, CUSTOMER_HEADER, metric)]
    : []),
  ...(d.byProduct
    ? [
        pivotSheet(
          "Theo hàng hóa",
          d.byProduct,
          PRODUCT_HEADER,
          metric,
          PRODUCT_LABELS,
        ),
      ]
    : []),
  listSheet(
    "Tăng trưởng qua tháng",
    [
      { label: "Tháng", format: "text" },
      { label: metricTitle(metric), format: "int" },
      { label: measureLabel("mom", metric), format: "mom" },
    ],
    d.growth.map((g) => [g.label, g.value, g.mom]),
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

/** Phân tích › Khách Hàng › ĐLCL Mứt Lermao — khách thuộc nhóm "KH ĐLCL Mứt Lermao", mọi mặt hàng. */
export function MutLermaoPage() {
  const [filters, setFilters] = useState<DlclFilters>({
    year: new Date().getFullYear(),
    metric: "amount",
  });
  const { data: options } = useDlclOptions();
  const { data, isLoading, isFetching, error } = useDlclReport<MutLermaoReport>(
    "dlcl-mut-lermao",
    filters,
  );
  const metric = filters.metric ?? "amount";
  const tableKey = JSON.stringify(filters);
  // Hóa đơn của 1 hàng bảng theo khách (undefined = đóng).
  const [invoiceRow, setInvoiceRow] = useState<string | null | undefined>();
  const excelSheets = (d: MutLermaoReport, detailed: boolean) =>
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
              page="dlcl-mut-lermao"
              title="ĐLCL Mứt Lermao"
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
              <b>{d.program.customerGroupName ?? "(chưa cấu hình)"}</b>
              <DlclCategories program={d.program} />.
              <DlclRepNote fallback="tên khách cha" />
              <DlclReturnNote /> “Tính toán bởi” chỉ đổi cột Tăng Trưởng MoM và
              biểu đồ tăng trưởng; MoM so với tháng liền trước (tháng 1 so với
              tháng 12 năm trước).
            </DlclNote>
            <Panel title="Tổng Hợp Theo Khách Hàng">
              {d.byCustomer && (
                <DlclPivotTable
                  key={`c-${tableKey}`}
                  pivot={d.byCustomer}
                  onRowInvoices={setInvoiceRow}
                  rowHeader={CUSTOMER_HEADER}
                  metric={metric}
                />
              )}
            </Panel>
            <Panel title="Tổng Hợp Theo Hàng Hóa">
              {d.byProduct && (
                <DlclPivotTable
                  key={`p-${tableKey}`}
                  pivot={d.byProduct}
                  rowHeader={PRODUCT_HEADER}
                  metric={metric}
                  labels={PRODUCT_LABELS}
                />
              )}
            </Panel>
            <Panel
              title="Tình Hình Tăng Trưởng Qua Tháng"
              subtitle="Tăng Trưởng MoM (%)">
              <MomWaterfall points={d.growth} />
            </Panel>
            <Panel title="Báo cáo chi tiết doanh số sản phẩm Mứt Lermao của các khách hàng chiến lược">
              {d.detail && (
                <DlclDetailTable
                  detail={d.detail}
                  filename={`dlcl-mut-lermao-${filters.year}.csv`}
                  fields={DETAIL_FIELDS}
                />
              )}
            </Panel>
          </>
        )}
      </DlclBody>
      {invoiceRow !== undefined && (
        <DlclRowInvoicesModal
          page="dlcl-mut-lermao"
          filters={filters}
          label={invoiceRow}
          onClose={() => setInvoiceRow(undefined)}
        />
      )}
    </>
  );
}
