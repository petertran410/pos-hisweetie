"use client";

import { Fragment, useState } from "react";
import {
  Banknote,
  ChevronDown,
  ChevronRight,
  KeyRound,
  ShoppingCart,
  Sparkles,
  UserPlus,
  UserRound,
  Users,
  Crown,
} from "lucide-react";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { Money } from "@/components/reports/Money";
import type { AnalyticsMetric } from "@/lib/api/analytics-reports";
import type {
  CustomerSectionData,
  GrowthCard,
  KdFilters,
  KeyValue,
  RepeatCell,
  PivotDim,
} from "@/lib/api/analytics-kinh-doanh";
import { DT_COLORS } from "@/lib/dashboard/format";
import {
  BLANK_LABEL,
  growthDelta,
  metricTitle,
  money,
  intText,
} from "../analyticsFormat";
import { DonutChart, HBarChart, Panel } from "../shared/AnalyticsCharts";
import { AnalyticsTable } from "../shared/AnalyticsTable";
import {
  CurPrevLineChart,
  MultiLineChart,
  SimpleColumns,
  StackedPercentChart,
  WaterfallChart,
} from "./KdCharts";
import { KdPivot } from "./KdPivot";
import { useKdParentReps } from "@/lib/hooks/useAnalyticsKinhDoanh";
import { BarCell, MiniTable } from "./KdUi";
import { fmtDate, full, int, pbiGrowthColor, pct } from "./kdFormat";
import { formatNumber } from "@/lib/utils";

const kv = (list: KeyValue[] = []) =>
  list.map((r) => ({ name: r.key ?? BLANK_LABEL, value: r.value }));
const months = (d: CustomerSectionData) =>
  [...new Set((d.waterfall ?? []).map((w) => w.month))].map((m) => ({
    key: String(m),
    label: `Tháng ${m}`,
  }));

