"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useIsAdmin } from "@/lib/hooks/useCan";
import { branchesApi } from "@/lib/api/branches";
import {
  dashboardApi,
  type RangeKey,
  type PeriodKey,
  type TopMetric,
  PERIOD_LABEL,
  BRANCH_PERIODS,
  type TaskRow,
  type CustomDates,
} from "@/lib/api/dashboard";
import { CustomRangeBody, customLabel } from "../DashSelect";
import { vi, deltaPct, BRANCH_PALETTE } from "@/lib/dashboard/format";
import { DashMoney } from "../DashMoney";
import { INVOICE_STATUS, INVOICE_STATUS_LABELS } from "@/lib/types/invoice";
import { MobileSheet } from "./MobileSheet";
import { MobileSparkline, MobileTrendChart } from "./MobileCharts";
import {
  TrendingUp,
  TrendingDown,
  Receipt,
  AlignJustify,
  CreditCard,
  FileText,
  Truck,
  AlertTriangle,
  MapPin,
  ChevronDown,
  Check,
  Plus,
  Wallet,
  Boxes,
  BarChart3,
  ShoppingCart,
  ChevronRight,
  Calendar,
} from "lucide-react";

const RANGES: { key: RangeKey; label: string; word: string }[] = [
  { key: "today", label: "Hôm nay", word: "hôm nay" },
  { key: "yesterday", label: "Hôm qua", word: "hôm qua" },
  { key: "week", label: "7 ngày", word: "7 ngày qua" },
  { key: "d30", label: "30 ngày qua", word: "30 ngày qua" },
  { key: "month", label: "Tháng này", word: "tháng này" },
  { key: "lastMonth", label: "Tháng trước", word: "tháng trước" },
  { key: "all", label: "Tất cả", word: "từ trước tới nay" },
];

const RANGE_SUB: Record<RangeKey, string> = {
  today: "Theo giờ · hôm nay",
  yesterday: "Theo giờ · hôm qua",
  week: "Theo ngày · 7 ngày qua",
  d30: "Theo ngày · 30 ngày qua",
  month: "Theo ngày · tháng này",
  lastMonth: "Theo ngày · tháng trước",
  all: "Theo tháng · tất cả",
  custom: "",
};

// Map khoảng thời gian chung (RangeKey) sang PeriodKey — mốc mặc định của
// So sánh chi nhánh khi đổi bộ lọc chung.
const RANGE_TO_PERIOD: Record<RangeKey, PeriodKey> = {
  today: "today",
  yesterday: "yesterday",
  week: "d7",
  d30: "d30",
  month: "thisMonth",
  lastMonth: "lastMonth",
  all: "all",
  custom: "custom",
};

type TaskType = "orders" | "debt" | "cod" | "stock";

const TASK_TABS: { key: TaskType; label: string }[] = [
  { key: "orders", label: "Đơn xử lý" },
  { key: "debt", label: "Công nợ" },
  { key: "cod", label: "Cần giao" },
  { key: "stock", label: "Tồn cảnh báo" },
];

const TASK_TITLE: Record<TaskType, string> = {
  orders: "Đơn cần xử lý",
  debt: "Công nợ đến hạn",
  cod: "Cần giao (COD)",
  stock: "Tồn cảnh báo",
};

const TASK_ICON: Record<TaskType, { cls: string; icon: React.ReactNode }> = {
  orders: { cls: "dt-ic-cy", icon: <Receipt className="w-[19px] h-[19px]" /> },
  debt: { cls: "dt-ic-go", icon: <CreditCard className="w-[19px] h-[19px]" /> },
  cod: { cls: "dt-ic-de", icon: <Truck className="w-[19px] h-[19px]" /> },
  stock: {
    cls: "dt-ic-er",
    icon: <AlertTriangle className="w-[19px] h-[19px]" />,
  },
};

const LINK: Record<TaskType, string> = {
  orders: "/don-hang/dat-hang",
  debt: "/don-hang/hoa-don",
  cod: "/don-hang/hoa-don",
  stock: "/san-pham/danh-sach",
};

