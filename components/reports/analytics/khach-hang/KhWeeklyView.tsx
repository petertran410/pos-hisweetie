"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { AnalyticsMetric } from "@/lib/api/analytics-reports";
import type { KhWeekly, KhWeeklyCells } from "@/lib/api/analytics-khach-hang";
import { metricTitle } from "../analyticsFormat";
import { Panel } from "../shared/AnalyticsCharts";
import { PercentBarList } from "./KhCharts";
import { formatNumber } from "@/lib/utils";
import { useKdParentReps } from "@/lib/hooks/useAnalyticsKinhDoanh";

const pct = (v: number) =>
  `${v > 0 ? "+" : ""}${formatNumber(v * 100, "en-US", { min: 1, max: 1 })}%`;
const dmy = (iso: string) =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** Màu chữ +/− %: giảm đỏ, tăng xanh. */
const growthClass = (g: number | null) =>
  g === null ? "" : g < 0 ? "text-red-700" : g > 0 ? "text-green-700" : "";

/** Trang VIP / Key Persale: 10 KH tăng / giảm mua + bảng tổng hợp (cùng kỳ này / kỳ trước). */
export function KhWeeklyView({
  data,
  kind,
  metric,
}: {
  data: KhWeekly;
  kind: "vip" | "key";
  metric: AnalyticsMetric;
}) {
  const who = kind === "vip" ? "KH VIP Cty" : "KH key";
  const c = data.compare;
  const sub = c ? `${c.label} so với ${c.previousLabel} (Doanh số)` : undefined;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title={`10 ${who} tăng mua`} subtitle={sub}>
          <PercentBarList
            rows={data.increase}
            color="#2E8B8F"
            emptyText="Không có khách tăng mua"
          />
        </Panel>
        <Panel title={`10 ${who} giảm mua`} subtitle={sub}>
          <PercentBarList
            rows={data.decrease}
            color="#D64550"
            emptyText="Không có khách giảm mua"
          />
        </Panel>
      </div>
      <SummaryTable data={data} kind={kind} metric={metric} />
    </div>
  );
}

