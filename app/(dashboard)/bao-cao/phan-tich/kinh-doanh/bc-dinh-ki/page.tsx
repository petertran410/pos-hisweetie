"use client";

import { Suspense, useEffect, useRef, useState } from "react";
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
  addDaysIso,
  snapAnchor,
  sundayIso,
  vnToday,
} from "@/components/reports/analytics/kinh-doanh/kdFormat";
import { DkSalesTab } from "@/components/reports/analytics/kinh-doanh/dinh-ki/DkSalesTab";
import { DkFinanceTab } from "@/components/reports/analytics/kinh-doanh/dinh-ki/DkFinanceTab";
import { DkStockTab } from "@/components/reports/analytics/kinh-doanh/dinh-ki/DkStockTab";
import { DkSummaryTab } from "@/components/reports/analytics/kinh-doanh/dinh-ki/DkSummaryTab";
import {
  UNIT_NAMES,
  periodLabel,
} from "@/components/reports/analytics/kinh-doanh/dinh-ki/DkUi";
import type {
  DkFilters,
  DkUnit,
  KdFilters,
} from "@/lib/api/analytics-kinh-doanh";
import { hasSalesScope } from "@/lib/api/analytics-reports";
import { useCan } from "@/lib/hooks/useCan";
import { useDebtTrackingSummary } from "@/lib/hooks/useDebtTracking";
import {
  useBcDinhKiCash,
  useBcDinhKiNetProfit,
  useBcDinhKiPayables,
  useBcDinhKiProfit,
  useBcDinhKiReceivables,
  useBcDinhKiSales,
  useBcDinhKiStock,
  useBcDinhKiStockAlerts,
  useBcDinhKiStockLosses,
} from "@/lib/hooks/useAnalyticsKinhDoanh";
import { useReportAccess } from "@/lib/permissions/reportPermissions";

type Tab = "tom-tat" | "kinh-doanh" | "tai-chinh" | "kho";

const TABS: { key: Tab; label: string }[] = [
  { key: "tom-tat", label: "Tóm tắt" },
  { key: "kinh-doanh", label: "Kinh doanh" },
  { key: "tai-chinh", label: "Tài chính" },
  { key: "kho", label: "Kho" },
];
/** Mục của tab Tài chính (mục "Cần xử lý" trỏ tới thì mở tab Tài chính). */
const FINANCE_SECTIONS = ["dk-pl", "dk-cash", "dk-ar", "dk-ap"];
/** Mục của tab Kho. */
const STOCK_SECTIONS = ["dk-stock", "dk-loss", "dk-alert"];
const UNITS: { key: DkUnit; label: string }[] = (
  ["week", "month", "quarter", "year"] as const
).map((u) => ({ key: u, label: UNIT_NAMES[u] }));
const isUnit = (v: string | null): v is DkUnit =>
  UNITS.some((o) => o.key === v);

// Như Kinh Doanh › Tổng Quan: "Phạm vi loại hàng" + lọc sản phẩm chọn nhiều (luôn bỏ nội bộ).
const PRODUCT_FILTERS: KdFilterKey[] = [
  "productTypes",
  "categories",
  "brands",
  "products",
];

/** Số giá vốn / lợi nhuận lấy theo quyền Quản Trị; công nợ theo quyền Theo dõi công nợ. */
const PROFIT_PERM = "reports:analytics_management";
/** Tab Tài chính: mỗi phần theo quyền của báo cáo gốc. */
const CASH_PERM = "reports:financial";
const AR_PERM = "reports:customer_debt";
const AP_PERM = "reports:supplier_debt";
/** Tab Kho: mỗi phần theo quyền của báo cáo gốc. */
const STOCK_PERM = "reports:product_inoutstock";
const LOSS_PERM = "reports:product_damage";
const ALERT_PERM = "reports:analytics_purchasing";