function statusInfo(
  r: TaskRow,
  type: TaskType,
): { cls: string; label: string } {
  if (type === "debt") {
    const cls =
      r.status === "overdue" ? "err" : r.status === "due" ? "warn" : "info";
    const label =
      r.status === "overdue"
        ? "Quá hạn"
        : r.status === "due"
          ? "Đến hạn"
          : "Trong hạn";
    return { cls, label };
  }
  if (type === "stock") {
    return {
      cls: r.status === "low" ? "warn" : "err",
      label:
        r.status === "negative"
          ? "Âm kho"
          : r.status === "out"
            ? "Hết hàng"
            : "Sắp hết",
    };
  }
  if (type === "cod") {
    // Trạng thái hóa đơn (1-8) — nhãn giống trang Hóa đơn.
    const st = r.invoiceStatus ?? Number(r.status);
    const cls =
      st === INVOICE_STATUS.FAILED_DELIVERY
        ? "err"
        : st === INVOICE_STATUS.PROCESSING
          ? "warn"
          : "info";
    return { cls, label: INVOICE_STATUS_LABELS[st] || r.status };
  }
  if (type === "orders") {
    const s = r.status;
    const cls =
      s === "completed"
        ? "ok"
        : s === "pending" || s === "Draft"
          ? "warn"
          : "info";
    const label =
      s === "pending" || s === "Draft"
        ? "Phiếu tạm"
        : s === "partially_invoiced"
          ? "Đã ra 1 phần HĐ"
          : s === "confirmed"
            ? "Đã xác nhận"
            : s === "completed"
              ? "Hoàn thành"
              : s;
    return { cls, label };
  }
  return { cls: "info", label: r.status };
}

const ST_BG: Record<string, string> = {
  warn: "rgba(201,168,76,.14)",
  info: "rgba(0,183,204,.12)",
  ok: "rgba(46,139,143,.14)",
  err: "rgba(192,57,43,.1)",
};
const ST_FG: Record<string, string> = {
  warn: "#9A7A2A",
  info: "#00B7CC",
  ok: "#2E8B8F",
  err: "#C0392B",
};

function StatusChip({ cls, label }: { cls: string; label: string }) {
  return (
    <span
      className="inline-flex items-center gap-[5px] text-[11px] font-semibold px-2 py-0.5 rounded-[20px] mt-1"
      style={{ background: ST_BG[cls], color: ST_FG[cls] }}>
      <i
        className="w-[5px] h-[5px] rounded-full"
        style={{ background: "currentColor" }}
      />
      {label}
    </span>
  );
}

function rightValue(r: TaskRow, type: TaskType) {
  if (type === "stock") {
    return (
      <>
        <div className={`amt ${r.value < 0 ? "neg" : ""}`}>{vi(r.value)}</div>
        <span className="text-[11px]" style={{ color: "var(--dt-text-muted)" }}>
          {r.unit}
        </span>
      </>
    );
  }
  return (
    <div className="amt">
      <DashMoney v={r.value} />
    </div>
  );
}

function timeSub(r: TaskRow, type: TaskType): string {
  if (type === "debt") {
    const a = r.ageDays ?? 0;
    if (a > 0) return `Trễ ${a} ngày`;
    if (a === 0) return "Đến hạn hôm nay";
    return `Còn ${-a} ngày`;
  }
  if (type === "stock") return r.status === "negative" ? "Âm kho" : "Sắp hết";
  if (r.time) {
    const d = new Date(r.time);
    if (!isNaN(d.getTime()))
      return d.toLocaleString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      });
  }
  return "";
}

interface KpiDef {
  show: boolean;
  cls: string;
  icon: React.ReactNode;
  name: string;
  value: React.ReactNode;
  suffix?: string;
  delta?: React.ReactNode;
  dir?: "up" | "down" | "flat";
}

