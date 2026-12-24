"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type {
  DkCash,
  DkFinance,
  DkFinancePl,
  DkPayables,
  DkPeriod,
  DkReceivables,
} from "@/lib/api/analytics-kinh-doanh";
import { FullMoney, Money } from "@/components/reports/Money";
import { MultiLineChart, SimpleColumns } from "../KdCharts";
import { MiniTable } from "../KdUi";
import { C, fmtDate, full, int, pct, tyTrieu } from "../kdFormat";
import {
  CardGrid,
  DkCard,
  DkSection,
  Growth,
  PeriodHeader,
  growthOf,
} from "./DkUi";

const METHOD_NAMES: Record<string, string> = {
  cash: "Tiền mặt",
  transfer: "Chuyển khoản",
  ewallet: "Ví điện tử",
};

const days = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : `${int(v)} ngày`;

/**
 * BC Định Kì › Tài chính: Kết quả kinh doanh (lãi thuần), Tiền (sổ quỹ + quỹ tiền mặt nội
 * bộ), Công nợ phải thu, Công nợ phải trả. Mỗi phần chỉ có khi người xem có quyền của báo
 * cáo gốc (prop undefined = ẩn). Không theo bộ lọc sản phẩm.
 */
export function DkFinanceTab({
  period,
  netProfit,
  cash,
  receivables,
  payables,
}: {
  period: DkPeriod;
  netProfit?: DkFinance;
  cash?: DkCash;
  receivables?: DkReceivables;
  payables?: DkPayables;
}) {
  return (
    <div className="space-y-3">
      <PeriodHeader period={period} />
      <div className="text-[12px]" style={{ color: C.muted }}>
        Tab Tài chính tính trên toàn công ty, không theo bộ lọc sản phẩm.
      </div>
      {netProfit && <ProfitLossSection data={netProfit} />}
      {cash && <CashSection data={cash} />}
      {receivables && (
        <ReceivableSection
          data={receivables}
          toToday={period.current.to === receivables.today}
        />
      )}
      {payables && <PayableSection data={payables} />}
    </div>
  );
}

/** Bảng cân đối: Đầu kỳ → các dòng phát sinh (+/−) → Cuối kỳ, 3 cột kỳ này / kỳ trước / cùng kỳ. */
function BalanceTable<T>({
  rows,
  periods,
}: {
  rows: { label: string; sign?: "+" | "−" | "="; get: (p: T) => number }[];
  /** null = kỳ không có số (hiện "—"). */
  periods: [T | null, T | null, T | null];
}) {
  return (
    <MiniTable
      head={[
        { label: "" },
        { label: "Kỳ này", align: "right" },
        { label: "Kỳ trước", align: "right" },
        { label: "Cùng kỳ năm trước", align: "right" },
      ]}
      rows={rows.map((r) => {
        const strong = !r.sign || r.sign === "=";
        const cell = (p: T | null): ReactNode =>
          p === null ? "—" : strong ? <b>{full(r.get(p))}</b> : full(r.get(p));
        return [
          <span key="l" className={strong ? "font-semibold" : ""}>
            {r.sign && r.sign !== "=" ? `${r.sign} ` : ""}
            {r.label}
          </span>,
          cell(periods[0]),
          cell(periods[1]),
          cell(periods[2]),
        ];
      })}
    />
  );
}

/** Top khách / NCC đang nợ nhiều nhất (số hiện tại). */
function TopDebtTable({
  rows,
  who,
}: {
  rows: { key: string; name: string | null; debt: number }[];
  who: string;
}) {
  return (
    <MiniTable
      head={[
        { label: "Mã" },
        { label: who },
        { label: "Đang nợ", align: "right" },
      ]}
      rows={rows.map((r) => [
        r.key,
        <span
          key="n"
          className="block truncate max-w-[280px]"
          title={r.name ?? ""}>
          {r.name ?? "—"}
        </span>,
        full(r.debt),
      ])}
    />
  );
}

function Sub({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div
        className="text-[12.5px] font-semibold mb-1"
        style={{ color: C.primary }}>
        {title}
      </div>
      {children}
    </div>
  );
}

