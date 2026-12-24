"use client";

import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DT_COLORS, money, pct, vi } from "@/lib/dashboard/format";
import { Money } from "@/components/reports/Money";
import { useReorderMetrics } from "@/lib/hooks/useCustomerReorder";
import type { GroupStat } from "@/lib/api/customerReorder";

/** Ngày hôm nay / N ngày trước theo giờ VN, YYYY-MM-DD. */
const vnDay = (offsetDays = 0) =>
  new Date(Date.now() + 7 * 3_600_000 - offsetDays * 86_400_000).toISOString().slice(0, 10);
const short = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const rate = (r: number | null) => (r === null ? "—" : pct(r * 100));

function Card({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
      {note && <p className="mt-0.5 text-xs text-gray-500">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function ReorderMetricsPanel({ salePicId }: { salePicId: number | undefined }) {
  const [from, setFrom] = useState(() => vnDay(90));
  const [to, setTo] = useState(() => vnDay(0));
  const { data, isLoading, error } = useReorderMetrics({ from, to, salePicId }, !!from && !!to && from <= to);

  const trend = useMemo(
    () => (data?.overdue ?? []).map((d) => ({ ...d, ratePct: Math.round(d.rate * 1000) / 10 })),
    [data],
  );
  const first = trend[0];
  const last = trend[trend.length - 1];

  const groupRows: { label: string; hint: string; s: GroupStat | undefined }[] = [
    { label: "Nhóm nhắc", hint: "Mọi khách thuộc nhóm nhắc, kể cả khách Sale chưa nhắc", s: data?.groups.treatment },
    { label: "— trong đó đã được nhắc", hint: "Khách được nhắc trong 30 ngày sau khi đến hạn", s: data?.groups.reminded },
    { label: "Nhóm đối chứng (~20%)", hint: "Không hiện trong danh sách của Sale, không nhắc", s: data?.groups.control },
  ];

  return (
    <div className="flex-1 min-w-0 my-4 mr-4 flex flex-col rounded-xl border bg-white shadow-xl overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2.5">
        <h1 className="text-base font-semibold text-gray-800">Hiệu quả nhắc khách đặt hàng</h1>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5 text-gray-600">
            Từ
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-gray-200 px-2 py-1 text-sm focus:border-brand focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-1.5 text-gray-600">
            đến
            <input
              type="date"
              value={to}
              min={from}
              max={vnDay(0)}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-gray-200 px-2 py-1 text-sm focus:border-brand focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="flex-1 overflow-auto bg-gray-50/60 p-4">
        {error ? (
          <div className="p-8 text-center text-sm text-red-600">{(error as Error).message}</div>
        ) : isLoading || !data ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin text-brand" /> Đang tính…
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            <Card
              title="Khách có món hết hàng lâu"
              note="Tỉ lệ khách có món quen mà số ngày chưa mua lại đã quá 1,5 lần số ngày lần mua cuối đủ dùng (ước tính theo tốc độ dùng), trên tổng khách có món quen mỗi sáng (kể cả khách đã bỏ hết món). Giảm dần là tốt.">
              {trend.length ? (
                <>
                  <div className="flex items-baseline gap-3">
                    <span className="text-2xl font-semibold tabular-nums text-gray-900">{pct(last.ratePct)}</span>
                    <span className="text-xs text-gray-500 tabular-nums">
                      {vi(last.over15)}/{vi(last.regulars)} khách ngày {short(last.date)}
                      {first !== last && ` · ngày ${short(first.date)}: ${pct(first.ratePct)}`}
                    </span>
                  </div>
                  <div className="mt-3 h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trend} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                        <XAxis dataKey="date" tickFormatter={short} tick={{ fontSize: 11, fill: "#6b7280" }} minTickGap={24} />
                        <YAxis
                          tickFormatter={(v: number) => `${v}%`}
                          tick={{ fontSize: 11, fill: "#6b7280" }}
                          width={40}
                          domain={["auto", "auto"]}
                        />
                        <Tooltip
                          labelFormatter={(d: string) => `Ngày ${short(d)}`}
                          formatter={(v: number) => [pct(v), "Hết hàng lâu"]}
                        />
                        <Line
                          type="monotone"
                          dataKey="ratePct"
                          stroke={DT_COLORS.primary}
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <p className="text-sm text-gray-500">Chưa có ảnh chụp nào trong khoảng này.</p>
              )}
            </Card>

            <Card
              title={`Tin nhắc dẫn tới đơn trong ${data.reminders.windowDays} ngày`}
              note="Khách có đơn đặt hàng hoặc hoá đơn trong 7 ngày sau lần nhắc.">
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-semibold tabular-nums text-gray-900">{rate(data.reminders.rate)}</span>
                <span className="text-xs text-gray-500 tabular-nums">
                  {vi(data.reminders.converted)}/{vi(data.reminders.matured)} lần nhắc đã đủ 7 ngày
                </span>
              </div>
              <p className="mt-2 text-sm text-gray-600 tabular-nums">
                Tổng {vi(data.reminders.total)} lần nhắc trong kỳ
                {data.reminders.total > data.reminders.matured &&
                  ` · ${vi(data.reminders.total - data.reminders.matured)} lần chưa đủ 7 ngày`}
              </p>
            </Card>

            <Card
              title="Nhóm nhắc so với nhóm đối chứng"
              note={`Mỗi lần khách vừa có món sắp hết hàng là 1 lượt; đo đặt lại và doanh thu trong ${data.groups.windowDays} ngày sau. Chỉ tính lượt đã đủ ${data.groups.windowDays} ngày.`}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-gray-500 whitespace-nowrap">
                    <tr className="text-left">
                      <th className="py-1.5 pr-3 font-medium">Nhóm</th>
                      <th className="py-1.5 px-3 font-medium text-right">Lượt đến hạn</th>
                      <th className="py-1.5 px-3 font-medium text-right">Đặt lại</th>
                      <th className="py-1.5 px-3 font-medium text-right">Doanh thu TB/lượt</th>
                      <th className="py-1.5 px-3 font-medium text-right">Trung vị</th>
                      <th className="py-1.5 pl-3 font-medium text-right">Chờ đủ ngày</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 tabular-nums whitespace-nowrap">
                    {groupRows.map(({ label, hint, s }) => (
                      <tr key={label}>
                        <td className="py-2 pr-3 text-gray-800" title={hint}>
                          {label}
                        </td>
                        <td className="py-2 px-3 text-right">{vi(s?.episodes ?? 0)}</td>
                        <td className="py-2 px-3 text-right">{rate(s?.reorderRate ?? null)}</td>
                        <td className="py-2 px-3 text-right">
                          {s?.revenuePerCustomer == null ? (
                            "—"
                          ) : (
                            <Money v={s.revenuePerCustomer} fmt={money} locale="vi-VN" />
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {s?.revenueMedian == null ? (
                            "—"
                          ) : (
                            <Money v={s.revenueMedian} fmt={money} locale="vi-VN" />
                          )}
                        </td>
                        <td className="py-2 pl-3 text-right text-gray-500">{vi(s?.pending ?? 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-gray-500">
                Nhóm đối chứng nhỏ nên doanh thu dao động theo vài khách lớn. Hãy so mức chênh giữa 2 nhóm với mức chênh của
                giai đoạn trước khi nhắc (chọn khoảng ngày cũ hơn), và ưu tiên xem tỉ lệ đặt lại, trung vị.
              </p>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