export function DashboardMobileView() {
  const isAdmin = useIsAdmin();
  const canSeeProfit = isAdmin;

  const [range, setRange] = useState<RangeKey>("today");
  const [rangeCustom, setRangeCustom] = useState<CustomDates>();
  const [branchCustom, setBranchCustom] = useState<CustomDates>();
  // Sheet chọn ngày cụ thể: cho bộ lọc chung ("range") hoặc So sánh chi nhánh ("branch").
  const [dateSheet, setDateSheet] = useState<"range" | "branch" | null>(null);
  const [branchId, setBranchId] = useState<number | undefined>(undefined);
  const [branchMetric, setBranchMetric] = useState<"rev" | "profit">("rev");
  const [branchPeriod, setBranchPeriod] = useState<PeriodKey>(
    RANGE_TO_PERIOD["today"],
  );
  const [topProductMetric, setTopProductMetric] = useState<TopMetric>("rev");
  const [taskTab, setTaskTab] = useState<TaskType>("orders");
  const [branchSheet, setBranchSheet] = useState(false);
  const [detail, setDetail] = useState<{ row: TaskRow; type: TaskType } | null>(
    null,
  );

  const { data: branches } = useQuery({
    queryKey: ["dash-branches"],
    queryFn: () => branchesApi.getMyBranches(),
  });

  const rc = range === "custom" ? rangeCustom : undefined;
  const bc = branchPeriod === "custom" ? branchCustom : undefined;
  const rangeWord =
    range === "custom"
      ? customLabel(rangeCustom)
      : RANGES.find((r) => r.key === range)?.word;
  const stats = useQuery({
    queryKey: ["dash-stats", range, branchId, rc],
    queryFn: () => dashboardApi.getStats(range, branchId, rc),
  });
  const trend = useQuery({
    queryKey: ["dash-trend", range, branchId, rc],
    queryFn: () => dashboardApi.getRevenueTrend(range, branchId, rc),
  });
  const branchCmp = useQuery({
    queryKey: ["dash-branchcmp-m", branchPeriod, branchMetric, bc],
    queryFn: () =>
      dashboardApi.getBranchComparison(branchPeriod, branchMetric, bc),
  });
  const tasks = useQuery({
    queryKey: ["dash-tasks-m", taskTab, branchId],
    queryFn: () => dashboardApi.getTasks(taskTab, branchId),
  });
  const taskCounts = useQuery({
    queryKey: ["dash-taskcounts-m", branchId],
    queryFn: () => dashboardApi.getTaskCounts(branchId),
  });
  const topProducts = useQuery({
    queryKey: ["dash-top-products-m", range, branchId, topProductMetric, rc],
    queryFn: () =>
      dashboardApi.getTopProducts({
        limit: 10,
        range,
        custom: rc,
        branchId,
        metric: topProductMetric,
      }),
  });
  const topCustomers = useQuery({
    queryKey: ["dash-top-customers-m"],
    queryFn: () => dashboardApi.getTopCustomers(10),
  });
  const topProductMax = Math.max(
    ...(topProducts.data ?? []).map((p) =>
      topProductMetric === "qty"
        ? p.totalQuantity
        : topProductMetric === "profit"
          ? p.totalProfit
          : p.totalRevenue,
    ),
    1,
  );
  const activities = useQuery({
    queryKey: ["dash-acts"],
    queryFn: () => dashboardApi.getRecentActivities(8),
  });

  const s = stats.data;

  const branchLabel = useMemo(() => {
    if (!branchId) return "Tất cả CN";
    return branches?.find((b) => b.id === branchId)?.name ?? "Chi nhánh";
  }, [branchId, branches]);

  // Branch comparison → tổng theo từng chi nhánh (dạng bars).
  const branchBars = useMemo(() => {
    const list = (branchCmp.data?.branches ?? []).map((b, i) => ({
      id: b.id,
      name: b.name,
      total: b.total,
      color: BRANCH_PALETTE[i % BRANCH_PALETTE.length],
    }));
    return list.sort((a, b) => b.total - a.total);
  }, [branchCmp.data]);
  const branchMax = Math.max(...branchBars.map((b) => b.total), 1);

  const kpis: KpiDef[] = (
    [
      {
        show: true,
        cls: "dt-ic-te",
        icon: <Receipt className="w-[18px] h-[18px]" />,
        name: "Số hóa đơn",
        value: vi(s?.invoiceCount ?? 0),
        delta: s && range !== "all" ? deltaPct(s.invoiceChange) : undefined,
        dir: (s?.invoiceChange ?? 0) >= 0 ? "up" : "down",
      },
      {
        show: true,
        cls: "dt-ic-de",
        icon: <AlignJustify className="w-[18px] h-[18px]" />,
        name: "TB/đơn",
        value: <DashMoney card v={s?.aov ?? 0} />,
        delta: s && range !== "all" ? deltaPct(s.aovChange) : undefined,
        dir: (s?.aovChange ?? 0) >= 0 ? "up" : "down",
      },
      {
        show: true,
        cls: "dt-ic-go",
        icon: <CreditCard className="w-[18px] h-[18px]" />,
        name: "Công nợ phải thu",
        value: <DashMoney card v={s?.totalCustomerDebt ?? 0} />,
        delta: s ? <DashMoney v={s.unpaidAmount} /> : undefined,
        dir: "down",
      },
      {
        show: true,
        cls: "dt-ic-te",
        icon: <FileText className="w-[18px] h-[18px]" />,
        name: "HĐ còn phải thu",
        value: vi(s?.unpaidInvoices ?? 0),
        suffix: "HĐ",
      },
      {
        show: true,
        cls: "dt-ic-cy",
        icon: <Truck className="w-[18px] h-[18px]" />,
        name: "COD luân chuyển",
        value: <DashMoney card v={s?.codAmount ?? 0} />,
        delta: s ? `${s.codCount} đơn` : undefined,
        dir: "up",
      },
      {
        show: true,
        cls: "dt-ic-er",
        icon: <AlertTriangle className="w-[18px] h-[18px]" />,
        name: "Tồn cảnh báo",
        value: vi((s?.lowStockProducts ?? 0) + (s?.outOfStockProducts ?? 0)),
        suffix: "mã",
        delta:
          s && s.negativeStock > 0 ? `${s.negativeStock} âm kho` : "ổn định",
        dir: s && s.negativeStock > 0 ? "down" : "flat",
      },
    ] as KpiDef[]
  ).filter((k) => k.show);

  const QUICK = [
    {
      href: "/ban-hang",
      cls: "dt-ic-cy",
      icon: <Plus className="w-[21px] h-[21px]" />,
      label: "Tạo đơn",
    },
    {
      href: "/khach-hang",
      cls: "dt-ic-go",
      icon: <Wallet className="w-[21px] h-[21px]" />,
      label: "Thu nợ",
    },
    {
      href: "/san-pham/nhap-hang",
      cls: "dt-ic-te",
      icon: <Boxes className="w-[21px] h-[21px]" />,
      label: "Nhập kho",
    },
    {
      href: "/bao-cao/khach-hang",
      cls: "dt-ic-de",
      icon: <BarChart3 className="w-[21px] h-[21px]" />,
      label: "Báo cáo",
    },
  ];

  return (
    <div className="dt-dash dt-m palette-orig">
      {/* Filter pills */}
      <div className="dt-m-filter">
        <button className="dt-m-pill" onClick={() => setBranchSheet(true)}>
          <MapPin className="w-[14px] h-[14px]" />
          <span>{branchLabel}</span>
          <ChevronDown className="w-3 h-3" />
        </button>
        {RANGES.map((r) => (
          <button
            key={r.key}
            className="dt-m-pill"
            data-on={range === r.key}
            onClick={() => {
              setRange(r.key);
              setBranchPeriod(RANGE_TO_PERIOD[r.key]);
            }}>
            {r.label}
          </button>
        ))}
        <button
          className="dt-m-pill"
          data-on={range === "custom"}
          onClick={() => setDateSheet("range")}>
          <Calendar className="w-[14px] h-[14px]" />
          {range === "custom" ? customLabel(rangeCustom) : "Chọn ngày cụ thể"}
        </button>
      </div>

      <div className="dt-m-body">
        {/* Hero */}
        <div className="dt-m-hero">
          <div className="lab">
            <i /> Doanh thu thuần {rangeWord}
          </div>
          <div className="big">
            <DashMoney card v={s?.currentRevenue ?? 0} />
          </div>
          <span className="delta">
            {(s?.revenueChange ?? 0) >= 0 ? (
              <TrendingUp className="w-[13px] h-[13px]" />
            ) : (
              <TrendingDown className="w-[13px] h-[13px]" />
            )}
            {range === "all"
              ? "không có kỳ trước để so"
              : s
                ? `${deltaPct(s.revenueChange)} so kỳ trước`
                : "—"}
          </span>
          <MobileSparkline data={trend.data ?? []} />
          {canSeeProfit && (
            <div className="pf">
              <TrendingUp className="w-4 h-4" style={{ color: "#FFE9B0" }} />
              Lợi nhuận
              <span className="pm">
                biên {Math.round((s?.marginAvg ?? 0) * 100)}%
              </span>
              <span className="pv text-right">
                <DashMoney v={s?.profit ?? 0} />
              </span>
            </div>
          )}
        </div>

        {/* KPIs */}
        <div className="dt-m-sec">
          <h2>Chỉ số chính</h2>
        </div>
        <div className="dt-m-kpis">
          {kpis.map((k, i) => (
            <div key={i} className="dt-m-kpi">
              <span className={`ic ${k.cls}`}>{k.icon}</span>
              <div className="nm">{k.name}</div>
              <div className="v">
                {k.value}
                {k.suffix && <small> {k.suffix}</small>}
              </div>
              {k.delta && (
                <div className={`d ${k.dir}`}>
                  {k.dir === "up" && <TrendingUp className="w-3 h-3" />}
                  {k.dir === "down" && <TrendingDown className="w-3 h-3" />}
                  <span>{k.delta}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Trend chart */}
        <div className="dt-m-card" style={{ marginTop: 18 }}>
          <div className="ch">
            <div>
              <h3>Doanh thu thuần{canSeeProfit ? " / lợi nhuận" : ""}</h3>
              <div className="sub">
                {range === "custom"
                  ? customLabel(rangeCustom)
                  : RANGE_SUB[range]}
              </div>
            </div>
          </div>
          <div className="cb">
            <MobileTrendChart
              data={trend.data ?? []}
              showProfit={canSeeProfit}
            />
          </div>
        </div>

        {/* Branch compare */}
        <div className="dt-m-card" style={{ marginTop: 14 }}>
          <div className="ch">
            <div>
              <h3>So sánh chi nhánh</h3>
              <div className="sub">
                {branchMetric === "profit" ? "Lợi nhuận" : "Doanh thu thuần"} ·{" "}
                <span className="dt-m-subsel">
                  {branchPeriod === "custom"
                    ? customLabel(branchCustom)
                    : PERIOD_LABEL[branchPeriod]}
                  <ChevronDown className="w-3 h-3" />
                  <select
                    aria-label="Thời gian so sánh chi nhánh"
                    value={branchPeriod}
                    onChange={(e) => {
                      const v = e.target.value as PeriodKey;
                      // "Chọn ngày cụ thể" → mở sheet chọn ngày, chỉ áp dụng khi bấm Áp dụng.
                      if (v === "custom") setDateSheet("branch");
                      else setBranchPeriod(v);
                    }}>
                    {BRANCH_PERIODS.map((p) => (
                      <option key={p} value={p}>
                        {PERIOD_LABEL[p]}
                      </option>
                    ))}
                    <option value="custom">
                      {branchPeriod === "custom"
                        ? customLabel(branchCustom)
                        : "Chọn ngày cụ thể…"}
                    </option>
                  </select>
                </span>
              </div>
            </div>
            {canSeeProfit && (
              <div className="dt-m-miniseg ml-auto">
                <button
                  data-on={branchMetric === "rev"}
                  onClick={() => setBranchMetric("rev")}>
                  DT
                </button>
                <button
                  data-on={branchMetric === "profit"}
                  onClick={() => setBranchMetric("profit")}>
                  LN
                </button>
              </div>
            )}
          </div>
          <div className="cb">
            {branchBars.length === 0 ? (
              <div
                className="text-center py-6 text-[13px]"
                style={{ color: "var(--dt-text-muted)" }}>
                Chưa có dữ liệu
              </div>
            ) : (
              branchBars.map((b) => (
                <div key={b.id} className="dt-m-brow">
                  <div className="t">
                    <em style={{ background: b.color }} />
                    {b.name.split("—")[0].trim()}
                    <span className="bv text-right">
                      <DashMoney v={b.total} />
                    </span>
                  </div>
                  <div className="bar">
                    <i
                      style={{
                        width: `${(b.total / branchMax) * 100}%`,
                        background:
                          branchMetric === "profit"
                            ? "linear-gradient(90deg,#E8C96A,#C9A84C)"
                            : "linear-gradient(90deg,#00B7CC,#2E8B8F)",
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick actions */}
        <div className="dt-m-sec">
          <h2>Thao tác nhanh</h2>
        </div>
        <div className="dt-m-qa">
          {QUICK.map((q) => (
            <Link key={q.href} href={q.href}>
              <span className={`qi ${q.cls}`}>{q.icon}</span>
              {q.label}
            </Link>
          ))}
        </div>

        {/* Top 10 sản phẩm bán chạy */}
        <div className="dt-m-sec">
          <h2>Top 10 sản phẩm</h2>
        </div>
        <div className="dt-m-card">
          <div className="ch">
            <div>
              <h3>Sản phẩm bán chạy</h3>
              <div className="sub">
                Theo{" "}
                {topProductMetric === "qty"
                  ? "số lượng"
                  : topProductMetric === "profit"
                    ? "lợi nhuận"
                    : "doanh thu"}{" "}
                · {rangeWord}
              </div>
            </div>
            <div className="dt-m-miniseg ml-auto">
              <button
                data-on={topProductMetric === "rev"}
                onClick={() => setTopProductMetric("rev")}>
                DT
              </button>
              <button
                data-on={topProductMetric === "qty"}
                onClick={() => setTopProductMetric("qty")}>
                SL
              </button>
              {canSeeProfit && (
                <button
                  data-on={topProductMetric === "profit"}
                  onClick={() => setTopProductMetric("profit")}>
                  LN
                </button>
              )}
            </div>
          </div>
          <div className="cb">
            {topProducts.isLoading ? (
              <div
                className="text-center py-6 text-[13px]"
                style={{ color: "var(--dt-text-muted)" }}>
                Đang tải…
              </div>
            ) : (topProducts.data ?? []).length === 0 ? (
              <div
                className="text-center py-6 text-[13px]"
                style={{ color: "var(--dt-text-muted)" }}>
                Chưa có dữ liệu trong kỳ đã chọn
              </div>
            ) : (
              (topProducts.data ?? []).map((p, idx) => {
                const val =
                  topProductMetric === "qty"
                    ? p.totalQuantity
                    : topProductMetric === "profit"
                      ? p.totalProfit
                      : p.totalRevenue;
                const barPct = Math.min(
                  100,
                  Math.max(0, (val / topProductMax) * 100),
                );
                const rankColor =
                  idx === 0
                    ? "#C9A84C"
                    : idx === 1
                      ? "#2E8B8F"
                      : idx === 2
                        ? "#00B7CC"
                        : "var(--dt-text-muted)";
                return (
                  <div key={p.productId} className="dt-m-brow">
                    <div className="t">
                      <span
                        className="dt-mono font-bold text-[12px] w-[20px] shrink-0"
                        style={{ color: rankColor }}>
                        #{idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold text-gray-800">
                          {p.name}
                        </div>
                        <div
                          className="text-[11px] font-normal"
                          style={{ color: "var(--dt-text-muted)" }}>
                          {p.code}
                        </div>
                      </div>
                      <span className="bv shrink-0 text-right">
                        {topProductMetric === "qty" ? (
                          vi(val)
                        ) : (
                          <DashMoney v={val} />
                        )}
                      </span>
                    </div>
                    <div className="bar">
                      <i
                        style={{
                          width: `${barPct}%`,
                          background:
                            topProductMetric === "profit"
                              ? "linear-gradient(90deg,#E8C96A,#C9A84C)"
                              : topProductMetric === "qty"
                                ? "linear-gradient(90deg,#1A5F6A,#00B7CC)"
                                : "linear-gradient(90deg,#00B7CC,#2E8B8F)",
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Top 10 khách hàng mua nhiều nhất */}
        <div className="dt-m-sec">
          <h2>Top 10 khách hàng</h2>
          <Link href="/khach-hang" className="more">
            Tất cả →
          </Link>
        </div>
        <div className="dt-m-card">
          <div className="cb">
            {topCustomers.isLoading ? (
              <div
                className="text-center py-6 text-[13px]"
                style={{ color: "var(--dt-text-muted)" }}>
                Đang tải…
              </div>
            ) : (topCustomers.data ?? []).length === 0 ? (
              <div
                className="text-center py-6 text-[13px]"
                style={{ color: "var(--dt-text-muted)" }}>
                Chưa có dữ liệu
              </div>
            ) : (
              (topCustomers.data ?? []).map((c, idx) => (
                <div key={c.id} className="dt-m-brow">
                  <div className="t">
                    <span
                      className="dt-mono font-bold text-[12px] w-[20px] shrink-0"
                      style={{
                        color:
                          idx < 3
                            ? "var(--dt-primary)"
                            : "var(--dt-text-muted)",
                      }}>
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-gray-800">
                        {c.name}
                      </div>
                      <div
                        className="text-[11px] font-normal"
                        style={{ color: "var(--dt-text-muted)" }}>
                        {c.orderCount} đơn{" "}
                        {c.customerType ? `· ${c.customerType}` : ""}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="bv">
                        <DashMoney v={Number(c.totalPurchased)} />
                      </div>
                      {Number(c.totalDebt) > 0 && (
                        <div
                          className="text-[11px] font-medium"
                          style={{ color: "var(--dt-error)" }}>
                          Nợ: <DashMoney v={Number(c.totalDebt)} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Tasks */}
        <div className="dt-m-sec">
          <h2>Việc cần làm</h2>
        </div>
        <div className="dt-m-tseg">
          {TASK_TABS.map((t) => (
            <button
              key={t.key}
              className="dt-m-tchip"
              data-on={taskTab === t.key}
              onClick={() => setTaskTab(t.key)}>
              {t.label}
              <span className="c">{taskCounts.data?.[t.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-[10px] mt-3">
          {tasks.isLoading ? (
            <div
              className="text-center py-8 text-[13.5px]"
              style={{ color: "var(--dt-text-muted)" }}>
              Đang tải…
            </div>
          ) : (tasks.data ?? []).length === 0 ? (
            <div
              className="text-center py-8 text-[13.5px]"
              style={{ color: "var(--dt-text-muted)" }}>
              Không có mục nào.
            </div>
          ) : (
            (tasks.data ?? []).map((r, i) => {
              const st = statusInfo(r, taskTab);
              return (
                <button
                  key={`${r.code}-${i}`}
                  className="dt-m-titem"
                  onClick={() => setDetail({ row: r, type: taskTab })}>
                  <span className={`tic ${TASK_ICON[taskTab].cls}`}>
                    {TASK_ICON[taskTab].icon}
                  </span>
                  <div className="tm">
                    <span className="code">{r.code}</span>
                    <b>{r.partner}</b>
                    <span>
                      {r.branchName ? `${r.branchName} · ` : ""}
                      {timeSub(r, taskTab)}
                    </span>
                    <div>
                      <StatusChip cls={st.cls} label={st.label} />
                    </div>
                  </div>
                  <div className="tr">{rightValue(r, taskTab)}</div>
                </button>
              );
            })
          )}
        </div>

        {/* Activity */}
        <div className="dt-m-sec">
          <h2>Hoạt động gần đây</h2>
        </div>
        <div className="dt-m-card">
          <div className="cb">
            {(activities.data ?? []).length === 0 ? (
              <div
                className="text-center py-6 text-[13px]"
                style={{ color: "var(--dt-text-muted)" }}>
                Chưa có hoạt động
              </div>
            ) : (
              (activities.data ?? []).map((a) => (
                <div key={a.id} className="dt-m-ait">
                  <span className="aic">
                    <ShoppingCart className="w-[17px] h-[17px]" />
                  </span>
                  <div className="ab">
                    <div className="txt">
                      <b style={{ fontWeight: 600 }}>{a.customerName}</b> đặt
                      hàng <span className="tg">{a.code}</span> ·{" "}
                      <b style={{ fontWeight: 600 }}>
                        <DashMoney v={a.grandTotal} />
                      </b>
                    </div>
                    <div className="meta">
                      {new Date(a.createdAt).toLocaleString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        day: "2-digit",
                        month: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* FAB */}
      <Link href="/ban-hang" className="dt-m-fab" aria-label="Tạo đơn mới">
        <Plus className="w-[26px] h-[26px]" />
      </Link>

      {/* Sheet chọn ngày cụ thể */}
      <MobileSheet
        open={!!dateSheet}
        onClose={() => setDateSheet(null)}
        title="Chọn ngày cụ thể"
        subtitle="Chọn 1 ngày hoặc một khoảng ngày">
        {dateSheet && (
          <CustomRangeBody
            key={dateSheet}
            initial={dateSheet === "range" ? rangeCustom : branchCustom}
            onCancel={() => setDateSheet(null)}
            onApply={(c) => {
              if (dateSheet === "range") {
                setRange("custom");
                setRangeCustom(c);
              }
              // Đổi bộ lọc chung cũng kéo theo So sánh chi nhánh (như các mốc khác).
              setBranchPeriod("custom");
              setBranchCustom(c);
              setDateSheet(null);
            }}
          />
        )}
      </MobileSheet>

      {/* Branch sheet */}
      <MobileSheet
        open={branchSheet}
        onClose={() => setBranchSheet(false)}
        title="Chọn chi nhánh"
        subtitle="Lọc số liệu theo cơ sở">
        <button
          className="dt-m-titem"
          style={{
            width: "100%",
            marginBottom: 10,
            ...(branchId === undefined
              ? {
                  borderColor: "var(--dt-primary)",
                  background: "var(--dt-cyan-bg)",
                }
              : {}),
          }}
          onClick={() => {
            setBranchId(undefined);
            setBranchSheet(false);
          }}>
          <span className="tic dt-ic-cy">
            <MapPin className="w-[19px] h-[19px]" />
          </span>
          <div className="tm">
            <b>Tất cả chi nhánh</b>
            <span>Gộp toàn hệ thống</span>
          </div>
          {branchId === undefined && (
            <Check className="w-5 h-5" style={{ color: "var(--dt-primary)" }} />
          )}
        </button>
        {(branches ?? []).map((b) => (
          <button
            key={b.id}
            className="dt-m-titem"
            style={{
              width: "100%",
              marginBottom: 10,
              ...(branchId === b.id
                ? {
                    borderColor: "var(--dt-primary)",
                    background: "var(--dt-cyan-bg)",
                  }
                : {}),
            }}
            onClick={() => {
              setBranchId(b.id);
              setBranchSheet(false);
            }}>
            <span className="tic dt-ic-te">
              <MapPin className="w-[19px] h-[19px]" />
            </span>
            <div className="tm">
              <b>{b.name}</b>
            </div>
            {branchId === b.id && (
              <Check
                className="w-5 h-5"
                style={{ color: "var(--dt-primary)" }}
              />
            )}
          </button>
        ))}
      </MobileSheet>

      {/* Detail sheet */}
      <MobileSheet
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `${TASK_TITLE[detail.type]} · ${detail.row.code}` : ""}
        subtitle={detail?.row.partner}
        footer={
          detail ? (
            <Link
              href={LINK[detail.type]}
              className="dt-m-btn dt-m-btn-pri"
              onClick={() => setDetail(null)}>
              Mở chi tiết <ChevronRight className="w-4 h-4" />
            </Link>
          ) : undefined
        }>
        {detail && (
          <dl className="dt-m-dl">
            <div className="r">
              <dt>Đối tác</dt>
              <dd>{detail.row.partner}</dd>
            </div>
            {detail.row.branchName && (
              <div className="r">
                <dt>Chi nhánh</dt>
                <dd>{detail.row.branchName}</dd>
              </div>
            )}
            <div className="r">
              <dt>{detail.type === "stock" ? "Tồn hiện tại" : "Giá trị"}</dt>
              <dd
                style={{
                  color:
                    detail.type === "stock" && detail.row.value < 0
                      ? "var(--dt-error)"
                      : "inherit",
                }}>
                {detail.type === "stock" ? (
                  `${vi(detail.row.value)} ${detail.row.unit ?? ""}`
                ) : (
                  <DashMoney v={detail.row.value} />
                )}
              </dd>
            </div>
            {detail.type === "stock" && detail.row.minQuality != null && (
              <div className="r">
                <dt>Tồn tối thiểu</dt>
                <dd>
                  {vi(detail.row.minQuality)} {detail.row.unit}
                </dd>
              </div>
            )}
            <div className="r">
              <dt>Tình trạng</dt>
              <dd>{timeSub(detail.row, detail.type)}</dd>
            </div>
            <div className="r">
              <dt>Trạng thái</dt>
              <dd>
                <StatusChip
                  cls={statusInfo(detail.row, detail.type).cls}
                  label={statusInfo(detail.row, detail.type).label}
                />
              </dd>
            </div>
          </dl>
        )}
      </MobileSheet>
    </div>
  );
}
