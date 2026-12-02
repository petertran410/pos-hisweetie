"use client";

import { Lock, LockOpen } from "lucide-react";
import type { KpiMonthLock } from "@/lib/api/analytics-kpi-sale";
import {
  useKpiLocks,
  useKpiRuleMutations,
} from "@/lib/hooks/useAnalyticsKpiSale";
import { formatDate, formatNumber } from "@/lib/utils";
import { NotReady } from "./KpiRulesPanel";

/** Cấu hình › KPI Sale › Chốt tháng: lưu hoá đơn thuộc dòng KPI nào. */
export function KpiLocksPanel() {
  const { data, isLoading, error } = useKpiLocks();
  const { lockMonth, unlockMonth } = useKpiRuleMutations();
  const busy = lockMonth.isPending || unlockMonth.isPending;

  if (error)
    return (
      <p className="text-[13px] text-red-600">
        Không tải được: {error.message}
      </p>
    );
  if (isLoading || !data)
    return <p className="p-4 text-center text-gray-400">Đang tải...</p>;
  if (!data.ready) return <NotReady />;

  const lock = (m: KpiMonthLock) =>
    window.confirm(
      `Chốt KPI tháng ${m.month}/${m.year} (${formatNumber(m.invoices)} hoá đơn)?\n\nSau khi chốt, sửa khách, Sale PIC, nhóm khách hoặc quy tắc không làm đổi hoá đơn thuộc dòng KPI nào. Có thể mở chốt lại.`,
    ) && lockMonth.mutate({ year: m.year, month: m.month });
  const unlock = (m: KpiMonthLock) =>
    window.confirm(
      `Mở chốt KPI tháng ${m.month}/${m.year}?\n\nBản chốt sẽ bị xoá và tháng này tính lại theo quy tắc và thông tin khách hiện tại.`,
    ) && unlockMonth.mutate({ year: m.year, month: m.month });

  return (
    <div className="border rounded-lg overflow-auto">
      <table className="w-full text-[13px]">
        <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
          <tr>
            <th className="p-2">Tháng</th>
            <th className="p-2">Trạng thái</th>
            <th className="p-2 text-right">Hoá đơn</th>
            <th className="p-2 text-right">Đã chốt</th>
            <th className="p-2 text-right">Có dòng KPI</th>
            <th className="p-2 text-right">Phát sinh sau chốt</th>
            <th className="p-2">Người chốt</th>
            <th className="p-2" />
          </tr>
        </thead>
        <tbody>
          {data.months.map((m) => (
            <tr key={`${m.year}-${m.month}`} className="border-t">
              <td className="p-2 whitespace-nowrap font-medium">
                Tháng {m.month}/{m.year}
              </td>
              <td className="p-2">
                <span
                  className={`px-2 py-0.5 rounded text-xs font-medium ${
                    m.locked
                      ? "bg-green-100 text-green-700"
                      : "bg-gray-100 text-gray-600"
                  }`}>
                  {m.locked ? "Đã chốt" : "Chưa chốt"}
                </span>
              </td>
              <td className="p-2 text-right dt-mono">
                {formatNumber(m.invoices)}
              </td>
              <td className="p-2 text-right dt-mono">
                {m.locked ? formatNumber(m.lockedInvoices) : ""}
              </td>
              <td className="p-2 text-right dt-mono">
                {m.locked ? formatNumber(m.matchedInvoices) : ""}
              </td>
              <td className="p-2 text-right dt-mono">
                {m.lateInvoices ? (
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">
                    {formatNumber(m.lateInvoices)}
                  </span>
                ) : (
                  ""
                )}
              </td>
              <td className="p-2 whitespace-nowrap">
                {m.locked && (
                  <>
                    {m.lockedBy ?? "—"}
                    <span className="ml-1.5 text-gray-400">
                      {formatDate(m.lockedAt ?? undefined)}
                    </span>
                  </>
                )}
              </td>
              <td className="p-2 text-right">
                <span
                  className={`inline-block ${m.blocker ? "cursor-not-allowed" : ""}`}
                  title={m.blocker ?? undefined}>
                  <button
                    type="button"
                    disabled={busy || !!m.blocker}
                    aria-label={
                      m.blocker ? `Chưa chốt được: ${m.blocker}` : undefined
                    }
                    onClick={() => (m.locked ? unlock(m) : lock(m))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-[13px] font-medium text-gray-600 whitespace-nowrap disabled:opacity-50 disabled:pointer-events-none">
                    {m.locked ? (
                      <>
                        <LockOpen className="w-4 h-4" /> Mở chốt
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" /> Chốt tháng
                      </>
                    )}
                  </button>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