export const AXIS_OPTIONS = [
  { key: "day", label: "Ngày" },
  { key: "weekday", label: "Thứ" },
  { key: "month", label: "Tháng" },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// Tất Cả
// ─────────────────────────────────────────────────────────────────────────────
export function OverviewSection({
  data,
  axisSeg,
}: {
  data: CustomerSectionData;
  axisSeg: React.ReactNode;
}) {
  const metric = (data.metric ?? "amount") as AnalyticsMetric;
  const m = metricTitle(metric);
  const vs = data.compareLabel ? `so với ${data.compareLabel}` : undefined;
  const card = (
    name: string,
    v: GrowthCard | undefined,
    fmt: (n: number) => string,
    icon: React.ReactNode,
    accent: string,
  ) => {
    const g = growthDelta(v?.growth ?? null);
    return (
      <KpiCard
        name={name}
        value={
          v?.current === null || v?.current === undefined ? (
            "—"
          ) : (
            <Money card v={v.current} fmt={fmt} />
          )
        }
        delta={g.delta}
        deltaDir={g.dir}
        vs={vs}
        icon={icon}
        iconBg="#E0F6F9"
        iconColor={accent}
        accent={accent}
      />
    );
  };
  const c = data.cards;
  const mk = months(data);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        {card(
          "Doanh Số",
          c?.revenue,
          money,
          <Banknote className="w-[18px] h-[18px]" />,
          "#00A5B5",
        )}
        {card(
          "Khách Mua Hàng",
          c?.activeCustomers,
          intText,
          <Users className="w-[18px] h-[18px]" />,
          "#2E8B8F",
        )}
        {card(
          "Khách mới",
          c?.newCustomers,
          intText,
          <UserPlus className="w-[18px] h-[18px]" />,
          "#1A5F6A",
        )}
        {card(
          "DS Khách Mới",
          c?.newRevenue,
          money,
          <Sparkles className="w-[18px] h-[18px]" />,
          "#C9A84C",
        )}
        {card(
          "DS Key PerSale",
          c?.keyPerSale,
          money,
          <KeyRound className="w-[18px] h-[18px]" />,
          "#00A5B5",
        )}
        {card(
          "Doanh Số VIP",
          c?.vip,
          money,
          <Crown className="w-[18px] h-[18px]" />,
          "#9A7A2A",
        )}
        {card(
          "ARPC",
          c?.arpc,
          money,
          <UserRound className="w-[18px] h-[18px]" />,
          "#1A5F6A",
        )}
        {card(
          "AOV",
          c?.aov,
          money,
          <ShoppingCart className="w-[18px] h-[18px]" />,
          "#2E8B8F",
        )}
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Panel
          title="Tình hình mua hàng của khách"
          subtitle="Năm nay so với năm trước"
          right={axisSeg}>
          <CurPrevLineChart
            rows={(data.trend ?? []).map((t) => ({
              label: t.label,
              current: t.current ?? 0,
              previous: t.previous ?? 0,
            }))}
            metric={metric}
          />
        </Panel>
        <Panel title="Tỷ trọng loại khách theo tháng">
          <StackedPercentChart
            xKeys={mk}
            points={(data.byCustomerTypeMonth ?? []).map((p) => ({
              x: String(p.month),
              series: p.key ?? BLANK_LABEL,
              value: p.value,
            }))}
          />
        </Panel>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Panel
          title="Tình hình khách mua theo tháng"
          subtitle="Tỷ trọng theo loại hàng">
          <StackedPercentChart
            xKeys={mk}
            points={(data.byProductTypeMonth ?? []).map((p) => ({
              x: String(p.month),
              series: p.key ?? BLANK_LABEL,
              value: p.value,
            }))}
          />
        </Panel>
        <Panel title="Tình Hình Tăng Trưởng Qua Tháng" subtitle={`MoM ${m}`}>
          <WaterfallChart
            rows={(data.waterfall ?? []).map((w) => ({
              label: `Tháng ${w.month}`,
              growth: w.growth,
            }))}
          />
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        <Panel title="Top 10 Khách Bán Chạy Nhất">
          <HBarChart
            rows={kv(data.topCustomers)}
            metric={metric}
            color={DT_COLORS.primary}
          />
        </Panel>
        <Panel title={`${m} Theo Miền`}>
          <DonutChart rows={kv(data.byRegion)} metric={metric} />
        </Panel>
        <Panel title="Danh Mục Hàng Của Khách">
          <DonutChart rows={kv(data.byCategory)} metric={metric} />
        </Panel>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Panel
          title={`${m} Theo Tỉnh`}
          subtitle="Thay bản đồ Power BI · không lọc theo thương hiệu">
          <HBarChart
            rows={kv(data.byProvince)}
            metric={metric}
            color={DT_COLORS.primaryDeep}
            maxHeight={420}
          />
        </Panel>
        <Panel title="Tình hình kinh doanh theo nhóm khách">
          <AnalyticsTable
            columns={[
              {
                key: "key",
                label: "Nhóm khách",
                format: (v) =>
                  v === "__total__" ? "Tổng" : String(v ?? BLANK_LABEL),
              },
              {
                key: "quantity",
                label: "Sản Lượng Thuần",
                align: "right",
                format: (v) => full(Number(v)),
              },
              {
                key: "orders",
                label: "Hóa Đơn",
                align: "right",
                format: (v) => full(Number(v)),
              },
              {
                key: "revenue",
                label: "Doanh Số",
                align: "right",
                format: (v) => full(Number(v)),
              },
              {
                key: "aov",
                label: "AOV",
                align: "right",
                format: (v) => (v === null ? "" : full(Number(v))),
              },
              {
                key: "aoc",
                label: "AOC",
                align: "right",
                format: (v) =>
                  v === null
                    ? ""
                    : formatNumber(Number(v), "en-US", {
                        max: 2,
                      }),
              },
              {
                key: "arpc",
                label: "ARPC",
                align: "right",
                format: (v) => (v === null ? "" : full(Number(v))),
              },
              {
                key: "newCustomers",
                label: "Số Lượng Khách Mới",
                align: "right",
                format: (v) => full(Number(v)),
              },
            ]}
            rows={(data.byCustomerType ?? []).filter(
              (r) => r.key !== "__total__",
            )}
            totals={
              (data.byCustomerType ?? []).find((r) => r.key === "__total__") ??
              null
            }
            rowKey={(r) => String(r.key)}
          />
        </Panel>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Vùng
// ─────────────────────────────────────────────────────────────────────────────
export function RegionSection({
  data,
  axisSeg,
}: {
  data: CustomerSectionData;
  axisSeg: React.ReactNode;
}) {
  const metric = (data.metric ?? "amount") as AnalyticsMetric;
  const regions = [
    ...new Set(
      ((data.trend as unknown as { region: string | null }[]) ?? []).map(
        (t) => t.region ?? BLANK_LABEL,
      ),
    ),
  ];
  return (
    <div className="space-y-3">
      <Panel
        title="Tình hình mua hàng của khách"
        subtitle="Theo vùng"
        right={axisSeg}>
        <MultiLineChart
          xKeys={data.axisKeys ?? []}
          series={regions}
          points={(
            (data.trend ?? []) as unknown as {
              region: string | null;
              key: string;
              value: number;
            }[]
          ).map((t) => ({
            x: t.key,
            series: t.region ?? BLANK_LABEL,
            value: t.value,
          }))}
          metric={metric}
        />
      </Panel>
      <div className="grid gap-3 xl:grid-cols-[3fr_2fr]">
        <Panel title="Tình hình mua hàng của khách theo vùng">
          <AnalyticsTable
            columns={[
              {
                key: "key",
                label: "Vùng",
                format: (v) =>
                  v === "__total__" ? "Tổng" : String(v ?? BLANK_LABEL),
              },
              {
                key: "revenue",
                label: "Tổng Tiền Hàng",
                align: "right",
                format: (v) => full(Number(v)),
              },
              {
                key: "activeCustomers",
                label: "Khách Mua Hàng",
                align: "right",
                format: (v) => full(Number(v)),
              },
              {
                key: "aov",
                label: "AOV",
                align: "right",
                format: (v) => (v === null ? "" : full(Number(v))),
              },
              {
                key: "newCustomers",
                label: "Khách Mới",
                align: "right",
                format: (v) => full(Number(v)),
              },
            ]}
            rows={(data.table ?? []).filter((r) => r.key !== "__total__")}
            totals={
              (data.table ?? []).find((r) => r.key === "__total__") ?? null
            }
            rowKey={(r) => String(r.key)}
          />
        </Panel>
        <Panel title={`${metricTitle(metric)} Theo Miền`}>
          <DonutChart rows={kv(data.byRegion)} metric={metric} />
        </Panel>
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        <Panel title={`${metricTitle(metric)} theo loại khách và vùng`}>
          <TypeRegionTable rows={data.byTypeRegion ?? []} metric={metric} />
        </Panel>
        <Panel title={`${metricTitle(metric)} theo tỉnh / thành`}>
          <HBarChart
            rows={kv(data.byProvince)}
            metric={metric}
            color={DT_COLORS.primary}
          />
        </Panel>
      </div>
    </div>
  );
}

/** Bảng loại khách (hàng) × vùng (cột) — có dòng / cột tổng. */
function TypeRegionTable({
  rows,
  metric,
}: {
  rows: NonNullable<CustomerSectionData["byTypeRegion"]>;
  metric: AnalyticsMetric;
}) {
  const label = (v: string | null) => v ?? BLANK_LABEL;
  const regions = [...new Set(rows.map((r) => label(r.region)))].sort();
  const types = [...new Set(rows.map((r) => label(r.customerType)))].sort();
  const cell = new Map(
    rows.map((r) => [`${label(r.customerType)}|${label(r.region)}`, r.value]),
  );
  // Số khách / hoá đơn không cộng được qua các nhóm → không có dòng / cột tổng.
  const additive = metric === "amount" || metric === "quantity";
  const sum = (list: number[]) => list.reduce((s, v) => s + v, 0);
  type Row = { key: string } & Record<string, number | string | null>;
  const data: Row[] = types.map((t) => {
    const r: Row = { key: t };
    for (const g of regions) r[g] = cell.get(`${t}|${g}`) ?? null;
    if (additive)
      r.__total = sum(regions.map((g) => cell.get(`${t}|${g}`) ?? 0));
    return r;
  });
  const totals: Row | null = additive
    ? {
        key: "Tổng",
        ...Object.fromEntries(
          regions.map((g) => [
            g,
            sum(types.map((t) => cell.get(`${t}|${g}`) ?? 0)),
          ]),
        ),
        __total: sum(rows.map((r) => r.value)),
      }
    : null;
  const fmt = (v: unknown) =>
    v === null || v === undefined ? "" : full(Number(v));
  return (
    <AnalyticsTable<Row>
      columns={[
        { key: "key", label: "Loại khách" },
        ...regions.map((g) => ({
          key: g,
          label: g,
          align: "right" as const,
          format: fmt,
        })),
        ...(additive
          ? [
              {
                key: "__total",
                label: "Tổng",
                align: "right" as const,
                format: fmt,
              },
            ]
          : []),
      ]}
      rows={data}
      totals={totals}
      rowKey={(r) => String(r.key)}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Chi Tiết
// ─────────────────────────────────────────────────────────────────────────────
/** Hai bảng pivot của mục Chi Tiết (trang gửi sớm request với cột mặc định). */
export const DETAIL_PIVOT_REGION = {
  rows: ["region", "parent_name", "product_name"] as PivotDim[],
  growth: "mom" as const,
};
export const DETAIL_PIVOT_WEEK = {
  rows: ["parent_name", "product_name"] as PivotDim[],
  cols: "week" as const,
  growth: "wow" as const,
};

export function DetailSection({
  data,
  filters,
}: {
  data: CustomerSectionData;
  filters: KdFilters;
}) {
  const [cols, setCols] = useState<"month" | "week">("month");
  const parentReps = useKdParentReps();
  // Khách key: theo khách cha; khách VIP: tên tài khoản chính, người đại diện theo khách cha của nó.
  const wowList = (
    rows: {
      name: string | null;
      parent: string | null;
      growth: number | null;
    }[],
    color: string,
    nameLabel = "Tên Khách Cha",
  ) => {
    const max = Math.max(0.0001, ...rows.map((r) => Math.abs(r.growth ?? 0)));
    return (
      <MiniTable
        head={[
          { label: nameLabel },
          { label: "Người đại diện" },
          { label: "So với kỳ trước (%)", width: "40%" },
        ]}
        rows={rows.map((r) => [
          <span key="k" className="line-clamp-1" title={r.name ?? ""}>
            {r.name ?? BLANK_LABEL}
          </span>,
          <span key="r" className="line-clamp-1">
            {(r.parent && parentReps[r.parent]) || ""}
          </span>,
          <BarCell
            key="b"
            width={(Math.abs(r.growth ?? 0) / max) * 100}
            text={pct(r.growth, 2)}
            color={color}
            minText={70}
          />,
        ])}
      />
    );
  };
  // Kỳ đang lọc so với kỳ so sánh của các thẻ "Tất Cả" (backend trả nhãn ngày).
  const cmpNote = data.compare
    ? `${data.compare.label} so với ${data.compare.previousLabel}`
    : undefined;
  const keyNote = cmpNote && `${cmpNote} · khách cha của khách VIP Cty`;
  const vipNote = cmpNote && `${cmpNote} · gộp mã chính + mã phụ`;
  const keyRows = (rows: CustomerSectionData["increase"] = []) =>
    rows.map((r) => ({ name: r.key, parent: r.key, growth: r.growth }));
  return (
    <div className="space-y-3">
      <Panel
        title="Tổng hợp doanh số theo khách hàng"
        subtitle="Vùng › Khách cha › Sản phẩm · Giá trị theo chỉ số đang chọn + tăng trưởng MoM"
        right={
          <div className="dt-seg dt-seg-sm">
            {(["month", "week"] as const).map((c) => (
              <button
                key={c}
                type="button"
                data-on={cols === c}
                onClick={() => setCols(c)}>
                {c === "month" ? "Tháng" : "Tuần"}
              </button>
            ))}
          </div>
        }>
        <KdPivot
          filters={filters}
          rows={DETAIL_PIVOT_REGION.rows}
          rowLabel="Vùng / Tên Khách Cha / Tên Sản Phẩm"
          repDim="parent_name"
          cols={cols}
          growth={DETAIL_PIVOT_REGION.growth}
          heat
          measures={[
            { key: "metric", label: "Giá trị" },
            { key: "growth", label: "Tăng trưởng MoM (%)" },
          ]}
        />
      </Panel>
      <Panel
        title="Tổng hợp doanh số theo khách hàng (theo tuần)"
        subtitle="Khách cha › Sản phẩm · Doanh Số WoW % (tuần chưa hết: so với cùng các thứ của tuần trước)">
        <KdPivot
          filters={filters}
          rows={DETAIL_PIVOT_WEEK.rows}
          rowLabel="Tên Khách Cha / Tên Sản Phẩm"
          repDim="parent_name"
          cols={DETAIL_PIVOT_WEEK.cols}
          growth={DETAIL_PIVOT_WEEK.growth}
          measures={[
            { key: "metric", label: "Giá trị" },
            { key: "growth", label: "Doanh Số WoW %" },
          ]}
        />
      </Panel>
      <div className="grid gap-3 xl:grid-cols-2">
        <Panel title="10 KH key tăng mua" subtitle={keyNote}>
          {wowList(keyRows(data.increase), "#27AE60")}
        </Panel>
        <Panel title="10 KH key giảm mua" subtitle={keyNote}>
          {wowList(keyRows(data.decrease), "#EB5757")}
        </Panel>
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        <Panel title="10 KH VIP tăng mua" subtitle={vipNote}>
          {wowList(data.vip?.increase ?? [], "#27AE60", "Tên Khách VIP")}
        </Panel>
        <Panel title="10 KH VIP giảm mua" subtitle={vipNote}>
          {wowList(data.vip?.decrease ?? [], "#EB5757", "Tên Khách VIP")}
        </Panel>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Repeat Customer
// ─────────────────────────────────────────────────────────────────────────────
export function RepeatSection({ data }: { data: CustomerSectionData }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const monthsList = (data.months ?? []).map(String);
  const rateCols = [
    "revenue",
    "orders",
    "active",
    "newCustomers",
    "picTotal",
    "rate",
  ] as const;
  const rateLabels = [
    "Doanh Số",
    "Tổng Hóa Đơn",
    "Khách Mua Hàng",
    "Khách Mới",
    "Tổng Khách PIC",
    "% Khách Mua Lại",
  ];
  const cells = (c: Record<string, RepeatCell>, total: RepeatCell) =>
    [...monthsList, "__T"].map((mm) => {
      const x = mm === "__T" ? total : c[mm];
      return rateCols.map((k) => (
        <td
          key={`${mm}-${k}`}
          className="px-2 py-1 text-right dt-mono border-l whitespace-nowrap">
          {!x
            ? ""
            : k === "rate"
              ? x.rate === null
                ? ""
                : pct(x.rate, 2)
              : full(x[k])}
        </td>
      ));
    });
  const teams = [
    ...new Set((data.picByTeamRegion ?? []).map((r) => r.team ?? BLANK_LABEL)),
  ];
  return (
    <div className="space-y-3">
      <div className="grid gap-3 xl:grid-cols-3">
        <Panel title="Tỷ Lệ Khách Cũ Tái Mua Lại ( Trên Số Khách Sale Admin Phụ Trách)">
          <SimpleColumns
            rows={(data.byGroup ?? []).map((g) => ({
              name: g.key,
              value: g.rate ?? 0,
            }))}
            format={(v) => pct(v, 0)}
          />
        </Panel>
        <Panel title="Tỷ Lệ Khách Cũ Tái Mua Lại theo vùng">
          <SimpleColumns
            rows={(data.byGroupRegion ?? []).map((g) => ({
              name: `${g.group ?? ""} · ${g.region ?? BLANK_LABEL}`,
              value: g.rate ?? 0,
            }))}
            format={(v) => pct(v, 0)}
            color={DT_COLORS.primaryMid}
          />
        </Panel>
        <Panel
          title="Khách Hàng Sale Phụ Trách"
          subtitle="Số khách cha theo nhóm bán (khách) × vùng">
          <MiniTable
            head={[
              { label: "Nhóm Bán / Vùng" },
              { label: "Khách Phụ Trách", align: "right" },
            ]}
            rows={teams.flatMap((t) =>
              (data.picByTeamRegion ?? [])
                .filter((r) => (r.team ?? BLANK_LABEL) === t)
                .map((r) => [
                  `${t} · ${r.region ?? BLANK_LABEL}`,
                  int(r.value),
                ]),
            )}
          />
        </Panel>
      </div>

      <Panel
        title="Tổng Hợp Theo Khách Phân Bổ Cho Từng Sale Admin"
        subtitle="Nhóm khách › Vùng × Tháng">
        <div
          className="border rounded-lg overflow-auto max-h-[520px]"
          style={{ borderColor: "var(--dt-border)" }}>
          <table className="text-[12px] border-collapse min-w-full">
            <thead
              className="sticky top-0 z-10"
              style={{ background: "#F3F8F9" }}>
              <tr>
                <th
                  rowSpan={2}
                  className="sticky left-0 z-20 px-2.5 py-2 text-left border-b"
                  style={{ background: "#F3F8F9" }}>
                  Nhóm Khách / Vùng
                </th>
                {[...monthsList, "Tổng"].map((mm) => (
                  <th
                    key={mm}
                    colSpan={6}
                    className="px-2 py-1.5 text-center border-b border-l">
                    {mm}
                  </th>
                ))}
              </tr>
              <tr>
                {[...monthsList, "__T"].map((mm) =>
                  rateLabels.map((l) => (
                    <th
                      key={`${mm}-${l}`}
                      className="px-2 py-1 text-right border-b border-l font-medium whitespace-nowrap">
                      {l}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {(data.pivot ?? []).map((r) => {
                const key = r.key ?? "__null";
                const tot = r.key === "__total__";
                return (
                  <Fragment key={key}>
                    <tr
                      className={`border-b ${tot ? "font-bold bg-[#F3F8F9]" : ""}`}>
                      <td className="sticky left-0 bg-white px-2.5 py-1 whitespace-nowrap">
                        {tot ? (
                          "Tổng"
                        ) : (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 font-medium"
                            onClick={() =>
                              setOpen((o) => ({ ...o, [key]: !o[key] }))
                            }>
                            {open[key] ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                            {r.key ?? BLANK_LABEL}
                          </button>
                        )}
                      </td>
                      {cells(r.cells, r.total)}
                    </tr>
                    {open[key] &&
                      (r.children ?? []).map((ch) => (
                        <tr key={`${key}-${ch.key}`} className="border-b">
                          <td className="sticky left-0 bg-white px-2.5 py-1 pl-8 whitespace-nowrap">
                            {ch.key ?? BLANK_LABEL}
                          </td>
                          {cells(ch.cells, ch.total)}
                        </tr>
                      ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Danh Sách Khách Phân Bổ Cho Từng Sale Admin"
        subtitle={
          data.customerCount &&
          data.customerCount > (data.customers?.length ?? 0)
            ? `Hiện ${formatNumber(data.customers?.length)} / ${formatNumber(data.customerCount)} khách (sắp theo doanh số năm nay)`
            : undefined
        }>
        <AnalyticsTable
          columns={[
            { key: "code", label: "Mã Khách" },
            { key: "name", label: "Tên Khách" },
            {
              key: "representative",
              label: "Người Đại Diện",
              format: (v) => (v as string | null) ?? "",
            },
            { key: "parentName", label: "Tên Khách Cha" },
            { key: "group", label: "Nhóm Khách Hàng" },
            { key: "province", label: "Tỉnh Thành" },
            {
              key: "lastOrder",
              label: "Ngày Mua Hàng Gần Nhất",
              format: (v) => (v ? fmtDate(String(v)) : ""),
            },
            {
              key: "ytd",
              label: "Doanh Số Năm Nay",
              align: "right",
              format: (v) => (v === null ? "" : full(Number(v))),
            },
            {
              key: "lastMonth",
              label: "Doanh Số Tháng Trước",
              align: "right",
              format: (v) => (v === null ? "" : full(Number(v))),
            },
            {
              key: "currentMonth",
              label: "Doanh Số Tháng Này",
              align: "right",
              format: (v) => (v === null ? "" : full(Number(v))),
            },
            {
              key: "mom",
              label: "% Tăng Trưởng",
              align: "right",
              format: (v) => (v === null ? "" : pct(Number(v), 2)),
              color: (v) => pbiGrowthColor(v as number | null),
            },
          ]}
          rows={data.customers ?? []}
          rowKey={(r) => r.code}
          maxHeight={480}
        />
      </Panel>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Demand
// ─────────────────────────────────────────────────────────────────────────────
export function DemandSection({ data }: { data: CustomerSectionData }) {
  const ms = (data.months ?? []).map(Number);
  const rows = data.rows ?? [];
  return (
    <Panel
      title="Theo Dõi Demand"
      subtitle={`Đang tính toán theo ${data.unit === "bulk" ? "Thùng" : "Gói"} · ${formatNumber(rows.length)} sản phẩm · nguồn: nhu cầu khách (POS › Demand), chỉ tháng đã xác nhận`}>
      <div
        className="border rounded-lg overflow-auto max-h-[560px]"
        style={{ borderColor: "var(--dt-border)" }}>
        <table className="text-[12px] border-collapse min-w-full">
          <thead
            className="sticky top-0 z-10"
            style={{ background: "#F3F8F9" }}>
            <tr>
              <th
                rowSpan={2}
                className="sticky left-0 z-20 px-2.5 py-2 text-left border-b"
                style={{ background: "#F3F8F9" }}>
                Tên Hàng
              </th>
              {ms.map((m) => (
                <th
                  key={m}
                  colSpan={3}
                  className="px-2 py-1.5 text-center border-b border-l">
                  Tháng {String(m).padStart(2, "0")}
                </th>
              ))}
            </tr>
            <tr>
              {ms.map((m) =>
                ["Demand", "Thực Tế", "+/ - Hàng"].map((l) => (
                  <th
                    key={`${m}-${l}`}
                    className="px-2 py-1 text-right border-b border-l font-medium whitespace-nowrap">
                    {l}
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={1 + ms.length * 3}
                  className="p-6 text-center"
                  style={{ color: "var(--dt-text-muted)" }}>
                  Không có dữ liệu demand trong kỳ
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.code} className="border-b">
                <td className="sticky left-0 bg-white px-2.5 py-1 whitespace-nowrap">
                  {r.name}
                </td>
                {ms.map((m) => {
                  const d = r.demand[m];
                  const a = r.actual[m];
                  const diff = (a ?? 0) - (d ?? 0);
                  const fmt = (v: number | undefined) =>
                    v === undefined ? "" : formatNumber(v, "en-US", { max: 1 });
                  return (
                    <Fragment key={m}>
                      <td className="px-2 py-1 text-right dt-mono border-l">
                        {fmt(d)}
                      </td>
                      <td className="px-2 py-1 text-right dt-mono">{fmt(a)}</td>
                      <td
                        className="px-2 py-1 text-right dt-mono"
                        style={{
                          color:
                            d === undefined && a === undefined
                              ? undefined
                              : diff < 0
                                ? "#EB5757"
                                : "#27AE60",
                        }}>
                        {d === undefined && a === undefined ? "" : fmt(diff)}
                      </td>
                    </Fragment>
                  );
                })}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && data.total && (
            <tfoot className="sticky bottom-0 bg-gray-50 font-semibold">
              <tr className="border-t">
                <td className="sticky left-0 bg-gray-50 px-2.5 py-1.5">Tổng</td>
                {ms.map((m) => {
                  const d = data.total!.demand[m] ?? 0;
                  const a = data.total!.actual[m] ?? 0;
                  const fmt = (v: number) =>
                    formatNumber(v, "en-US", { max: 1 });
                  return (
                    <Fragment key={m}>
                      <td className="px-2 py-1.5 text-right dt-mono border-l">
                        {fmt(d)}
                      </td>
                      <td className="px-2 py-1.5 text-right dt-mono">
                        {fmt(a)}
                      </td>
                      <td
                        className={`px-2 py-1.5 text-right dt-mono ${a - d < 0 ? "text-red-700" : "text-green-700"}`}>
                        {fmt(a - d)}
                      </td>
                    </Fragment>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </Panel>
  );
}
