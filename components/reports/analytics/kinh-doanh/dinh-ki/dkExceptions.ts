import type { DebtTrackingSummary } from "@/lib/api/debt-tracking";
import type {
  DkFinance,
  DkLosses,
  DkProfit,
  DkReceivables,
  DkSales,
  DkStock,
  DkStockAlerts,
} from "@/lib/api/analytics-kinh-doanh";
import { formatNumber } from "@/lib/utils";
import { pct, tyTrieu } from "../kdFormat";
import { growthOf, rateOf } from "./DkUi";

/**
 * Ngưỡng của mục "Cần xử lý" (tab Tóm tắt) — chỉnh tại đây.
 * Tiến độ = thực đạt ÷ kế hoạch tới hôm nay (kế hoạch tháng chia theo số ngày).
 */
export const DK_THRESHOLDS = {
  /** Doanh số / team / nhóm hàng dưới mức này của kế hoạch tới hôm nay. */
  pace: 0.8,
  /** Vùng giảm từ mức này trở xuống so với kỳ trước… */
  regionDrop: -0.2,
  /** …và chiếm ít nhất mức này doanh số kỳ trước. */
  regionMinShare: 0.05,
  /** Khách cha trong top 30 kỳ trước giảm mua từ mức này trở lên (kể cả ngừng mua). */
  customerDrop: 0.5,
  /** Số khách hiện trong dòng khách giảm mạnh. */
  customerList: 5,
  /** Biên lợi nhuận gộp giảm từ mức này trở lên (điểm %) so với kỳ trước. */
  marginDrop: 0.02,
  /** Nợ phải thu cuối kỳ tăng từ mức này trở lên so với cuối kỳ trước. */
  receivableRise: 0.15,
  /** Hao hụt (kiểm kho thiếu + huỷ) tăng từ mức này trở lên so với kỳ trước. */
  lossRise: 0.3,
  /** Số ngày tồn kho tăng từ mức này trở lên so với kỳ trước. */
  dioRise: 0.2,
  /** Hàng chậm bán chiếm từ mức này trở lên giá trị tồn. */
  slowShare: 0.15,
  /** Số mã nêu tên trong dòng hết hàng. */
  outOfStockList: 3,
};

/** Nơi xem chi tiết: một mục của tab Kinh doanh hoặc một trang khác. */
export type DkTarget = { section: string } | { href: string };

export interface DkException {
  level: "warn" | "amber";
  text: string;
  /** Các số tiền viết tắt trong text, để hiện thêm dòng số đầy đủ. */
  amounts?: number[];
  target: DkTarget;
}

