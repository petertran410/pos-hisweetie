"use client";

import { useSyncExternalStore } from "react";
import { Info, X } from "lucide-react";
import { LATE_MIN, TONE_COLOR } from "@/lib/vehicle-tracking/format";
import {
  readLegendOpen,
  subscribePref,
  writeLegendOpen,
} from "./TrackingMapTab";

/** Marker điểm dừng thu nhỏ (giống marker trên bản đồ) */
function StopDot({
  color,
  text,
  square = false,
}: {
  color: string;
  text: string;
  square?: boolean;
}) {
  return (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center text-[9px] font-bold text-white ${square ? "rounded-[3px]" : "rounded-full"}`}
      style={{ background: color, boxShadow: "0 0 0 1px #fff" }}
      aria-hidden
    >
      {text}
    </span>
  );
}

/**
 * Chú thích bản đồ tab Chuyến (góc phải trên): nét tuyến màu xe, màu điểm dừng theo trạng thái (tripStops /
 * stopState). Thu gọn được, dùng chung trạng thái mở / thu gọn với chú thích bản đồ realtime.
 */
export function TripMapLegend({ routeColor }: { routeColor: string }) {
  const open = useSyncExternalStore(subscribePref, readLegendOpen, () => true);
  const box = {
    background: "rgb(var(--surface))",
    borderColor: "var(--dt-border)",
  };
  if (!open)
    return (
      <button
        type="button"
        onClick={() => writeLegendOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium shadow-sm"
        style={box}
        aria-label="Hiện chú thích bản đồ"
      >
        <Info className="h-3.5 w-3.5" aria-hidden />
        Chú thích
      </button>
    );
  const row = "flex items-center gap-2";
  const stops: { color: string; text: string; label: string }[] = [
    { color: TONE_COLOR.ok, text: "1", label: "Đã tới / đã giao đúng giờ" },
    {
      color: TONE_COLOR.err,
      text: "2",
      label: `Trễ > ${LATE_MIN}' so với ETA`,
    },
    { color: TONE_COLOR.warn, text: "3", label: "Sắp tới (chưa trễ)" },
    { color: TONE_COLOR.info, text: "1", label: "Chuyến chưa chạy" },
    { color: TONE_COLOR.muted, text: "2", label: "Bỏ qua" },
  ];
  return (
    <section
      className="w-[204px] rounded-lg border p-2.5 text-[11.5px] shadow-sm"
      style={{ ...box, color: "var(--dt-text-secondary)" }}
      aria-label="Chú thích bản đồ"
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span
          className="text-[12px] font-semibold"
          style={{ color: "var(--dt-text)" }}
        >
          Chú thích
        </span>
        <button
          type="button"
          onClick={() => writeLegendOpen(false)}
          className="rounded p-1 hover:bg-black/5"
          aria-label="Thu gọn chú thích bản đồ"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-1">
        <div className={row}>
          <svg width="26" height="8" aria-hidden className="shrink-0">
            <line
              x1="2"
              y1="4"
              x2="24"
              y2="4"
              stroke={routeColor}
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
          Đường xe đã đi (GPS)
        </div>
        <div className={row}>
          <svg width="26" height="8" aria-hidden className="shrink-0">
            <line
              x1="1"
              y1="4"
              x2="25"
              y2="4"
              stroke={routeColor}
              strokeWidth="2.5"
              strokeDasharray="4 5"
              opacity="0.6"
            />
          </svg>
          Đoạn dự kiến còn lại
        </div>
        <div className="pt-1 text-[11px] font-medium">
          Điểm dừng (số = thứ tự)
        </div>
        {stops.map((s) => (
          <div key={s.label} className={row}>
            <StopDot color={s.color} text={s.text} />
            {s.label}
          </div>
        ))}
        <div className={row}>
          <StopDot color="#0d3b42" text="K" square />
          Kho xuất / về
        </div>
      </div>
    </section>
  );
}
