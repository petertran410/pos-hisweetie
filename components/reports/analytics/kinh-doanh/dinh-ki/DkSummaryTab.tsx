"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";
import type { DebtTrackingSummary } from "@/lib/api/debt-tracking";
import type {
  DkCash,
  DkFinance,
  DkLosses,
  DkPayables,
  DkProfit,
  DkReceivables,
  DkSales,
  DkStock,
  DkStockAlerts,
} from "@/lib/api/analytics-kinh-doanh";
import { FullMoney, Money } from "@/components/reports/Money";
import { Block, SectionTitle } from "../KdUi";
import { C, int, pct, tyTrieu } from "../kdFormat";
import { CardGrid, DkCard, PeriodHeader, growthOf, rateOf } from "./DkUi";
import { buildExceptions, type DkException } from "./dkExceptions";

/**
 * BC Định Kì › Tóm tắt: các chỉ số chính của kỳ + danh sách "Cần xử lý" (chỉ những gì
 * vượt ngưỡng). profit / debt / cash / receivables / payables chỉ có khi người xem có
 * quyền tương ứng.
 */
export function DkSummaryTab({
  sales,
  profit,
  debt,
  netProfit,
  cash,
  receivables,
  payables,
  stock,
  losses,
  alerts,
  onGo,
}: {
  sales: DkSales;
  profit?: DkProfit;
  debt?: DebtTrackingSummary;
  netProfit?: DkFinance;
  cash?: DkCash;
  receivables?: DkReceivables;
  payables?: DkPayables;
  stock?: DkStock;
  losses?: DkLosses;
  alerts?: DkStockAlerts;
  onGo: (section: string) => void;
}) {
  const c = sales.cards;
  const g = (t: { current: number; previous: number; lastYear: number }) => ({
    previous: growthOf(t.current, t.previous),
    lastYear: growthOf(t.current, t.lastYear),
  });
  const items = buildExceptions(sales, profit, debt, receivables, netProfit, {
    stock,
    losses,
    alerts,
  });
  const hasStock = !!(stock || losses || alerts);
  const slowValue = stock?.slow
    ? stock.slow.dead.value + stock.slow.overstock.value
    : null;
  const fundClosing = cash?.funds.reduce((t, f) => t + f.closing, 0) ?? 0;
  const hasFinance = !!(debt || netProfit || cash || receivables || payables);
  const np = netProfit?.current ?? null;
  const npPrev = netProfit?.previous ?? null;
  const days = (v: number | null) => (v === null ? "—" : `${int(v)} ngày`);

  return (
    <div className="space-y-3">
      <PeriodHeader period={sales.period} />
      <SectionTitle>Kinh doanh</SectionTitle>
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
          sub="Sau giảm giá hoá đơn và hàng trả"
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
            sub={`Biên ${pct(profit.current.margin)} (kỳ trước ${pct(profit.previous.margin)})`}
          />
        )}
        <DkCard label="Số đơn" value={int(c.orders.current)} {...g(c.orders)} />
        <DkCard
          label="Khách mua"
          value={int(c.customers.current)}
          {...g(c.customers)}
          sub="Số khách cha có đơn"
        />
        <DkCard
          label="Khách mới"
          value={int(c.newCustomers.current)}
          {...g(c.newCustomers)}
          sub="Mua lần đầu trong kỳ"
        />
      </CardGrid>

      {hasFinance && (
        <>
          <SectionTitle>Tài chính</SectionTitle>
          <CardGrid>
            {netProfit && (
              <DkCard
                label="Lãi thuần (ước tính)"
                value={
                  np ? (
                    <span
                      style={{ color: np.netProfit < 0 ? C.warn : C.primary }}>
                      <Money card v={np.netProfit} fmt={tyTrieu} />
                    </span>
                  ) : (
                    "—"
                  )
                }
                previous={
                  np && npPrev
                    ? growthOf(np.netProfit, npPrev.netProfit)
                    : undefined
                }
                sub={
                  np ? (
                    <>
                      Biên {pct(np.netMargin)} · chi phí {tyTrieu(np.expense)} ·
                      chưa gồm lương, thuê
                      <FullMoney of={np.expense} fmt={tyTrieu} />
                    </>
                  ) : (
                    "Kỳ trước ngày lên POS"
                  )
                }
              />
            )}
            {cash && (
              <>
                <DkCard
                  label="Tồn sổ quỹ cuối kỳ"
                  value={
                    <Money card v={cash.book.current.closing} fmt={tyTrieu} />
                  }
                  previous={growthOf(
                    cash.book.current.closing,
                    cash.book.previous.closing,
                  )}
                  sub={
                    <>
                      Thu {tyTrieu(cash.book.current.receipts)} · chi{" "}
                      {tyTrieu(cash.book.current.payments)}
                      <FullMoney
                        of={[
                          cash.book.current.receipts,
                          cash.book.current.payments,
                        ]}
                        fmt={tyTrieu}
                      />
                    </>
                  }
                />
                <DkCard
                  label="Tiền mặt nội bộ cuối kỳ"
                  value={<Money card v={fundClosing} fmt={tyTrieu} />}
                  sub="Kho HN, Kho SG, Văn phòng"
                />
              </>
            )}
            {receivables && (
              <DkCard
                label="Nợ phải thu cuối kỳ"
                value={
                  <Money card v={receivables.current.closing} fmt={tyTrieu} />
                }
                previous={growthOf(
                  receivables.current.closing,
                  receivables.previous.closing,
                )}
                lastYear={growthOf(
                  receivables.current.closing,
                  receivables.lastYear.closing,
                )}
                sub={`Số ngày thu tiền bình quân ${days(receivables.current.dso)}`}
              />
            )}
            {debt && (
              <DkCard
                label="Nợ quá hạn (hiện tại)"
                value={
                  <span
                    style={{ color: debt.overdueAmount > 0 ? C.warn : C.ok }}>
                    <Money card v={debt.overdueAmount} fmt={tyTrieu} />
                  </span>
                }
                sub={
                  <>
                    {int(debt.byDebtStatus.OVERDUE)} khách quá hạn · đến hạn{" "}
                    {tyTrieu(debt.dueAmount)}
                    <FullMoney of={debt.dueAmount} fmt={tyTrieu} />
                  </>
                }
              />
            )}
            {payables && (
              <DkCard
                label="Nợ phải trả cuối kỳ"
                value={
                  <Money card v={payables.current.closing} fmt={tyTrieu} />
                }
                previous={growthOf(
                  payables.current.closing,
                  payables.previous.closing,
                )}
                lastYear={growthOf(
                  payables.current.closing,
                  payables.lastYear.closing,
                )}
                sub={`Số ngày trả tiền bình quân ${days(payables.current.dpo)}`}
              />
            )}
          </CardGrid>
        </>
      )}

      {hasStock && (
        <>
          <SectionTitle>Kho</SectionTitle>
          <CardGrid>
            {stock && (
              <DkCard
                label="Giá trị tồn kho cuối kỳ"
                value={
                  stock.current.closing === null ? (
                    "—"
                  ) : (
                    <Money card v={stock.current.closing} fmt={tyTrieu} />
                  )
                }
                previous={
                  stock.current.closing !== null &&
                  stock.previous.closing !== null
                    ? growthOf(stock.current.closing, stock.previous.closing)
                    : undefined
                }
                sub={`Số ngày tồn kho ${days(stock.current.dio)}`}
              />
            )}
            {stock?.slow && (
              <DkCard
                label="Hàng chậm bán"
                value={<Money card v={slowValue ?? 0} fmt={tyTrieu} />}
                sub={`${pct(stock.slow.stockValue ? (slowValue ?? 0) / stock.slow.stockValue : null)} giá trị tồn · ${int(stock.slow.dead.count + stock.slow.overstock.count)} mã`}
              />
            )}
            {losses && (
              <DkCard
                label="Hao hụt (kiểm kho thiếu + huỷ)"
                value={<Money card v={losses.current.loss} fmt={tyTrieu} />}
                previous={growthOf(losses.current.loss, losses.previous.loss)}
              />
            )}
            {alerts && (
              <DkCard
                label="Hết / sắp hết hàng"
                value={
                  <span
                    style={{
                      color: alerts.outOfStock.count > 0 ? C.warn : C.ok,
                    }}>
                    {int(alerts.outOfStock.count)} hết ·{" "}
                    {int(alerts.lowStock.count)} sắp hết
                  </span>
                }
                sub={
                  <>
                    Số mã đang bán · hàng loại B {tyTrieu(alerts.damaged.value)}
                    <FullMoney of={alerts.damaged.value} fmt={tyTrieu} />
                  </>
                }
              />
            )}
          </CardGrid>
        </>
      )}

      <Block title="Cần xử lý">
        {items.length === 0 ? (
          <div
            className="flex items-center gap-2 text-[13px] px-1 py-2"
            style={{ color: C.ok }}>
            <CheckCircle2 className="w-4 h-4" />
            Không có chỉ số nào vượt ngưỡng trong kỳ này.
          </div>
        ) : (
          <ul className="divide-y" style={{ borderColor: C.line }}>
            {items.map((it, i) => (
              <ExceptionRow key={i} item={it} onGo={onGo} />
            ))}
          </ul>
        )}
      </Block>
    </div>
  );
}

function ExceptionRow({
  item,
  onGo,
}: {
  item: DkException;
  onGo: (section: string) => void;
}) {
  const color = item.level === "warn" ? C.warn : C.amber;
  const go =
    "shrink-0 inline-flex items-center gap-1 text-[12.5px] font-medium px-2 py-1 rounded-md hover:bg-gray-50";
  return (
    <li className="flex items-start gap-2.5 py-2 px-1 text-[13px]">
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color }} />
      <span className="flex-1 min-w-0">
        {item.text}
        {item.amounts && <FullMoney of={item.amounts} fmt={tyTrieu} />}
      </span>
      {"href" in item.target ? (
        <Link
          href={item.target.href}
          className={go}
          style={{ color: C.primary }}>
          Xem <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      ) : (
        <button
          type="button"
          className={go}
          style={{ color: C.primary }}
          onClick={() => onGo((item.target as { section: string }).section)}>
          Xem <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </li>
  );
}