/** Dựng danh sách "Cần xử lý" từ số bán hàng (+ lợi nhuận / công nợ nếu được xem). */
export function buildExceptions(
  sales: DkSales,
  profit?: DkProfit,
  debt?: DebtTrackingSummary,
  receivables?: DkReceivables,
  netProfit?: DkFinance,
  kho?: { stock?: DkStock; losses?: DkLosses; alerts?: DkStockAlerts },
): DkException[] {
  const T = DK_THRESHOLDS;
  const out: DkException[] = [];
  const lvl = (rate: number) => (rate < T.pace * 0.75 ? "warn" : "amber");

  const s = sales.cards.sales;
  const total = rateOf(s.current, s.planToDate);
  if (total !== null && total < T.pace)
    out.push({
      level: lvl(total),
      text: `Doanh số đạt ${pct(total)} kế hoạch tới hôm nay (${tyTrieu(s.current)} / ${tyTrieu(s.planToDate ?? 0)})`,
      amounts: [s.current, s.planToDate ?? 0],
      target: { section: "dk-team" },
    });

  for (const t of sales.teams
    .map((t) => ({ ...t, rate: rateOf(t.current, t.planToDate) }))
    .filter((t) => t.rate !== null && t.rate < T.pace)
    .sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0)))
    out.push({
      level: lvl(t.rate ?? 0),
      text: `Team ${t.key ?? "(chưa gán)"}: đạt ${pct(t.rate)} kế hoạch tới hôm nay`,
      target: { section: "dk-team" },
    });

  for (const g of sales.groups
    .map((g) => ({ ...g, rate: rateOf(g.current, g.planToDate) }))
    .filter((g) => g.rate !== null && g.rate < T.pace)
    .sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0)))
    out.push({
      level: lvl(g.rate ?? 0),
      text: `Nhóm hàng ${g.key ?? "(chưa gán)"}: đạt ${pct(g.rate)} kế hoạch tới hôm nay`,
      target: { section: "dk-group" },
    });

  const prevTotal = sales.regions.reduce((t, r) => t + r.previous, 0);
  for (const r of sales.regions
    .map((r) => ({ ...r, g: growthOf(r.current, r.previous) }))
    .filter(
      (r) =>
        r.g !== null &&
        r.g <= T.regionDrop &&
        prevTotal > 0 &&
        r.previous / prevTotal >= T.regionMinShare,
    )
    .sort((a, b) => (a.g ?? 0) - (b.g ?? 0)))
    out.push({
      level: (r.g ?? 0) <= T.regionDrop * 2 ? "warn" : "amber",
      text: `Vùng ${r.key ?? "(chưa rõ)"} giảm ${pct(Math.abs(r.g ?? 0))} so với kỳ trước`,
      target: { section: "dk-region" },
    });

  const drops = sales.prevTopCustomers
    .filter(
      (c) => c.previous > 0 && c.current <= c.previous * (1 - T.customerDrop),
    )
    .sort((a, b) => b.previous - b.current - (a.previous - a.current));
  if (drops.length) {
    const names = drops
      .slice(0, T.customerList)
      .map((c) =>
        c.current <= 0
          ? `${c.key} (ngừng mua)`
          : `${c.key} (−${pct(1 - c.current / c.previous, 0)})`,
      )
      .join(", ");
    out.push({
      level: "warn",
      text: `${drops.length} khách lớn giảm mua từ ${pct(T.customerDrop, 0)} trở lên: ${names}${drops.length > T.customerList ? "…" : ""}`,
      target: { section: "dk-movers" },
    });
  }

  if (
    profit &&
    profit.current.margin !== null &&
    profit.previous.margin !== null
  ) {
    const diff = profit.current.margin - profit.previous.margin;
    if (diff <= -T.marginDrop)
      out.push({
        level: "warn",
        text: `Biên lợi nhuận gộp ${pct(profit.current.margin)}, giảm ${formatNumber(Math.abs(diff) * 100, "en-US", { min: 1, max: 1 })} điểm so với kỳ trước`,
        target: { section: "dk-team" },
      });
  }

  if (receivables) {
    const g = growthOf(
      receivables.current.closing,
      receivables.previous.closing,
    );
    if (g !== null && g >= T.receivableRise)
      out.push({
        level: g >= T.receivableRise * 2 ? "warn" : "amber",
        text: `Nợ phải thu cuối kỳ tăng ${pct(g)} so với cuối kỳ trước (${tyTrieu(receivables.current.closing)})`,
        amounts: [receivables.current.closing],
        target: { section: "dk-ar" },
      });
  }

  const np = netProfit?.current;
  if (np) {
    if (np.netProfit < 0)
      out.push({
        level: "warn",
        text: `Lãi thuần ước tính âm: ${tyTrieu(np.netProfit)} (chưa gồm lương, tiền thuê)`,
        amounts: [np.netProfit],
        target: { section: "dk-pl" },
      });
    const prev = netProfit?.previous;
    if (prev && np.netMargin !== null && prev.netMargin !== null) {
      const diff = np.netMargin - prev.netMargin;
      if (diff <= -T.marginDrop)
        out.push({
          level: "amber",
          text: `Biên lãi thuần ${pct(np.netMargin)}, giảm ${formatNumber(Math.abs(diff) * 100, "en-US", { min: 1, max: 1 })} điểm so với kỳ trước`,
          target: { section: "dk-pl" },
        });
    }
  }
  const unmapped = netProfit?.items.filter((i) => i.group === "unmapped") ?? [];
  if (unmapped.length)
    out.push({
      level: "amber",
      text: `${unmapped.length} khoản mục chi phí chưa phân nhóm (chưa vào đúng dòng của bảng lãi thuần)`,
      target: { href: "/bao-cao/phan-tich/cau-hinh?tab=nhom-chi-phi" },
    });

  const ls = kho?.losses;
  if (ls) {
    const g = growthOf(ls.current.loss, ls.previous.loss);
    if (g !== null && g >= T.lossRise)
      out.push({
        level: g >= T.lossRise * 2 ? "warn" : "amber",
        text: `Hao hụt kho tăng ${pct(g)} so với kỳ trước (${tyTrieu(ls.current.loss)}: kiểm kho thiếu + hàng huỷ)`,
        amounts: [ls.current.loss],
        target: { section: "dk-loss" },
      });
  }
  const st = kho?.stock;
  if (st) {
    const d = st.current.dio;
    const dp = st.previous.dio;
    const g = d !== null && dp !== null ? growthOf(d, dp) : null;
    if (g !== null && g >= T.dioRise)
      out.push({
        level: "amber",
        text: `Số ngày tồn kho tăng ${pct(g)} so với kỳ trước (${formatNumber(d ?? 0, "en-US", { max: 0 })} ngày)`,
        target: { section: "dk-stock" },
      });
    const slow = st.slow;
    if (slow && slow.stockValue > 0) {
      const v = slow.dead.value + slow.overstock.value;
      if (v / slow.stockValue >= T.slowShare)
        out.push({
          level: "amber",
          text: `Hàng chậm bán chiếm ${pct(v / slow.stockValue)} giá trị tồn (${tyTrieu(v)})`,
          amounts: [v],
          target: { section: "dk-stock" },
        });
    }
  }
  const al = kho?.alerts;
  if (al && al.outOfStock.count > 0) {
    const names = al.outOfStock.top
      .slice(0, T.outOfStockList)
      .map((x) => x.name ?? x.key)
      .join(", ");
    out.push({
      level: "warn",
      text: `${al.outOfStock.count} mã đã hết hàng mà vẫn đang bán: ${names}${al.outOfStock.count > T.outOfStockList ? "…" : ""}`,
      target: { section: "dk-alert" },
    });
  }

  if (debt && debt.overdueAmount > 0)
    out.push({
      level: "warn",
      text: `${debt.byDebtStatus.OVERDUE} khách nợ quá hạn, tổng ${tyTrieu(debt.overdueAmount)}`,
      amounts: [debt.overdueAmount],
      target: { href: "/khach-hang/theo-doi-cong-no" },
    });

  return out;
}