// ─── Kết quả kinh doanh (lãi thuần) ───────────────────────────────────────────
function ProfitLossSection({ data }: { data: DkFinance }) {
  const c = data.current;
  const p = data.previous;
  const g = (f: (x: DkFinancePl) => number) =>
    c && p ? growthOf(f(c), f(p)) : null;
  const gy = (f: (x: DkFinancePl) => number) =>
    c && data.lastYear ? growthOf(f(c), f(data.lastYear)) : null;
  const money = (v: number | undefined) =>
    v === undefined ? "—" : <Money card v={v} fmt={tyTrieu} />;
  const groupLabel = new Map<string, string>(
    data.groups.map((x) => [x.key, x.label]),
  );
  groupLabel.set("unmapped", "Chưa phân nhóm");
  const opItems = data.items.filter((i) => i.group !== "excluded");
  const excluded = data.items.filter((i) => i.group === "excluded");
  const unmapped = data.items.filter((i) => i.group === "unmapped").length;
  const partial = [c, p, data.lastYear].some((x) => x?.partial);
  const rows: {
    label: string;
    sign?: "+" | "−" | "=";
    get: (x: DkFinancePl) => number;
  }[] = [
    { label: "Doanh thu thuần", get: (x) => x.netRevenue },
    {
      label: "Chiết khấu KH trả sau",
      sign: "−",
      get: (x) => x.customerDiscount,
    },
    {
      label: "Doanh thu thuần sau chiết khấu",
      sign: "=",
      get: (x) => x.revenue,
    },
    { label: "Giá vốn lúc bán", sign: "−", get: (x) => x.cost },
    { label: "Lãi gộp", sign: "=", get: (x) => x.grossProfit },
    { label: "Thu phí giao hàng", sign: "+", get: (x) => x.shipping },
    { label: "Chi phí nhập hàng", sign: "−", get: (x) => x.importCost },
    { label: "Chi phí bán hàng", sign: "−", get: (x) => x.sellingCost },
    { label: "Chi phí nhân sự", sign: "−", get: (x) => x.staffCost },
    { label: "Chi phí quản lý", sign: "−", get: (x) => x.adminCost },
    { label: "Hàng hủy", sign: "−", get: (x) => x.writeoffCost },
    ...([c, p, data.lastYear].some((x) => (x?.unmappedCost ?? 0) > 0)
      ? [
          {
            label: "Chưa phân nhóm",
            sign: "−" as const,
            get: (x: DkFinancePl) => x.unmappedCost,
          },
        ]
      : []),
    { label: "Lãi thuần", sign: "=", get: (x) => x.netProfit },
  ];
  const itemRow = (i: DkFinance["items"][number]) => [
    <span key="n" className="block truncate max-w-[300px]" title={i.item}>
      {i.item}
    </span>,
    groupLabel.get(i.group) ?? i.group,
    full(i.current),
    i.previous === null ? "—" : full(i.previous),
    i.lastYear === null ? "—" : full(i.lastYear),
  ];
  const itemHead = [
    { label: "Khoản mục" },
    { label: "Nhóm" },
    { label: "Kỳ này", align: "right" as const },
    { label: "Kỳ trước", align: "right" as const },
    { label: "Cùng kỳ", align: "right" as const },
  ];
  const series = ["Doanh thu", "Lãi gộp", "Chi phí", "Lãi thuần"];
  const pick = (t: DkFinance["trend"][number], s: string) =>
    s === "Doanh thu"
      ? t.revenue
      : s === "Lãi gộp"
        ? t.grossProfit
        : s === "Chi phí"
          ? t.expense
          : t.netProfit;

  return (
    <DkSection id="dk-pl" title="Kết quả kinh doanh (lãi thuần)">
      <div className="space-y-3">
        {!c && (
          <div className="text-[12.5px]" style={{ color: C.muted }}>
            Kỳ này nằm trước ngày lên POS ({fmtDate(data.startDate)}) nên chưa
            có sổ chi phí đầy đủ.
          </div>
        )}
        <CardGrid>
          <DkCard
            label="Doanh thu thuần sau chiết khấu"
            value={money(c?.revenue)}
            previous={g((x) => x.revenue)}
            lastYear={gy((x) => x.revenue)}
          />
          <DkCard
            label="Lãi gộp"
            value={money(c?.grossProfit)}
            previous={g((x) => x.grossProfit)}
            lastYear={gy((x) => x.grossProfit)}
            sub={`Biên ${pct(c?.grossMargin)}`}
          />
          <DkCard
            label="Chi phí hoạt động"
            value={money(c?.expense)}
            previous={g((x) => x.expense)}
            lastYear={gy((x) => x.expense)}
          />
          <DkCard
            label="Lãi thuần (ước tính)"
            value={
              <span
                style={{
                  color: c && c.netProfit < 0 ? C.warn : C.primary,
                }}>
                {money(c?.netProfit)}
              </span>
            }
            previous={g((x) => x.netProfit)}
            lastYear={gy((x) => x.netProfit)}
            sub={`Biên ${pct(c?.netMargin)} · chưa gồm lương, tiền thuê`}
          />
        </CardGrid>
        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Bảng kết quả kinh doanh">
            <BalanceTable rows={rows} periods={[c, p, data.lastYear]} />
          </Sub>
          <Sub title="Chi phí theo khoản mục">
            <MiniTable head={itemHead} rows={opItems.map(itemRow)} />
          </Sub>
        </div>
        {excluded.length > 0 && (
          <Sub title="Đã chi, không tính vào lãi lỗ (trả NCC, TSCĐ, tạm ứng, hoàn tiền KH)">
            <MiniTable head={itemHead} rows={excluded.map(itemRow)} />
          </Sub>
        )}
        <Sub title="Doanh thu / lãi / chi phí theo mốc">
          <MultiLineChart
            xKeys={data.trend.map((t) => ({ key: t.key, label: t.label }))}
            points={data.trend.flatMap((t) =>
              series
                .map((sName) => ({
                  x: t.key,
                  series: sName,
                  value: pick(t, sName),
                }))
                .filter(
                  (pt): pt is { x: string; series: string; value: number } =>
                    pt.value !== null,
                ),
            )}
            series={series}
            metric="amount"
            height={240}
          />
        </Sub>
        <ul
          className="text-[12px] list-disc pl-5 space-y-0.5"
          style={{ color: C.muted }}>
          <li>
            Chưa gồm lương và tiền thuê văn phòng (chưa có nguồn dữ liệu).
          </li>
          <li>Chi phí ghi theo ngày chi tiền.</li>
          {partial && (
            <li>
              Kỳ cắt ngang ngày lên POS: chỉ tính từ {fmtDate(data.startDate)}.
            </li>
          )}
          {data.pending.count > 0 && (
            <li>
              {int(data.pending.count)} phiếu chi đang chờ duyệt chưa tính (
              {tyTrieu(data.pending.amount)}).
              <FullMoney of={data.pending.amount} fmt={tyTrieu} />
            </li>
          )}
          {unmapped > 0 && (
            <li>
              {int(unmapped)} khoản mục chưa phân nhóm —{" "}
              <Link
                href="/bao-cao/phan-tich/cau-hinh?tab=nhom-chi-phi"
                className="underline"
                style={{ color: C.primary }}>
                xếp nhóm ở Cấu hình
              </Link>
              .
            </li>
          )}
        </ul>
      </div>
    </DkSection>
  );
}

