"use client";

import type { BuyerMetric, TopBuyer } from "@/lib/api/dashboard";
import { money, moneyAxis } from "@/lib/dashboard/format";
import { HBarChart } from "./HBarChart";

/** Top khách mua nhiều nhất — biểu đồ thanh ngang theo doanh thu hoặc lợi nhuận. */
export function TopBuyers({
  items,
  metric = "rev",
  loading,
}: {
  items: TopBuyer[];
  metric?: BuyerMetric;
  loading?: boolean;
}) {
  const profit = metric === "profit";
  return (
    <HBarChart
      loading={loading}
      items={items.map((c) => ({
        id: c.id,
        label: c.name,
        value: profit ? c.totalProfit : c.totalRevenue,
        title: `${c.name} (${c.code}) — ${profit ? `lợi nhuận ${money(c.totalProfit)} · doanh thu ` : ""}${money(c.totalRevenue)} · ${c.invoiceCount} hóa đơn`,
      }))}
      formatValue={money}
      formatAxis={moneyAxis}
      barColor={profit ? "linear-gradient(90deg,#E8C96A,#C9A84C)" : undefined}
    />
  );
}
