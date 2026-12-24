"use client";

import type {
  DkMover,
  DkProfit,
  DkRow,
  DkSales,
} from "@/lib/api/analytics-kinh-doanh";
import { Money } from "@/components/reports/Money";
import { CurPrevLineChart } from "../KdCharts";
import { BarCell, Block, MiniTable } from "../KdUi";
import { C, full, int, pct, tyTrieu } from "../kdFormat";
import {
  CardGrid,
  DkCard,
  DkSection,
  Growth,
  PeriodHeader,
  RatePill,
  UNIT_NAMES,
  growthOf,
  rateOf,
} from "./DkUi";

const blank = (k: string | null | undefined, empty = "(Chưa rõ)") => k || empty;

/**
 * BC Định Kì › Kinh doanh: thẻ chỉ số, xu hướng, theo team / kênh / vùng / nhóm hàng /
 * thương hiệu, top khách & sản phẩm tăng / giảm. Doanh số = Thành tiền (cùng cơ sở KPI).
 * Mỗi mục có id (dk-…) để mục "Cần xử lý" của tab Tóm tắt cuộn tới.
 */
export function DkSalesTab({
  sales,
  profit,
}: {
  sales: DkSales;
  profit?: DkProfit;
}) {
  const c = sales.cards;
  const g = (t: { current: number; previous: number; lastYear: number }) => ({
    previous: growthOf(t.current, t.previous),
    lastYear: growthOf(t.current, t.lastYear),
  });
  const total = c.sales.current;
  const profitOf = (team: string | null) =>
    profit?.teams.find((t) => (t.key ?? null) === team)?.current;

  return (
    <div className="space-y-3">
      <PeriodHeader period={sales.period} />
      <CardGrid>
        <DkCard
          label="Doanh số"
          value={<Money card v={c.sales.current} fmt={tyTrieu} />}
          {...g(c.sales)}
          plan={{
            toDate: rateOf(c.sales.current, c.sales.planToDate),
            full: rateOf(c.sales.current, c.sales.planFull),
          }}
        />
        <DkCard
          label="Doanh thu thuần"
          value={<Money card v={c.netRevenue.current} fmt={tyTrieu} />}
          {...g(c.netRevenue)}
        />
        {profit && (
          <DkCard
            label="Lợi nhuận gộp"
            value={<Money card v={profit.current.grossProfit} fmt={tyTrieu} />}
            previous={growthOf(
              profit.current.grossProfit,
              profit.previous.grossProfit,
            )}
            lastYear={growthOf(
              profit.current.grossProfit,
              profit.lastYear.grossProfit,
            )}
            sub={`Biên ${pct(profit.current.margin)}`}
          />
        )}
        <DkCard label="Số đơn" value={int(c.orders.current)} {...g(c.orders)} />
        <DkCard
          label="Giá trị đơn trung bình"
          value={<Money card v={c.aov.current} fmt={tyTrieu} />}
          {...g(c.aov)}
        />
        <DkCard
          label="Khách mua"
          value={int(c.customers.current)}
          {...g(c.customers)}
        />
        <DkCard
          label="Khách mới"
          value={int(c.newCustomers.current)}
          {...g(c.newCustomers)}
        />
      </CardGrid>

      <Block
        title={`Xu hướng doanh số theo ${UNIT_NAMES[sales.unit === "year" ? "month" : sales.unit].toLowerCase()}`}>
        <CurPrevLineChart
          rows={sales.trend.map((t) => ({
            label: t.label,
            current: t.current,
            previous: t.lastYear,
          }))}
          metric="amount"
          curLabel="Kỳ này"
          prevLabel="Cùng kỳ năm trước"
          height={260}
        />
      </Block>

      <DkSection id="dk-team" title="Theo team">
        <MiniTable
          head={[
            { label: "Team" },
            { label: "Doanh số", align: "right" },
            { label: "Kế hoạch tới nay", align: "right" },
            { label: "Tiến độ", align: "right" },
            { label: "% cả kỳ", align: "right" },
            { label: "So kỳ trước", align: "right" },
            { label: "So cùng kỳ", align: "right" },
            { label: "Số đơn", align: "right" },
            { label: "Khách mới", align: "right" },
            ...(profit
              ? [
                  { label: "Lợi nhuận gộp", align: "right" as const },
                  { label: "Biên", align: "right" as const },
                ]
              : []),
          ]}
          rows={sales.teams.map((t) => {
            const pl = profitOf(t.key);
            return [
              blank(t.key, "(Chưa gán team)"),
              full(t.current),
              t.planToDate === null ? "—" : full(t.planToDate),
              <RatePill key="r" rate={rateOf(t.current, t.planToDate)} />,
              pct(rateOf(t.current, t.planFull)),
              <Growth key="p" g={growthOf(t.current, t.previous)} />,
              <Growth key="y" g={growthOf(t.current, t.lastYear)} />,
              int(t.orders),
              int(t.newCustomers),
              ...(profit
                ? [pl ? full(pl.grossProfit) : "—", pct(pl?.margin)]
                : []),
            ];
          })}
        />
      </DkSection>

      <div className="grid gap-3 lg:grid-cols-2">
        <DkSection id="dk-channel" title="Theo kênh bán">
          <ShareTable rows={sales.channels} total={total} label="Kênh" />
        </DkSection>
        <DkSection id="dk-region" title="Theo vùng">
          <ShareTable rows={sales.regions} total={total} label="Vùng" />
        </DkSection>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <DkSection id="dk-group" title="Theo nhóm hàng 2026">
          <MiniTable
            head={[
              { label: "Nhóm hàng" },
              { label: "Doanh số", align: "right" },
              { label: "Kế hoạch tới nay", align: "right" },
              { label: "Tiến độ", align: "right" },
              { label: "So kỳ trước", align: "right" },
            ]}
            rows={sales.groups.map((r) => [
              blank(r.key),
              full(r.current),
              r.planToDate === null ? "—" : full(r.planToDate),
              <RatePill key="r" rate={rateOf(r.current, r.planToDate)} />,
              <Growth key="p" g={growthOf(r.current, r.previous)} />,
            ])}
          />
        </DkSection>
        <DkSection id="dk-brand" title="Top 10 thương hiệu">
          <ShareTable rows={sales.brands} total={total} label="Thương hiệu" />
        </DkSection>
      </div>

      <DkSection id="dk-movers" title="Tăng / giảm mạnh nhất so với kỳ trước">
        <div className="grid gap-3 lg:grid-cols-2">
          <MoverTable title="Khách cha tăng" rows={sales.customersUp} />
          <MoverTable title="Khách cha giảm" rows={sales.customersDown} />
          <MoverTable title="Sản phẩm tăng" rows={sales.productsUp} product />
          <MoverTable title="Sản phẩm giảm" rows={sales.productsDown} product />
        </div>
      </DkSection>
    </div>
  );
}

