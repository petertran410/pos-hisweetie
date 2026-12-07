"use client";

import { useState } from "react";
import { Info, Loader2 } from "lucide-react";
import { AnalyticsReportShell } from "@/components/reports/analytics/AnalyticsReportShell";
import { BusinessOverviewCards } from "@/components/reports/analytics/BusinessOverviewCards";
import { BusinessOverviewCharts } from "@/components/reports/analytics/BusinessOverviewCharts";
import {
  KdFilterBar,
  type KdFilterKey,
} from "@/components/reports/analytics/kinh-doanh/KdFilterBar";
import {
  QtOverviewCards,
  QtOverviewCharts,
} from "@/components/reports/analytics/quan-tri/QtOverview";
import { METRIC_OPTIONS } from "@/components/reports/analytics/analyticsFormat";
import type { AnalyticsMetric } from "@/lib/api/analytics-reports";
import type { KdFilters } from "@/lib/api/analytics-kinh-doanh";
import { qtFiltersFromKd, type QtMetric } from "@/lib/api/analytics-quan-tri";
import { useBusinessOverview } from "@/lib/hooks/useAnalyticsReports";
import { useQtOverview } from "@/lib/hooks/useAnalyticsQuanTri";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import { formatDate } from "@/lib/utils";

const fmtDate = (iso: string) => iso.split("-").reverse().join("/");

/** Số giá vốn / lợi nhuận lấy từ API Quản Trị → cần quyền xem báo cáo đó. */
const PROFIT_PERM = "reports:analytics_management";

// Như Kinh Doanh › Khách Hàng: "Phạm vi loại hàng" + lọc sản phẩm chọn nhiều, không có nút Hàng chính /
// Mọi loại hàng và Bỏ / Gồm nội bộ (luôn bỏ nội bộ).
const FILTERS: KdFilterKey[] = [
  "months",
  "metric",
  "productTypes",
  "categories",
  "brands",
  "products",
];

const PROFIT_METRICS = [
  ...METRIC_OPTIONS,
  { key: "profit", label: "Lợi Nhuận" },
  { key: "margin", label: "Biên LN" },
];

/** Phân tích › Kinh Doanh › Tổng Quan (gộp Tổng Quan của Quản Trị: thêm lợi nhuận nếu có quyền). */
export default function AnalyticsBusinessPage() {
  const [filters, setFilters] = useState<KdFilters>({
    year: new Date().getFullYear(),
    axis: "month",
  });
  const [metric, setMetric] = useState<QtMetric>("amount");
  const { has } = useReportAccess();
  const canProfit = has(PROFIT_PERM);
  const profitMetric = metric === "profit" || metric === "margin";

  const { data, isLoading, isFetching, error } = useBusinessOverview(filters);
  // Thẻ / biểu đồ lợi nhuận: cùng sổ bán hàng + cùng bộ lọc nên Doanh Số, Sản Lượng khớp nhau.
  const qt = useQtOverview(
    qtFiltersFromKd(filters, profitMetric ? metric : "amount"),
    canProfit,
  );
  const axis = filters.axis ?? "month";
  const setAxis = (a: KdFilters["axis"]) =>
    setFilters((f) => ({ ...f, axis: a }));

  return (
    <AnalyticsReportShell
      report="kinh-doanh"
      right={
        <div
          className="text-[12px] flex items-center gap-2"
          style={{ color: "var(--dt-text-muted)" }}>
          {(isFetching || qt.isFetching) && (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          )}
          {data?.period && (
            <span>
              Kỳ: {fmtDate(data.period.from)} – {fmtDate(data.period.to)}
              {data.compareRange && (
                <>
                  {" "}
                  · So với: {fmtDate(data.compareRange.from)} –{" "}
                  {fmtDate(data.compareRange.to)}
                </>
              )}
            </span>
          )}
        </div>
      }>
      <KdFilterBar
        filters={filters}
        onChange={setFilters}
        show={FILTERS}
        metrics={canProfit ? PROFIT_METRICS : undefined}
        metric={metric}
        onMetricChange={(k) => setMetric(k as QtMetric)}
      />

      {data?.productFilter && (
        <div className="flex items-center gap-2 text-[12.5px] px-3 py-2 rounded-lg bg-amber-100 text-amber-700">
          <Info className="w-4 h-4 shrink-0" />
          Đang lọc theo sản phẩm: Doanh số, số hoá đơn và số khách tính theo các
          dòng hàng được chọn. AOV và ARPC vẫn tính trên toàn bộ hoá đơn.
        </div>
      )}

      {error ? (
        <div className="dt-panel p-6 text-center text-[13px] text-red-600">
          Không tải được báo cáo: {(error as Error).message}
        </div>
      ) : isLoading || !data ? (
        <div className="space-y-3">
          <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(208px,1fr))]">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="dt-sk h-[132px] rounded-xl" />
            ))}
          </div>
          <div className="dt-sk h-[340px] rounded-xl" />
          <div className="dt-sk h-[340px] rounded-xl" />
        </div>
      ) : !data.period ? (
        <div
          className="dt-panel p-8 text-center text-[13px]"
          style={{ color: "var(--dt-text-muted)" }}>
          Kỳ đã chọn chưa có ngày nào (năm {filters.year} chưa bắt đầu).
        </div>
      ) : (
        <>
          {canProfit ? (
            qt.data?.cards ? (
              <QtOverviewCards
                cards={qt.data.cards}
                compareLabel={qt.data.compareLabel}
              />
            ) : (
              <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <div key={i} className="dt-sk h-[132px] rounded-xl" />
                ))}
              </div>
            )
          ) : (
            <BusinessOverviewCards data={data} />
          )}
          {profitMetric ? (
            qt.data ? (
              <QtOverviewCharts
                data={qt.data}
                metric={metric}
                axis={axis}
                onAxisChange={setAxis}
              />
            ) : (
              <div className="dt-sk h-[340px] rounded-xl" />
            )
          ) : (
            <BusinessOverviewCharts
              data={data}
              metric={metric as AnalyticsMetric}
              axis={axis}
              onAxisChange={setAxis}
            />
          )}
          <div
            className="text-[11.5px] text-right"
            style={{ color: "var(--dt-text-muted)" }}>
            Doanh thu thuần = doanh số − giảm giá trên hoá đơn − hàng trả (theo
            ngày nhận hàng trả). Sản lượng thuần = số lượng các dòng có tiền −
            số lượng trả lại; hàng tặng / dòng 0 đồng tính riêng.{" "}
            {canProfit &&
              "Lợi nhuận gộp = doanh thu thuần − giá vốn hàng bán (giá vốn lúc bán; thiếu thì giá vốn hiện tại). "}
            Dữ liệu cập nhật vào lúc {formatDate(data.updatedAt)}
          </div>
        </>
      )}
    </AnalyticsReportShell>
  );
}
