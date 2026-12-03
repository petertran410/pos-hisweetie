"use client";

import type { KdFilters } from "@/lib/api/analytics-kinh-doanh";
import {
  qtFiltersFromKd,
  type QtCustomerTypeValues,
} from "@/lib/api/analytics-quan-tri";
import { useQtCustomers } from "@/lib/hooks/useAnalyticsQuanTri";
import { Panel } from "../shared/AnalyticsCharts";
import { AnalyticsTable, type AnalyticsColumn } from "../shared/AnalyticsTable";
import { full } from "./kdFormat";
import { pct2 } from "../quan-tri/qtFormat";

type Row = QtCustomerTypeValues & { key: string };

/**
 * Lợi nhuận theo nhóm khách (chuyển từ Quản Trị › Khách Hàng) — API Quản Trị cùng bộ lọc,
 * cùng sổ bán hàng nên Doanh Số khớp các bảng khác của trang. Chỉ hiện khi có quyền Quản trị.
 */
export function CustomerProfitPanel({ filters }: { filters: KdFilters }) {
  const { data, isLoading } = useQtCustomers(qtFiltersFromKd(filters));
  const rows = (data?.byType ?? []) as Row[];
  const total = data?.byTypeTotal
    ? ({ ...data.byTypeTotal, key: "Tổng" } as Row)
    : null;
  const money = (v: unknown) =>
    v === null || v === undefined ? "" : full(Number(v));
  const columns: AnalyticsColumn<Row>[] = [
    { key: "key", label: "Nhóm khách" },
    { key: "revenue", label: "Doanh Số", align: "right", format: money },
    { key: "cost", label: "Giá Vốn", align: "right", format: money },
    {
      key: "profit",
      label: "Lợi Nhuận Gộp",
      align: "right",
      value: (r) => r.profit ?? r.revenue - r.cost,
      format: money,
    },
    {
      key: "margin",
      label: "% Biên LN",
      align: "right",
      format: (v) => (v === null || v === undefined ? "" : pct2(Number(v))),
    },
  ];
  return (
    <Panel
      title="Lợi nhuận theo nhóm khách"
      subtitle="Lợi nhuận gộp = doanh thu thuần (đã trừ giảm giá hoá đơn, hàng trả) − giá vốn hàng bán thuần · giá vốn lúc bán (thẻ kho; thiếu thì giá vốn hiện tại)">
      {isLoading ? (
        <div className="dt-sk h-[160px] rounded-xl" />
      ) : (
        <AnalyticsTable
          columns={columns}
          rows={rows}
          totals={total}
          rowKey={(r) => r.key}
        />
      )}
    </Panel>
  );
}
