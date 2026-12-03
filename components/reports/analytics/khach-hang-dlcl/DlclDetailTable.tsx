"use client";

import { Download } from "lucide-react";
import type {
  DetailRow,
  DetailTable,
} from "@/lib/api/analytics-khach-hang-dlcl";
import { AnalyticsTable, type AnalyticsColumn } from "../shared/AnalyticsTable";
import { downloadCsv, numText } from "./dlclFormat";
import {
  DETAIL_FIELD_INDEX,
  DETAIL_LABEL,
  DETAIL_NUMERIC,
  type DetailField,
} from "./dlclDetailFields";
import { formatNumber } from "@/lib/utils";

const fmtDate = (iso: string) => iso.split("-").reverse().join("/");

function show(field: DetailField, v: DetailRow[number]): string {
  if (v === null || v === undefined) return "";
  if (field === "date") return fmtDate(String(v));
  if (field === "free") return v ? "Có" : "Không";
  if (DETAIL_NUMERIC.has(field)) return numText(Number(v));
  return String(v);
}

/** Bảng chi tiết doanh số từng dòng hàng (tableEx của Power BI), kèm tải CSV. */
export function DlclDetailTable({
  detail,
  fields,
  filename,
}: {
  detail: DetailTable;
  fields: DetailField[];
  filename: string;
}) {
  const columns: AnalyticsColumn<DetailRow>[] = fields.map((f) => ({
    key: f,
    label: DETAIL_LABEL[f],
    align: DETAIL_NUMERIC.has(f) ? "right" : "left",
    value: (r) => r[DETAIL_FIELD_INDEX[f]],
    format: (v) => show(f, v as DetailRow[number]),
  }));
  // Dòng Tổng (chỉ khi đã có đủ dòng): cùng dạng DetailRow, chỉ cộng số lượng & tiền.
  const sum = (f: DetailField) =>
    detail.rows.reduce((s, r) => s + Number(r[DETAIL_FIELD_INDEX[f]] ?? 0), 0);
  let totals: DetailRow | null = null;
  if (!detail.truncated && detail.rows.length) {
    const t = new Array(14).fill(null) as unknown[];
    t[DETAIL_FIELD_INDEX.quantity] = sum("quantity");
    t[DETAIL_FIELD_INDEX.amount] = sum("amount");
    totals = t as DetailRow;
  }

  const exportCsv = () =>
    downloadCsv(filename, [
      fields.map((f) => DETAIL_LABEL[f]),
      ...detail.rows.map((r) =>
        fields.map((f) => {
          const v = r[DETAIL_FIELD_INDEX[f]];
          if (f === "free") return v ? "Có" : "Không";
          return v as string | number | null;
        }),
      ),
    ]);

  return (
    <div className="space-y-2">
      <div
        className="flex flex-wrap items-center gap-2 text-[12.5px]"
        style={{ color: "var(--dt-text-muted)" }}>
        <span>
          {detail.truncated
            ? `Hiển thị ${formatNumber(detail.rows.length)} / ${formatNumber(detail.count)} dòng mới nhất — thu hẹp bộ lọc để xem hết.`
            : `${formatNumber(detail.count)} dòng`}
        </span>
        <div className="flex-1" />
        <button
          type="button"
          onClick={exportCsv}
          disabled={!detail.rows.length}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium hover:bg-gray-50 disabled:opacity-40"
          style={{
            borderColor: "var(--dt-border)",
            color: "var(--dt-text-secondary)",
          }}>
          <Download className="w-3.5 h-3.5" /> Tải CSV
        </button>
      </div>
      <AnalyticsTable
        columns={columns}
        rows={detail.rows}
        totals={totals}
        maxHeight={480}
      />
    </div>
  );
}