// ─── Tiền ─────────────────────────────────────────────────────────────────────
function CashSection({ data }: { data: DkCash }) {
  const b = data.book;
  const fundTotal = data.funds.reduce(
    (t, f) => ({
      opening: t.opening + f.opening,
      receipts: t.receipts + f.receipts,
      payments: t.payments + f.payments,
      transfers: t.transfers + f.transfers,
      closing: t.closing + f.closing,
    }),
    { opening: 0, receipts: 0, payments: 0, transfers: 0, closing: 0 },
  );
  const groupRows = (list: DkCash["book"]["receiptGroups"]) =>
    list.map((g) => [
      g.key,
      full(g.current),
      full(g.previous),
      <Growth key="g" g={growthOf(g.current, g.previous)} />,
    ]);
  return (
    <DkSection id="dk-cash" title="Tiền">
      <div className="space-y-3">
        <CardGrid>
          <DkCard
            label="Tồn sổ quỹ cuối kỳ"
            value={<Money card v={b.current.closing} fmt={tyTrieu} />}
            previous={growthOf(b.current.closing, b.previous.closing)}
            lastYear={growthOf(b.current.closing, b.lastYear.closing)}
            sub="Tiền mặt + chuyển khoản theo phiếu thu / chi"
          />
          <DkCard
            label="Thu trong kỳ (sổ quỹ)"
            value={<Money card v={b.current.receipts} fmt={tyTrieu} />}
            previous={growthOf(b.current.receipts, b.previous.receipts)}
            lastYear={growthOf(b.current.receipts, b.lastYear.receipts)}
          />
          <DkCard
            label="Chi trong kỳ (sổ quỹ)"
            value={<Money card v={b.current.payments} fmt={tyTrieu} />}
            previous={growthOf(b.current.payments, b.previous.payments)}
            lastYear={growthOf(b.current.payments, b.lastYear.payments)}
          />
          <DkCard
            label="Tiền mặt nội bộ cuối kỳ"
            value={<Money card v={fundTotal.closing} fmt={tyTrieu} />}
            sub={
              <>
                Kho HN, Kho SG, Văn phòng · đầu kỳ {tyTrieu(fundTotal.opening)}
                <FullMoney of={fundTotal.opening} fmt={tyTrieu} />
              </>
            }
          />
        </CardGrid>

        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Sổ quỹ theo hình thức (kỳ này)">
            <MiniTable
              head={[
                { label: "Hình thức" },
                { label: "Thu", align: "right" },
                { label: "Chi", align: "right" },
                { label: "Chênh lệch", align: "right" },
              ]}
              rows={b.byMethod.map((m) => [
                METHOD_NAMES[m.key] ?? m.key,
                full(m.receipts),
                full(m.payments),
                full(m.receipts - m.payments),
              ])}
            />
          </Sub>
          <Sub title="Quỹ tiền mặt nội bộ (kỳ này)">
            <MiniTable
              head={[
                { label: "Quỹ" },
                { label: "Tồn đầu", align: "right" },
                { label: "Thu", align: "right" },
                { label: "Chi", align: "right" },
                { label: "Chuyển quỹ", align: "right" },
                { label: "Tồn cuối", align: "right" },
              ]}
              rows={[
                ...data.funds,
                { key: "all", label: "Tổng", ...fundTotal },
              ].map((f) => [
                f.key === "all" ? <b key="t">{f.label}</b> : f.label,
                full(f.opening),
                full(f.receipts),
                full(f.payments),
                full(f.transfers),
                <b key="c">{full(f.closing)}</b>,
              ])}
            />
          </Sub>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Nhóm thu lớn nhất">
            <MiniTable
              head={[
                { label: "Nhóm thu" },
                { label: "Kỳ này", align: "right" },
                { label: "Kỳ trước", align: "right" },
                { label: "So kỳ trước", align: "right" },
              ]}
              rows={groupRows(b.receiptGroups)}
            />
          </Sub>
          <Sub title="Nhóm chi lớn nhất">
            <MiniTable
              head={[
                { label: "Nhóm chi" },
                { label: "Kỳ này", align: "right" },
                { label: "Kỳ trước", align: "right" },
                { label: "So kỳ trước", align: "right" },
              ]}
              rows={groupRows(b.paymentGroups)}
            />
          </Sub>
        </div>

        <Sub title="Thu / chi sổ quỹ theo mốc">
          <MultiLineChart
            xKeys={data.trend.map((t) => ({ key: t.key, label: t.label }))}
            points={data.trend.flatMap((t) => [
              { x: t.key, series: "Thu", value: t.receipts },
              { x: t.key, series: "Chi", value: t.payments },
            ])}
            series={["Thu", "Chi"]}
            metric="amount"
            height={240}
          />
        </Sub>
        <div className="text-[12px]" style={{ color: C.muted }}>
          Sổ quỹ tính như trang Sổ quỹ (bỏ phiếu bản sao chuyển từ đơn đặt). Chi
          phí kho chi bằng quỹ tiền mặt nội bộ không ghi vào sổ quỹ, nên xem
          thêm bảng quỹ nội bộ.
        </div>
      </div>
    </DkSection>
  );
}

