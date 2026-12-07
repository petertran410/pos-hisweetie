"use client";

import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AnalyticsReportShell } from "@/components/reports/analytics/AnalyticsReportShell";
import {
  KdFilterBar,
  type KdFilterKey,
} from "@/components/reports/analytics/kinh-doanh/KdFilterBar";
import {
  AnchorNav,
  ErrorBox,
  Skeleton,
  UpdatedAt,
  ViewTabs,
} from "@/components/reports/analytics/kinh-doanh/KdUi";
import {
  fmtMonth,
  fmtRange,
  snapAnchor,
  vnToday,
} from "@/components/reports/analytics/kinh-doanh/kdFormat";
import { PeriodicDashboardView } from "@/components/reports/analytics/kinh-doanh/PeriodicDashboardView";
import { PeriodicDetailView } from "@/components/reports/analytics/kinh-doanh/PeriodicDetailView";
import { PeriodicRegionView } from "@/components/reports/analytics/kinh-doanh/PeriodicRegionView";
import type { KdFilters } from "@/lib/api/analytics-kinh-doanh";
import {
  usePeriodicDashboard,
  usePeriodicDetail,
  usePeriodicRegion,
} from "@/lib/hooks/useAnalyticsKinhDoanh";

type View = "week" | "lastWeek" | "month" | "region" | "detail";

const VIEWS: { key: View; label: string }[] = [
  { key: "week", label: "Tuần Này" },
  { key: "lastWeek", label: "Tuần Trước" },
  { key: "month", label: "Tháng" },
  { key: "region", label: "Vùng" },
  { key: "detail", label: "Chi Tiết" },
];
const isView = (v: string | null): v is View => VIEWS.some((o) => o.key === v);

// Như Kinh Doanh › Tổng Quan: "Phạm vi loại hàng" + lọc sản phẩm chọn nhiều (luôn bỏ nội bộ).
const PRODUCT_FILTERS: KdFilterKey[] = [
  "productTypes",
  "categories",
  "brands",
  "products",
];

// Phân tích › Kinh Doanh › BC Định Kì (thay trang Power BI cùng tên; các nút
// Tuần Này / Tuần Trước / Tháng / Vùng / Chi Tiết thay bookmark). Đã gộp báo cáo
// Phân tích › Định Kì: route cũ chuyển sang đây với ?view=…, ngày mốc thay "hôm nay".
export default function Page() {
  return (
    <Suspense>
      <PeriodicPage />
    </Suspense>
  );
}

function PeriodicPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const viewParam = params.get("view");
  const view: View = isView(viewParam) ? viewParam : "week";
  const setView = (v: View) =>
    router.replace(v === "week" ? pathname : `${pathname}?view=${v}`, {
      scroll: false,
    });

  const [filters, setFilters] = useState<KdFilters>({
    year: new Date().getFullYear(),
  });
  // Ngày mốc đang chọn (undefined = hôm nay): gửi lên dạng cuối tuần / cuối tháng.
  const [anchor, setAnchor] = useState<string | undefined>();
  const today = vnToday();
  const unit = view === "month" || view === "region" ? "month" : "week";
  const refDate = snapAnchor(anchor, unit, today);
  const f: KdFilters = { ...filters, refDate };
  const isDash = view === "week" || view === "lastWeek" || view === "month";

  const dash = usePeriodicDashboard(f, isDash ? view : "week", isDash);
  const region = usePeriodicRegion(f, view === "region");
  const detail = usePeriodicDetail(f, view === "detail");
  const q = isDash ? dash : view === "region" ? region : detail;

  const anchorLabel = (() => {
    if (isDash && dash.data)
      return view === "month"
        ? `Tháng ${fmtMonth(dash.data.current.from)}`
        : `Tuần ${fmtRange(dash.data.current)}`;
    if (view === "region" && region.data)
      return `Tháng ${fmtMonth(region.data.month.from)}`;
    if (view === "detail" && detail.data)
      return `Tuần ${fmtRange(detail.data.ranges.thisWeek)}`;
    return "…";
  })();

  return (
    <AnalyticsReportShell
      report="kinh-doanh"
      right={
        q.isFetching ? (
          <Loader2
            className="w-3.5 h-3.5 animate-spin"
            style={{ color: "var(--dt-text-muted)" }}
          />
        ) : null
      }>
      <div className="flex flex-wrap items-center gap-3">
        <ViewTabs value={view} onChange={setView} options={VIEWS} />
        <div className="flex-1" />
        <AnchorNav
          unit={unit}
          value={refDate}
          resolved={q.data?.today}
          today={today}
          onChange={setAnchor}
          label={anchorLabel}
        />
      </div>
      <KdFilterBar
        filters={filters}
        onChange={setFilters}
        show={
          view === "detail" ? ["months", ...PRODUCT_FILTERS] : PRODUCT_FILTERS
        }
        note={
          view === "detail"
            ? "Năm / Tháng áp dụng cho bảng theo tuần và % mục tiêu năm"
            : "Tuần / tháng tính theo ngày mốc (mặc định hôm nay)"
        }
      />

      {q.error ? (
        <ErrorBox error={q.error} />
      ) : q.isLoading || !q.data ? (
        <Skeleton />
      ) : isDash && dash.data ? (
        <PeriodicDashboardView data={dash.data} />
      ) : view === "region" && region.data ? (
        <PeriodicRegionView data={region.data} />
      ) : view === "detail" && detail.data ? (
        <>
          <PeriodicDetailView data={detail.data} />
          <UpdatedAt at={detail.data.updatedAt} />
        </>
      ) : (
        <Skeleton />
      )}
    </AnalyticsReportShell>
  );
}