// Phân tích › Kinh Doanh › BC Định Kì — báo cáo định kì cho sếp: tab Tóm tắt (chỉ số chính
// + "Cần xử lý") và các tab phòng ban (hiện có Kinh doanh, Tài chính, Kho). Kỳ = tuần / tháng / quý / năm
// chứa ngày mốc. Link cũ ?view=week|lastWeek|month|region|detail (route Định Kì cũ) mở tab
// Kinh doanh đúng loại kỳ.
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
  const legacy = params.get("view");
  const tabParam = params.get("tab");
  const tab: Tab =
    tabParam === "tai-chinh" || tabParam === "kho"
      ? tabParam
      : tabParam === "kinh-doanh" || legacy
        ? "kinh-doanh"
        : "tom-tat";
  const unitParam = params.get("unit");
  const unit: DkUnit = isUnit(unitParam)
    ? unitParam
    : legacy === "month" || legacy === "region" || legacy === "detail"
      ? "month"
      : "week";
  const setQuery = (next: { tab?: Tab; unit?: DkUnit }) => {
    const t = next.tab ?? tab;
    const u = next.unit ?? unit;
    const qs = new URLSearchParams();
    if (t !== "tom-tat") qs.set("tab", t);
    if (u !== "week") qs.set("unit", u);
    const s = qs.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  const [filters, setFilters] = useState<KdFilters>({
    year: new Date().getFullYear(),
  });
  const today = vnToday();
  // Ngày mốc đang chọn (undefined = hôm nay); link cũ "Tuần Trước" → Chủ nhật tuần trước.
  const [anchor, setAnchor] = useState<string | undefined>(() =>
    legacy === "lastWeek" ? addDaysIso(sundayIso(today), -7) : undefined,
  );
  const refDate = snapAnchor(anchor, unit, today);
  const ref = refDate ?? today;
  const f: DkFilters = {
    ...filters,
    year: Number(ref.slice(0, 4)),
    refDate,
    unit,
  };

  const { has } = useReportAccess();
  const canProfit = has(PROFIT_PERM);
  const canDebt = useCan("debt_tracking", "view");
  const canCash = has(CASH_PERM);
  const canAr = has(AR_PERM);
  const canAp = has(AP_PERM);
  const canFinance = canCash || canAr || canAp || canProfit;
  const sales = useBcDinhKiSales(f);
  const profit = useBcDinhKiProfit(f, canProfit);
  // Tài chính không theo bộ lọc sản phẩm → khoá cache chỉ theo kỳ.
  const ff: DkFilters = { year: f.year, refDate, unit };
  const needFinance = tab === "tom-tat" || tab === "tai-chinh";
  const netProfit = useBcDinhKiNetProfit(ff, canProfit && needFinance);
  const cash = useBcDinhKiCash(ff, canCash && needFinance);
  const receivables = useBcDinhKiReceivables(ff, canAr && needFinance);
  const payables = useBcDinhKiPayables(ff, canAp && needFinance);
  const finance = [
    canProfit ? netProfit : null,
    canCash ? cash : null,
    canAr ? receivables : null,
    canAp ? payables : null,
  ].filter((x) => x !== null);
  const canStock = has(STOCK_PERM);
  const canLoss = has(LOSS_PERM);
  const canAlert = has(ALERT_PERM);
  const canKho = canStock || canLoss || canAlert;
  const needStock = tab === "tom-tat" || tab === "kho";
  const stock = useBcDinhKiStock(ff, canStock && needStock);
  const losses = useBcDinhKiStockLosses(ff, canLoss && needStock);
  const alerts = useBcDinhKiStockAlerts(ff, canAlert && needStock);
  const kho = [
    canStock ? stock : null,
    canLoss ? losses : null,
    canAlert ? alerts : null,
  ].filter((x) => x !== null);
  const tabs = TABS.filter(
    (t) => (t.key !== "tai-chinh" || canFinance) && (t.key !== "kho" || canKho),
  );
  // Công nợ là số hiện tại của trang Theo dõi công nợ — chỉ cần ở tab Tóm tắt.
  const debt = useDebtTrackingSummary(undefined, canDebt && tab === "tom-tat");

  // "Xem" ở mục Cần xử lý: sang tab Kinh doanh / Tài chính rồi cuộn tới mục tương ứng.
  const scrollTo = useRef<string | null>(null);
  useEffect(() => {
    if (!scrollTo.current || tab === "tom-tat") return;
    const el = document.getElementById(scrollTo.current);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      scrollTo.current = null;
    }
  }, [
    tab,
    sales.data,
    netProfit.data,
    cash.data,
    receivables.data,
    payables.data,
    stock.data,
    losses.data,
    alerts.data,
  ]);
  const goSection = (id: string) => {
    scrollTo.current = id;
    setQuery({
      tab: FINANCE_SECTIONS.includes(id)
        ? "tai-chinh"
        : STOCK_SECTIONS.includes(id)
          ? "kho"
          : "kinh-doanh",
    });
  };

  const fetching =
    sales.isFetching ||
    profit.isFetching ||
    finance.some((q) => q.isFetching) ||
    kho.some((q) => q.isFetching);
  const financeError = finance.find((q) => q.error)?.error;
  const khoError = kho.find((q) => q.error)?.error;

  return (
    <AnalyticsReportShell
      report="kinh-doanh"
      right={
        fetching ? (
          <Loader2
            className="w-3.5 h-3.5 animate-spin"
            style={{ color: "var(--dt-text-muted)" }}
          />
        ) : null
      }>
      <div className="flex flex-wrap items-center gap-3">
        <ViewTabs
          value={tab}
          onChange={(t) => setQuery({ tab: t })}
          options={tabs}
        />
        <ViewTabs
          value={unit}
          onChange={(u) => setQuery({ unit: u })}
          options={UNITS}
        />
        <div className="flex-1" />
        <AnchorNav
          unit={unit}
          value={refDate}
          resolved={ref}
          today={today}
          onChange={setAnchor}
          label={periodLabel(unit, ref)}
        />
      </div>
      <KdFilterBar
        filters={filters}
        onChange={setFilters}
        show={PRODUCT_FILTERS}
        note={
          tab === "tai-chinh" || tab === "kho"
            ? "Tab Tài chính và Kho tính cả công ty, không theo bộ lọc khách, người bán, hàng"
            : tab === "tom-tat" && hasSalesScope(filters)
              ? "Thẻ Tài chính, Kho và Công nợ của Tóm tắt vẫn tính cả công ty"
              : "Kỳ đang chạy so với cùng số ngày của kỳ trước; kỳ đã trọn so trọn kỳ"
        }
        strip={tab === "tai-chinh" || tab === "kho" ? false : undefined}
        dk={{ unit, refDate }}
      />

      {sales.error ? (
        <ErrorBox error={sales.error} />
      ) : sales.isLoading || !sales.data ? (
        <Skeleton />
      ) : tab === "tom-tat" ? (
        <DkSummaryTab
          sales={sales.data}
          profit={canProfit ? profit.data : undefined}
          debt={canDebt ? debt.data : undefined}
          netProfit={canProfit ? netProfit.data : undefined}
          cash={canCash ? cash.data : undefined}
          receivables={canAr ? receivables.data : undefined}
          payables={canAp ? payables.data : undefined}
          stock={canStock ? stock.data : undefined}
          losses={canLoss ? losses.data : undefined}
          alerts={canAlert ? alerts.data : undefined}
          onGo={goSection}
        />
      ) : tab === "tai-chinh" ? (
        !canFinance ? (
          <div
            className="dt-panel p-8 text-center text-[13px]"
            style={{ color: "var(--dt-text-muted)" }}>
            Tab Tài chính cần quyền Phân tích Quản trị, Báo cáo tài chính, Báo
            cáo công nợ khách hoặc Báo cáo công nợ NCC.
          </div>
        ) : financeError ? (
          <ErrorBox error={financeError} />
        ) : finance.some((q) => q.isLoading) ? (
          <Skeleton />
        ) : (
          <DkFinanceTab
            period={sales.data.period}
            netProfit={canProfit ? netProfit.data : undefined}
            cash={canCash ? cash.data : undefined}
            receivables={canAr ? receivables.data : undefined}
            payables={canAp ? payables.data : undefined}
          />
        )
      ) : tab === "kho" ? (
        !canKho ? (
          <div
            className="dt-panel p-8 text-center text-[13px]"
            style={{ color: "var(--dt-text-muted)" }}>
            Tab Kho cần quyền Báo cáo xuất nhập tồn, Báo cáo hàng huỷ hoặc Phân
            tích Thu mua.
          </div>
        ) : khoError ? (
          <ErrorBox error={khoError} />
        ) : kho.some((q) => q.isLoading) ? (
          <Skeleton />
        ) : (
          <DkStockTab
            period={sales.data.period}
            stock={canStock ? stock.data : undefined}
            losses={canLoss ? losses.data : undefined}
            alerts={canAlert ? alerts.data : undefined}
          />
        )
      ) : (
        <DkSalesTab
          sales={sales.data}
          profit={canProfit ? profit.data : undefined}
        />
      )}
      <UpdatedAt at={sales.data?.updatedAt} />
    </AnalyticsReportShell>
  );
}