// ─── Công nợ phải thu ─────────────────────────────────────────────────────────
function ReceivableSection({
  data,
  toToday,
}: {
  data: DkReceivables;
  /** Kỳ tính tới hôm nay → so được với tổng nợ đang lưu trên hồ sơ khách. */
  toToday: boolean;
}) {
  const c = data.current;
  const storedGap = data.storedTotal - c.closing;
  return (
    <DkSection id="dk-ar" title="Công nợ phải thu khách">
      <div className="space-y-3">
        <CardGrid>
          <DkCard
            label="Nợ phải thu cuối kỳ"
            value={<Money card v={c.closing} fmt={tyTrieu} />}
            previous={growthOf(c.closing, data.previous.closing)}
            lastYear={growthOf(c.closing, data.lastYear.closing)}
          />
          <DkCard
            label="Bán ghi nợ trong kỳ"
            value={<Money card v={c.sales} fmt={tyTrieu} />}
            previous={growthOf(c.sales, data.previous.sales)}
            lastYear={growthOf(c.sales, data.lastYear.sales)}
          />
          <DkCard
            label="Thu tiền khách trong kỳ"
            value={<Money card v={c.collected} fmt={tyTrieu} />}
            previous={growthOf(c.collected, data.previous.collected)}
            lastYear={growthOf(c.collected, data.lastYear.collected)}
          />
          <DkCard
            label="Số ngày thu tiền bình quân"
            value={days(c.dso)}
            sub={`Kỳ trước ${days(data.previous.dso)} · cùng kỳ ${days(data.lastYear.dso)}`}
          />
        </CardGrid>
        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Cân đối công nợ phải thu">
            <BalanceTable
              periods={[data.current, data.previous, data.lastYear]}
              rows={[
                { label: "Nợ đầu kỳ", get: (p) => p.opening },
                { label: "Bán ghi nợ", sign: "+", get: (p) => p.sales },
                { label: "Thu tiền khách", sign: "−", get: (p) => p.collected },
                {
                  label: "Chi trả lại khách",
                  sign: "+",
                  get: (p) => p.refunded,
                },
                { label: "Trả hàng cấn trừ", sign: "−", get: (p) => p.returns },
                { label: "Nợ cuối kỳ", sign: "=", get: (p) => p.closing },
              ]}
            />
          </Sub>
          <Sub title="Khách đang nợ nhiều nhất (hiện tại)">
            <TopDebtTable rows={data.top} who="Khách hàng" />
          </Sub>
        </div>
        {toToday && Math.abs(storedGap) >= 1 && (
          <div className="text-[12px]" style={{ color: C.muted }}>
            Số trên tính từ chứng từ (hoá đơn, phiếu thu / chi, trả hàng). Tổng
            nợ đang lưu trên hồ sơ khách hiện là {tyTrieu(data.storedTotal)},
            chênh {tyTrieu(Math.abs(storedGap))} — thường là nợ cũ của khách đã
            ngừng hoạt động, không có chứng từ trên POS.
            <FullMoney
              of={[data.storedTotal, Math.abs(storedGap)]}
              fmt={tyTrieu}
            />
          </div>
        )}
        <Sub title="Nợ phải thu cuối mỗi mốc">
          <SimpleColumns
            rows={data.trend.map((t) => ({ name: t.label, value: t.closing }))}
            format={tyTrieu}
            height={220}
          />
        </Sub>
      </div>
    </DkSection>
  );
}

