"use client";

import { Percent, Sparkles, TrendingUp, UserPlus, Wallet } from "lucide-react";
import type { KhNewCustomers } from "@/lib/api/analytics-khach-hang";
import { DT_COLORS } from "@/lib/dashboard/format";
import { BLANK_LABEL, intText, metricLabel } from "../analyticsFormat";
import { AnalyticsTable, type AnalyticsColumn } from "../shared/AnalyticsTable";
import { ColumnChart, Panel } from "../shared/AnalyticsCharts";
import { fmtDate } from "./KhCharts";
import { QtStacked100 } from "../quan-tri/QtCharts";
import { QtKpi, TONES } from "../quan-tri/QtOverview";
import { pct2 } from "../quan-tri/qtFormat";

const STATUS_SERIES = ["Khách mới", "Quay lại", "Tái kích hoạt"];
const STATUS_COLORS: Record<string, string> = {
  "Khách mới": DT_COLORS.primary,
  "Quay lại": DT_COLORS.primaryMid,
  "Tái kích hoạt": DT_COLORS.gold,
};
import { formatNumber } from "@/lib/utils";
import { useKdParentReps } from "@/lib/hooks/useAnalyticsKinhDoanh";

type Row = KhNewCustomers["list"][number];

const vnd = (v: number) => metricLabel(v, "amount");
const moneyCol = (key: keyof Row, label: string): AnalyticsColumn<Row> => ({
  key,
  label,
  align: "right",
  format: (v) => formatNumber(Math.round(Number(v ?? 0))),
});

/**
 * Trang New Customer. Trang Power BI cùng tên chưa có biểu đồ (chỉ slicer), nên
 * dựng từ các measure khách mới của report: New Customer, revenue_new_customer.
 * withProfit = false (không có quyền Quản trị): ẩn Giá vốn / Lợi nhuận / Biên lợi nhuận.
 */