function SummaryTable({
  data,
  kind,
  metric,
}: {
  data: KhWeekly;
  kind: "vip" | "key";
  metric: AnalyticsMetric;
}) {
  const t = data.table;
  const c = data.compare;
  const [open, setOpen] = useState<Set<string>>(new Set());
  // Chưa bấm: lọc từ 2 tháng → cột theo tháng, 1 tháng / 1 tuần → theo tuần.
  const [mode, setMode] = useState<"month" | "week" | null>(null);
  const parentReps = useKdParentReps();
  const rows = useMemo(() => t?.rows ?? [], [t]);
  const view = mode ?? ((t?.months.length ?? 0) >= 2 ? "month" : "week");
  const trend = (view === "month" ? t?.months : t?.weeks) ?? [];

  const title =
    kind === "vip"
      ? "Tổng hợp doanh số khách VIP"
      : "Tổng hợp doanh số khách key";
  const subtitle = [
    kind === "vip"
      ? "Mỗi dòng: 1 khách nhóm Khách VIP Cty (gộp mã chính + mã phụ)"
      : "Mỗi dòng: 1 khách cha thuộc nhóm KEY / VIP",
    `Giá trị: ${metricTitle(metric)}`,
    c ? `Kỳ này ${c.label} · Kỳ trước ${c.previousLabel}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const right = (
    <div className="dt-seg dt-seg-sm">
      {(["month", "week"] as const).map((m) => (
        <button
          key={m}
          type="button"
          data-on={view === m}
          onClick={() => setMode(m)}>
          {m === "month" ? "Tháng" : "Tuần"}
        </button>
      ))}
    </div>
  );

  if (!t || !rows.length)
    return (
      <Panel title={title} subtitle={subtitle} right={right}>
        <div
          className="p-6 text-center text-[13px]"
          style={{ color: "var(--dt-text-muted)" }}>
          Không có dữ liệu
        </div>
      </Panel>
    );

  const allOpen = open.size === rows.length;
  const toggle = (key: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  const td = "px-2.5 py-1.5 text-right dt-mono whitespace-nowrap";
  const num = (v: number | null | undefined) =>
    v === null || v === undefined ? "" : formatNumber(Math.round(v));
  const cellsOf = (x: KhWeeklyCells, bold = false, last = true) => {
    const b = bold ? "font-semibold" : "";
    return (
      <>
        <td className={`${td} ${b} border-l`}>{num(x.cur)}</td>
        <td className={`${td} ${b}`}>{num(x.prev)}</td>
        <td className={`${td} ${b} ${growthClass(x.growth)}`}>
          {x.growth === null ? "" : pct(x.growth)}
        </td>
        <td className={`${td} ${b}`}>{last && x.last ? dmy(x.last) : ""}</td>
        {trend.map((col, i) => (
          <td
            key={col.key}
            className={`${td} ${b} ${i === 0 ? "border-l" : ""}`}>
            {num(x.t[col.key])}
          </td>
        ))}
      </>
    );
  };

  const th =
    "px-2.5 py-2 font-semibold text-[12px] whitespace-nowrap border-b text-right align-bottom";
  return (
    <Panel title={title} subtitle={subtitle} right={right}>
      <div className="space-y-2">
        <div className="flex justify-end">
          <button
            type="button"
            className="text-[12.5px] font-medium px-2.5 py-1 rounded-md hover:bg-gray-50"
            style={{ color: "var(--dt-text-secondary)" }}
            onClick={() =>
              setOpen(allOpen ? new Set() : new Set(rows.map((r) => r.key)))
            }>
            {allOpen ? "Thu gọn tất cả" : "Mở tất cả sản phẩm"}
          </button>
        </div>
        <div
          className="border rounded-lg overflow-auto"
          style={{ maxHeight: 620, borderColor: "var(--dt-border)" }}>
          <table className="w-full text-[12.5px] border-collapse">
            <thead
              className="sticky top-0 z-10"
              style={{
                background: "#F3F8F9",
                color: "var(--dt-text-secondary)",
              }}>
              <tr>
                <th
                  className="px-2.5 py-2 text-left font-semibold text-[12px] border-b sticky left-0 z-20 min-w-[260px] align-bottom"
                  style={{ background: "#F3F8F9" }}>
                  {kind === "vip" ? "Khách VIP" : "Khách cha"} / Sản phẩm
                </th>
                <th className="px-2.5 py-2 text-left font-semibold text-[12px] border-b border-l whitespace-nowrap align-bottom">
                  Người đại diện
                </th>
                <th className={`${th} border-l`} title={c?.label}>
                  Kỳ này
                </th>
                <th className={th} title={c?.previousLabel}>
                  Kỳ trước
                </th>
                <th className={th}>+/− %</th>
                <th className={th}>Mua gần nhất</th>
                {trend.map((col, i) => {
                  // "Tuần 47 (16/11 - 22/11)" → 2 dòng cho cột hẹp.
                  const [head, dates] = col.label.split(" (");
                  return (
                    <th
                      key={col.key}
                      className={`${th} ${i === 0 ? "border-l" : ""}`}>
                      {head}
                      {dates && (
                        <div className="font-normal text-[11px]">
                          {dates.replace(")", "")}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isOpen = open.has(r.key);
                return (
                  <Fragment key={r.key}>
                    <tr
                      className="border-b hover:bg-[#F7FBFC]"
                      style={{ borderColor: "var(--dt-border)" }}>
                      <td className="px-2.5 py-1.5 sticky left-0 bg-white font-semibold">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-left"
                          onClick={() => toggle(r.key)}>
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                          )}
                          {r.name || "(Trống)"}
                        </button>
                      </td>
                      <td className="px-2.5 py-1.5 border-l whitespace-nowrap">
                        {(r.parent && parentReps[r.parent]) || ""}
                      </td>
                      {cellsOf(r.cells, true)}
                    </tr>
                    {isOpen &&
                      r.products.map((x) => (
                        <tr
                          key={x.code}
                          className="border-b hover:bg-[#F7FBFC]"
                          style={{ borderColor: "var(--dt-border)" }}>
                          <td className="pl-8 pr-2.5 py-1.5 sticky left-0 bg-white">
                            {x.name}
                          </td>
                          <td className="border-l" />
                          {cellsOf(x.cells)}
                        </tr>
                      ))}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot
              className="sticky bottom-0"
              style={{ background: "#F3F8F9" }}>
              <tr>
                <td
                  className="px-2.5 py-2 font-bold sticky left-0"
                  style={{ background: "#F3F8F9" }}>
                  Tổng
                </td>
                <td className="border-l" />
                {cellsOf(t.total, true, false)}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </Panel>
  );
}
