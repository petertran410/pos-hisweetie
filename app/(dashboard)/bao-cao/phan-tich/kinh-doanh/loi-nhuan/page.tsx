"use client";

import { useState } from "react";
import { AnalyticsReportShell } from "@/components/reports/analytics/AnalyticsReportShell";
import {
  KdFilterBar,
  type KdFilterKey,
} from "@/components/reports/analytics/kinh-doanh/KdFilterBar";
import {
  QtBody,
  QtNote,
  QtPeriodInfo,
  QtUpdatedAt,
} from "@/components/reports/analytics/quan-tri/QtPageFrame";
import {
  CustomerDetailTable,
  ProductDetailTable,
  ProfitCustomerView,
  ProfitProductView,
  ProfitTeamView,
  ProfitTreeView,
} from "@/components/reports/analytics/quan-tri/QtProfitViews";
import type { KdFilters } from "@/lib/api/analytics-kinh-doanh";
import {
  qtFiltersFromKd,
  type QtProfitView,
} from "@/lib/api/analytics-quan-tri";
import { useQtProfit } from "@/lib/hooks/useAnalyticsQuanTri";
import { useReportAccess } from "@/lib/permissions/reportPermissions";

/** Số giá vốn / lợi nhuận lấy từ API Quản Trị → cần quyền xem báo cáo đó. */
const PROFIT_PERM = "reports:analytics_management";

/** Bookmark của trang Power BI → API view. */
const BOOKMARKS: { key: string; label: string; view: QtProfitView }[] = [
  { key: "team", label: "Nhóm Bán", view: "team" },
  { key: "customer", label: "Khách Hàng Key", view: "customer" },
  { key: "product", label: "Hàng Hóa", view: "product" },
  { key: "tree", label: "Cây Lợi Nhuận", view: "product" },
  { key: "productDetail", label: "BC Chi Tiết Hàng Hóa", view: "product" },
  {
    key: "customerDetail",
    label: "BC Chi Tiết Khách Hàng",
    view: "customerDetail",
  },
];

// Như Kinh Doanh › Tổng Quan: "Phạm vi loại hàng" + lọc sản phẩm chọn nhiều (luôn bỏ nội bộ).
const FILTERS: KdFilterKey[] = [
  "months",
  "productTypes",
  "categories",
  "brands",
  "products",
];

// Phân tích › Kinh Doanh › Lợi Nhuận (chuyển từ Quản Trị › Lợi Nhuận; cùng sổ bán hàng với
// các trang Kinh Doanh khác).
export default function Page() {
  const [filters, setFilters] = useState<KdFilters>({
    year: new Date().getFullYear(),
  });
  const [bookmark, setBookmark] = useState("team");
  const bm = BOOKMARKS.find((b) => b.key === bookmark) ?? BOOKMARKS[0];
  const { has } = useReportAccess();
  const canProfit = has(PROFIT_PERM);
  const { data, isLoading, isFetching, error } = useQtProfit(
    qtFiltersFromKd(filters),
    bm.view,
    canProfit,
  );
  const ready = data && data.view === bm.view;

  return (
    <AnalyticsReportShell
      report="kinh-doanh"
      right={<QtPeriodInfo period={data?.period} fetching={isFetching} />}>
      {!canProfit ? (
        <div
          className="dt-panel p-8 text-center text-[13px]"
          style={{ color: "var(--dt-text-muted)" }}>
          Số giá vốn / lợi nhuận cần quyền xem báo cáo Phân tích - Quản trị.
        </div>
      ) : (
        <>
          <KdFilterBar filters={filters} onChange={setFilters} show={FILTERS} />
          <div className="dt-seg flex-wrap self-start">
            {BOOKMARKS.map((b) => (
              <button
                key={b.key}
                type="button"
                data-on={bookmark === b.key}
                onClick={() => setBookmark(b.key)}>
                {b.label}
              </button>
            ))}
          </div>
          <QtBody
            error={error}
            loading={isLoading || !ready}
            emptyPeriod={!data?.period}
            year={filters.year}>
            {ready && data.view === "team" && <ProfitTeamView data={data} />}
            {ready && data.view === "customer" && (
              <ProfitCustomerView data={data} />
            )}
            {ready && data.view === "product" && bookmark === "product" && (
              <ProfitProductView data={data} />
            )}
            {ready && data.view === "product" && bookmark === "tree" && (
              <ProfitTreeView data={data} />
            )}
            {ready &&
              data.view === "product" &&
              bookmark === "productDetail" && (
                <ProductDetailTable data={data} />
              )}
            {ready && data.view === "customerDetail" && (
              <CustomerDetailTable data={data} />
            )}
            <QtNote>
              Lợi nhuận gộp = Doanh số − giảm giá hoá đơn − hàng trả − (giá vốn
              lúc bán − giá vốn hàng trả), ở mọi nút. Giá vốn lúc bán lấy từ thẻ
              kho của hoá đơn; hoá đơn chưa có thẻ kho dùng giá vốn gần nhất /
              hiện tại của mã hàng. Giảm giá gồm giảm giá dòng hàng và giảm giá
              hoá đơn. Hàng trả tính phiếu đã nhận hàng, vào tháng nhận hàng
              trả, trừ vào đúng mặt hàng và nhân viên / khách của hoá đơn gốc. %
              đóng góp lợi nhuận tính trên lợi nhuận mọi mặt hàng trong phạm vi
              loại hàng. Nhân viên ngoài team sale nằm ở nhóm “6.Khác”.
            </QtNote>
            <QtUpdatedAt at={data?.updatedAt} />
          </QtBody>
        </>
      )}
    </AnalyticsReportShell>
  );
}