export function KhNewCustomersView({
  data,
  withProfit,
}: {
  data: KhNewCustomers;
  withProfit: boolean;
}) {
  const parentReps = useKdParentReps();
  const c = data.cards;
  if (!c) return null;
  const showProfit = withProfit && !!c.profit;
  const sum = (get: (r: Row) => number | undefined) =>
    data.list.reduce((s, r) => s + (get(r) ?? 0), 0);
  const netRevenue = sum((r) => r.netRevenue);
  const profit = sum((r) => r.profit);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        <QtKpi
          name="Khách mới"
          card={c.newCustomers}
          fmt={intText}
          compareLabel={data.compareLabel}
          icon={<UserPlus className="w-[18px] h-[18px]" />}
          tone={TONES.revenue}
        />
        <QtKpi
          name="DS Khách Mới"
          card={c.revenueNew}
          fmt={vnd}
          compareLabel={data.compareLabel}
          icon={<Sparkles className="w-[18px] h-[18px]" />}
          tone={TONES.quantity}
        />
        {c.netRevenue && (
          <QtKpi
            name="Doanh Thu Thuần"
            card={c.netRevenue}
            fmt={vnd}
            compareLabel={data.compareLabel}
            icon={<Wallet className="w-[18px] h-[18px]" />}
            tone={TONES.netRevenue}
          />
        )}
        {showProfit && c.profit && (
          <QtKpi
            name="Lợi Nhuận Gộp"
            card={c.profit}
            fmt={vnd}
            compareLabel={data.compareLabel}
            icon={<TrendingUp className="w-[18px] h-[18px]" />}
            tone={TONES.profit}
          />
        )}
        {showProfit && c.margin && (
          <QtKpi
            name="Biên Lợi Nhuận"
            card={c.margin}
            fmt={pct2}
            compareLabel={data.compareLabel}
            icon={<Percent className="w-[18px] h-[18px]" />}
            tone={TONES.margin}
          />
        )}
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        <Panel title="Khách mới theo tháng" subtitle="Số khách cha mua lần đầu">
          <ColumnChart
            rows={data.byMonth.map((r) => ({
              name: `Tháng ${r.m}`,
              value: r.newCustomers,
            }))}
            metric="customers"
            color={DT_COLORS.primary}
          />
        </Panel>
        <Panel title="DS khách mới theo tháng">
          <ColumnChart
            rows={data.byMonth.map((r) => ({
              name: `Tháng ${r.m}`,
              value: r.revenueNew,
            }))}
            metric="amount"
            color={DT_COLORS.gold}
          />
        </Panel>
        {c.netRevenue && (
          <Panel
            title="Doanh thu thuần khách mới theo tháng"
            className={showProfit ? "" : "xl:col-span-2"}>
            <ColumnChart
              rows={data.byMonth.map((r) => ({
                name: `Tháng ${r.m}`,
                value: r.netRevenue ?? 0,
              }))}
              metric="amount"
              title="Doanh thu thuần"
              color={DT_COLORS.primaryMid}
            />
          </Panel>
        )}
        {showProfit && (
          <Panel title="Lợi nhuận gộp khách mới theo tháng">
            <ColumnChart
              rows={data.byMonth.map((r) => ({
                name: `Tháng ${r.m}`,
                value: r.profit ?? 0,
              }))}
              metric="amount"
              title="Lợi nhuận gộp"
              color={TONES.profit[1]}
            />
          </Panel>
        )}
      </div>
      {data.byMonthStatus && (
        <Panel
          title="Tình hình khách mua theo tháng"
          subtitle="Khách cha mua trong tháng: mới / quay lại (có mua tháng trước) / tái kích hoạt">
          <QtStacked100
            groups={data.byMonthStatus.map((r) => `Tháng ${r.m}`)}
            series={STATUS_SERIES}
            value={(g, s) => {
              const r = data.byMonthStatus?.find((x) => `Tháng ${x.m}` === g);
              if (!r) return 0;
              return s === "Khách mới"
                ? r.newCustomers
                : s === "Quay lại"
                  ? r.repeat
                  : r.reacquired;
            }}
            fmt={intText}
            colors={STATUS_COLORS}
          />
        </Panel>
      )}
      <Panel
        title="Danh sách khách mới"
        subtitle="Khách cha có hoá đơn đầu tiên trong tháng phát sinh (Is New Customer This Month)">
        <AnalyticsTable<Row>
          rows={data.list}
          rowKey={(r, i) => `${r.parentName ?? ""}-${i}`}
          columns={[
            {
              key: "parentName",
              label: "Tên Khách Cha",
              format: (v) => (v as string | null) ?? BLANK_LABEL,
            },
            {
              key: "representative",
              label: "Người đại diện",
              value: (r) => (r.parentName && parentReps[r.parentName]) || "",
            },
            {
              key: "firstDate",
              label: "Ngày mua đầu tiên",
              format: (v) => (v ? fmtDate(String(v)) : ""),
            },
            { key: "customerType", label: "Nhóm khách" },
            { key: "region", label: "Vùng" },
            {
              key: "orders",
              label: "Số hoá đơn",
              align: "right",
              format: (v) => formatNumber(Math.round(Number(v))),
            },
            {
              key: "amount",
              label: "Doanh số",
              align: "right",
              format: (v) => formatNumber(Math.round(Number(v))),
            },
            ...(c.netRevenue
              ? [moneyCol("netRevenue", "Doanh thu thuần")]
              : []),
            ...(showProfit
              ? [
                  moneyCol("cost", "Giá vốn"),
                  moneyCol("profit", "Lợi nhuận gộp"),
                  {
                    key: "margin",
                    label: "Biên LN",
                    align: "right" as const,
                    format: (v: unknown) => pct2(v as number | null),
                  },
                ]
              : []),
          ]}
          totals={{
            parentName: null,
            firstDate: null,
            customerType: null,
            region: null,
            orders: sum((r) => r.orders),
            amount: sum((r) => r.amount),
            netRevenue,
            cost: sum((r) => r.cost),
            profit,
            margin: netRevenue ? profit / netRevenue : null,
          }}
        />
      </Panel>
      {c.netRevenue && (
        <div
          className="text-[11.5px] text-right"
          style={{ color: "var(--dt-text-muted)" }}>
          Doanh số, doanh thu{showProfit && ", lợi nhuận"} của khách mới chỉ
          tính trong tháng khách mua lần đầu; từ tháng sau là khách quay lại.
          Doanh thu thuần = doanh số − giảm giá trên hoá đơn − hàng trả (theo
          ngày nhận hàng trả).
          {showProfit &&
            " Lợi nhuận gộp = doanh thu thuần − giá vốn hàng bán (giá vốn lúc bán; thiếu thì giá vốn hiện tại)."}
        </div>
      )}
    </div>
  );
}