/** Doanh số + tỷ trọng + so kỳ trước / cùng kỳ của 1 chiều. */
function ShareTable({
  rows,
  total,
  label,
}: {
  rows: DkRow[];
  total: number;
  label: string;
}) {
  return (
    <MiniTable
      head={[
        { label },
        { label: "Doanh số", align: "right" },
        { label: "Tỷ trọng", width: "30%" },
        { label: "So kỳ trước", align: "right" },
        { label: "So cùng kỳ", align: "right" },
      ]}
      rows={rows.map((r) => {
        const share = total ? r.current / total : null;
        return [
          blank(r.key),
          full(r.current),
          <BarCell
            key="s"
            width={(share ?? 0) * 100}
            text={pct(share)}
            minText={52}
          />,
          <Growth key="p" g={growthOf(r.current, r.previous)} />,
          <Growth key="y" g={growthOf(r.current, r.lastYear)} />,
        ];
      })}
    />
  );
}

function MoverTable({
  title,
  rows,
  product,
}: {
  title: string;
  rows: DkMover[];
  product?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div
        className="text-[12.5px] font-semibold mb-1"
        style={{ color: C.primary }}>
        {title}
      </div>
      <MiniTable
        head={[
          { label: product ? "Sản phẩm" : "Khách cha" },
          { label: "Kỳ này", align: "right" },
          { label: "Kỳ trước", align: "right" },
          { label: "Chênh lệch", align: "right" },
        ]}
        rows={rows.map((r) => [
          <span
            key="n"
            className="block truncate max-w-[260px]"
            title={r.name ?? r.key}>
            {product ? (r.name ?? r.key) : r.key}
          </span>,
          full(r.current),
          full(r.previous),
          <span
            key="d"
            className="dt-mono"
            style={{ color: r.delta >= 0 ? C.ok : C.warn }}>
            {r.delta >= 0 ? "+" : "−"}
            {full(Math.abs(r.delta))}
          </span>,
        ])}
      />
    </div>
  );
}
