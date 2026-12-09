"use client";

import type { ReactNode } from "react";

// ── Định dạng ─────────────────────────────────────────────────────

export const fmtInt = (n: number | null | undefined) => (n ?? 0).toLocaleString("vi-VN");

/** Tỉ lệ n/d dạng "18%" (dưới 10% có 1 chữ số thập phân); mẫu 0 → "—". */
export const fmtPct = (n: number, d: number) => {
  if (!d) return "—";
  const p = (n / d) * 100;
  return `${p.toLocaleString("vi-VN", { maximumFractionDigits: p > 0 && p < 10 ? 1 : 0 })}%`;
};

/** Phút → "45′" hoặc "5 giờ 56′"; null → "—". */
export const fmtDuration = (m: number | null | undefined) => {
  if (m === null || m === undefined) return "—";
  if (Math.abs(m) < 60) return `${m}′`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${h} giờ ${mm}′` : `${h} giờ`;
};

/** Tiền → "34,9 tr" / "1,2 tỷ" / "850k". */
export const fmtMoney = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ`;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`;
  if (v >= 1e3) return `${Math.round(v / 1e3).toLocaleString("vi-VN")}k`;
  return fmtInt(v);
};

/** ISO → "05/12 14:30" giờ VN. */
export const fmtDateTime = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(new Date(iso).getTime() + 7 * 3_600_000).toISOString();
  return `${d.slice(8, 10)}/${d.slice(5, 7)} ${d.slice(11, 16)}`;
};

/** "2026-12-05" → "05/12". */
export const fmtDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

export const MODE_LABEL: Record<string, string> = {
  direct: "Giao tận nơi",
  carrier: "Gửi chành",
  none: "Chưa ghi kênh",
};

export type Tone = "neutral" | "good" | "warn" | "bad";
const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-gray-500",
  good: "text-emerald-700",
  warn: "text-amber-700",
  bad: "text-red-700",
};

/** Mức cảnh báo theo tỉ lệ (càng cao càng tốt): ≥ good → tốt, < bad → xấu, còn lại cảnh báo. */
export const toneOf = (n: number, d: number, good: number, bad: number): Tone => {
  if (!d) return "neutral";
  const r = n / d;
  return r >= good ? "good" : r < bad ? "bad" : "warn";
};

// ── Khung ─────────────────────────────────────────────────────────

export function Card({
  title,
  sub,
  action,
  children,
  className = "",
}: {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={`min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm ${className}`}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-gray-800">{title}</h2>
        {action}
      </div>
      {sub && <p className="mb-3 text-xs text-gray-500">{sub}</p>}
      {!sub && <div className="h-2" />}
      {children}
    </section>
  );
}

export function Kpi({ label, value, note, tone = "neutral" }: { label: string; value: ReactNode; note?: ReactNode; tone?: Tone }) {
  return (
    <div className="min-w-0 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
      <p className="text-xs text-gray-600">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-brand-dark">{value}</p>
      {note && <p className={`mt-0.5 text-xs ${TONE_TEXT[tone]}`}>{note}</p>}
    </div>
  );
}

export function KpiGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">{children}</div>;
}

export function Grid({ children, min = 420 }: { children: ReactNode; min?: 280 | 420 }) {
  return (
    <div
      className={`grid gap-4 ${min === 280 ? "grid-cols-[repeat(auto-fit,minmax(280px,1fr))]" : "grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))]"}`}>
      {children}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 rounded-lg border border-dashed border-brand-border-strong bg-cyan-bg px-2.5 py-2 text-xs text-brand-deep">
      {children}
    </p>
  );
}

/** Thanh ngang: nhãn · thanh · giá trị. Độ dài thanh theo `n` / `max` (mặc định: dòng lớn nhất; tỉ lệ thì max = 1). */
export function HBars({
  rows,
  color = "bg-brand-mid",
  max: maxProp,
}: {
  rows: { label: ReactNode; n: number; value: ReactNode }[];
  color?: string;
  max?: number;
}) {
  const max = maxProp ?? Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={i} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-2.5 text-[13px]">
          <span className="truncate text-gray-700">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-cyan-bg">
            <span className={`block h-2.5 rounded-full ${color}`} style={{ width: `${(r.n / max) * 100}%` }} />
          </span>
          <span className="whitespace-nowrap text-right font-semibold tabular-nums text-brand-dark">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** Cột đứng có số trên đầu cột. */
export function VBars({
  rows,
  label,
  color = "bg-brand",
}: {
  rows: { label: string; n: number }[];
  label: string;
  color?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div>
      <div role="img" aria-label={label} className="flex h-40 items-end gap-1 border-b border-gray-200">
        {rows.map((r) => (
          <div key={r.label} title={`${r.label}: ${fmtInt(r.n)}`} className="flex h-full flex-1 flex-col items-center justify-end">
            <span className="text-[10px] tabular-nums text-gray-600">{r.n ? fmtInt(r.n) : ""}</span>
            <span className={`w-[70%] rounded-t ${color}`} style={{ height: `${(r.n / max) * 85}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1">
        {rows.map((r) => (
          <span key={r.label} className="flex-1 text-center text-[10px] text-gray-500">
            {r.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Bảng nhỏ trong thẻ: cột đầu căn trái, còn lại căn phải; cuộn ngang khi chật. */
export function MiniTable({
  head,
  rows,
  leftCols = 1,
  caption,
}: {
  head: ReactNode[];
  rows: ReactNode[][];
  leftCols?: number;
  caption?: string;
}) {
  return (
    // relative: caption sr-only (absolute) nằm trong khung, không kéo dài trang
    <div className="relative overflow-x-auto">
      <table className="w-full text-[13px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-gray-50 text-xs text-gray-500">
          <tr>
            {head.map((h, i) => (
              <th
                key={i}
                scope="col"
                className={`px-2 py-2 align-bottom font-medium ${i < leftCols ? "text-left" : "text-right"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className="border-t border-gray-100">
              {r.map((c, ci) =>
                ci === 0 ? (
                  <th key={ci} scope="row" className="whitespace-nowrap px-2 py-2 text-left font-medium text-gray-800">
                    {c}
                  </th>
                ) : (
                  <td
                    key={ci}
                    className={`whitespace-nowrap px-2 py-2 tabular-nums text-gray-700 ${ci < leftCols ? "text-left" : "text-right"}`}>
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Giá trị có màu cảnh báo trong bảng. */
export function Toned({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={tone === "neutral" ? "" : `font-semibold ${TONE_TEXT[tone]}`}>{children}</span>;
}

/** Đang lọc thời gian tạo phiếu: tỉ lệ % chia trên mọi hoá đơn đã chọn theo thời gian tạo hoá đơn. */
export function SlipFilterNote({ label }: { label: string | null }) {
  if (!label) return null;
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
      Đang chỉ tính {label}. Số phiếu và số hoá đơn có phiếu là chính xác; tỉ lệ % vẫn chia trên mọi hoá đơn đã chọn
      theo thời gian tạo hoá đơn, nên chỉ dùng để tham khảo.
    </p>
  );
}

export function PanelState({ loading, error, empty }: { loading?: boolean; error?: unknown; empty?: boolean }) {
  if (error)
    return <div className="p-10 text-center text-sm text-red-600">{(error as Error).message || "Không tải được số liệu"}</div>;
  if (loading) return <div className="p-10 text-center text-sm text-gray-500">Đang tải…</div>;
  if (empty) return <div className="p-10 text-center text-sm text-gray-500">Không có hoá đơn nào trong kỳ.</div>;
  return null;
}