// ─── Công nợ phải trả ─────────────────────────────────────────────────────────
function PayableSection({ data }: { data: DkPayables }) {
  const c = data.current;
  const bought = (p: DkPayables["current"]) => p.purchases + p.production;
  return (
    <DkSection id="dk-ap" title="Công nợ phải trả NCC / nhà sản xuất">
      <div className="space-y-3">
        <CardGrid>
          <DkCard
            label="Nợ phải trả cuối kỳ"
            value={<Money card v={c.closing} fmt={tyTrieu} />}
            previous={growthOf(c.closing, data.previous.closing)}
            lastYear={growthOf(c.closing, data.lastYear.closing)}
          />
          <DkCard
            label="Mua hàng + gia công trong kỳ"
            value={<Money card v={bought(c)} fmt={tyTrieu} />}
            previous={growthOf(bought(c), bought(data.previous))}
            lastYear={growthOf(bought(c), bought(data.lastYear))}
          />
          <DkCard
            label="Đã trả NCC trong kỳ"
            value={<Money card v={c.paid} fmt={tyTrieu} />}
            previous={growthOf(c.paid, data.previous.paid)}
            lastYear={growthOf(c.paid, data.lastYear.paid)}
          />
          <DkCard
            label="Số ngày trả tiền bình quân"
            value={days(c.dpo)}
            sub={`Kỳ trước ${days(data.previous.dpo)} · cùng kỳ ${days(data.lastYear.dpo)}`}
          />
        </CardGrid>
        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Cân đối công nợ phải trả">
            <BalanceTable
              periods={[data.current, data.previous, data.lastYear]}
              rows={[
                { label: "Nợ đầu kỳ", get: (p) => p.opening },
                {
                  label: "Mua hàng (phiếu nhập)",
                  sign: "+",
                  get: (p) => p.purchases,
                },
                { label: "Phí gia công", sign: "+", get: (p) => p.production },
                { label: "Chênh lệch tỷ giá", sign: "+", get: (p) => p.fx },
                {
                  label: "NCC hoàn tiền",
                  sign: "+",
                  get: (p) => p.refundsReceived,
                },
                { label: "Đã trả", sign: "−", get: (p) => p.paid },
                { label: "Trả hàng NCC", sign: "−", get: (p) => p.returns },
                { label: "Nợ cuối kỳ", sign: "=", get: (p) => p.closing },
              ]}
            />
          </Sub>
          <Sub title="NCC / nhà sản xuất đang nợ nhiều nhất (hiện tại)">
            <TopDebtTable rows={data.top} who="Nhà cung cấp" />
          </Sub>
        </div>
        <Sub title="Nợ phải trả cuối mỗi mốc">
          <SimpleColumns
            rows={data.trend.map((t) => ({ name: t.label, value: t.closing }))}
            format={tyTrieu}
            height={220}
          />
        </Sub>
      </div>
    </DkSection>
  );
}
