"use client";

import type { ReactNode } from "react";
import type { DkPeriod, DkUnit } from "@/lib/api/analytics-kinh-doanh";
import {
  C,
  addDaysIso,
  arrow,
  fmtDate,
  fmtRange,
  growthColor,
  pct,
  rateBg,
  rateColor,
  sundayIso,
} from "../kdFormat";
import { Block } from "../KdUi";

// Khối giao diện dùng chung của BC Định Kì (Tóm tắt + các tab phòng ban).

export const UNIT_NAMES: Record<DkUnit, string> = {
  week: "Tuần",
  month: "Tháng",
  quarter: "Quý",
  year: "Năm",
};

/** % tăng / giảm so với mốc (mốc = 0 → không so được). */
export const growthOf = (cur: number, prev: number) =>
  prev ? (cur - prev) / Math.abs(prev) : null;

/** % đạt kế hoạch (chưa có kế hoạch → null). */
export const rateOf = (actual: number, plan: number | null | undefined) =>
  plan ? actual / plan : null;

/** Nhãn kỳ chứa ngày d: "Tuần 01/12 – 07/12/2026", "Tháng 12/2026", "Quý 4/2026", "Năm 2026". */
export function periodLabel(unit: DkUnit, d: string): string {
  const y = d.slice(0, 4);
  const m = Number(d.slice(5, 7));
  if (unit === "week") {
    const sun = sundayIso(d);
    return `Tuần ${fmtRange({ from: addDaysIso(sun, -6), to: sun })}`;
  }
  if (unit === "month") return `Tháng ${d.slice(5, 7)}/${y}`;
  if (unit === "quarter") return `Quý ${Math.floor((m - 1) / 3) + 1}/${y}`;
  return `Năm ${y}`;
}

const rangeText = (r: { from: string; to: string }) =>
  r.from === r.to ? fmtDate(r.from) : fmtRange(r);

/** Dòng giải thích kỳ đang so: kỳ này / kỳ trước / cùng kỳ năm trước. */
export function PeriodHeader({ period }: { period: DkPeriod }) {
  const running = period.elapsedDays < period.totalDays;
  return (
    <div
      className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]"
      style={{ color: C.muted }}>
      <span>
        Kỳ này: <b style={{ color: C.primary }}>{rangeText(period.current)}</b>
        {running && ` (${period.elapsedDays}/${period.totalDays} ngày)`}
      </span>
      <span>Kỳ trước: {rangeText(period.previous)}</span>
      <span>Cùng kỳ năm trước: {rangeText(period.lastYear)}</span>
    </div>
  );
}

/** ▲ / ▼ + % so sánh, màu xanh / đỏ. */
export function Growth({ g }: { g: number | null | undefined }) {
  if (g === null || g === undefined || !Number.isFinite(g))
    return <span style={{ color: C.muted }}>—</span>;
  return (
    <span
      className="dt-mono whitespace-nowrap"
      style={{ color: growthColor(g) }}>
      {arrow(g)} {pct(Math.abs(g))}
    </span>
  );
}

/** % đạt kế hoạch dạng nhãn màu (≥100% xanh, ≥80% vàng, còn lại đỏ). */
export function RatePill({ rate }: { rate: number | null | undefined }) {
  if (rate === null || rate === undefined)
    return <span style={{ color: C.muted }}>—</span>;
  return (
    <span
      className="inline-block text-[11.5px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap"
      style={{ color: rateColor(rate), background: rateBg(rate) }}>
      {pct(rate)}
    </span>
  );
}

/**
 * Thẻ chỉ số của báo cáo cho sếp: giá trị kỳ này + so kỳ trước + so cùng kỳ năm trước;
 * có kế hoạch thì thêm % đạt tới hôm nay (đèn theo tiến độ) và % cả kỳ.
 */
export function DkCard({
  label,
  value,
  previous,
  lastYear,
  plan,
  sub,
}: {
  label: string;
  value: ReactNode;
  /** % so với kỳ trước / cùng kỳ năm trước (undefined = không hiện dòng đó). */
  previous?: number | null;
  lastYear?: number | null;
  plan?: { toDate: number | null; full: number | null };
  sub?: ReactNode;
}) {
  // Đèn: theo tiến độ kế hoạch nếu có, không thì theo so kỳ trước.
  const light =
    plan && plan.toDate !== null
      ? rateColor(plan.toDate)
      : previous !== undefined
        ? growthColor(previous)
        : null;
  return (
    <div
      className="rounded-xl border bg-white px-4 py-3 min-w-0"
      style={{ borderColor: C.line }}>
      <div className="flex items-center gap-2">
        <span
          className="text-[12px] flex-1 truncate"
          style={{ color: C.muted }}>
          {label}
        </span>
        {light && (
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ background: light }}
          />
        )}
      </div>
      <div
        className="text-[22px] font-semibold leading-tight mt-0.5 truncate"
        style={{ color: C.primary }}>
        {value}
      </div>
      {plan && (
        <div
          className="text-[12px] mt-1 flex flex-wrap gap-x-2"
          style={{ color: C.muted }}>
          <span>
            Kế hoạch tới nay{" "}
            <b style={{ color: rateColor(plan.toDate) }}>{pct(plan.toDate)}</b>
          </span>
          <span>· cả kỳ {pct(plan.full)}</span>
        </div>
      )}
      <div className="text-[12px] mt-1 space-y-0.5" style={{ color: C.muted }}>
        {previous !== undefined && (
          <div className="flex justify-between gap-2">
            <span>So kỳ trước</span>
            <Growth g={previous} />
          </div>
        )}
        {lastYear !== undefined && (
          <div className="flex justify-between gap-2">
            <span>So cùng kỳ năm trước</span>
            <Growth g={lastYear} />
          </div>
        )}
        {sub && <div>{sub}</div>}
      </div>
    </div>
  );
}

/** Lưới thẻ: tự xuống dòng theo bề rộng. */
export function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(210px,1fr))]">
      {children}
    </div>
  );
}

/** Một mục của tab (khối có tiêu đề) + id để mục "Cần xử lý" cuộn tới. */
export function DkSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-4">
      <Block title={title}>{children}</Block>
    </div>
  );
}
