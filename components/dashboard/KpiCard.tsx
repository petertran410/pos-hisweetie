"use client";

import type { ReactNode } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

export type DeltaDir = "up" | "down" | "flat";

interface KpiCardProps {
  icon: ReactNode;
  iconBg: string;
  iconColor: string;
  name: string;
  value: ReactNode;
  valueSuffix?: string;
  delta?: ReactNode;
  deltaDir?: DeltaDir;
  /** Ghi đè màu delta khi "giảm" mới là tốt (vd thời gian xử lý). Mặc định theo deltaDir. */
  deltaTone?: "good" | "bad" | "neutral";
  vs?: string;
  accent?: string;
}

export function KpiCard({
  icon,
  iconBg,
  iconColor,
  name,
  value,
  valueSuffix,
  delta,
  deltaDir = "flat",
  deltaTone,
  vs,
  accent = "#00B7CC",
}: KpiCardProps) {
  const toneColor = {
    good: "#2E8B8F",
    bad: "#C0392B",
    neutral: "#5A8A92",
  };
  const deltaColor = deltaTone
    ? toneColor[deltaTone]
    : deltaDir === "up"
      ? "#2E8B8F"
      : deltaDir === "down"
        ? "#C0392B"
        : "#5A8A92";

  return (
    <div className="dt-kpi relative overflow-hidden p-[18px] flex flex-col">
      <div className="flex items-center gap-[9px] mb-[13px]">
        <span
          className="w-[34px] h-[34px] rounded-[9px] grid place-items-center flex-none"
          style={{ background: iconBg, color: iconColor }}>
          {icon}
        </span>
        <span
          className="text-[12.5px] font-medium leading-tight"
          style={{ color: "var(--dt-text-secondary)" }}>
          {name}
        </span>
      </div>
      <div
        className="text-[27px] font-bold leading-[1.1] tracking-tight dt-mono"
        style={{ fontFamily: "var(--font-sans)" }}>
        {value}
        {valueSuffix && (
          <small
            className="text-[14px] font-semibold ml-0.5"
            style={{ color: "var(--dt-text-muted)" }}>
            {valueSuffix}
          </small>
        )}
      </div>
      <div className="flex items-center gap-2 mt-auto pt-[9px] text-[12.5px]">
        {delta && (
          <span
            className="inline-flex items-center gap-[3px] font-semibold dt-mono"
            style={{ color: deltaColor }}>
            {deltaDir === "up" && <TrendingUp className="w-[13px] h-[13px]" />}
            {deltaDir === "down" && (
              <TrendingDown className="w-[13px] h-[13px]" />
            )}
            {delta}
          </span>
        )}
        {vs && (
          <span style={{ color: "var(--dt-text-muted)" }}>{vs}</span>
        )}
      </div>
      <div
        className="mt-3 h-[3px] rounded-[3px] overflow-hidden"
        style={{ background: "var(--dt-border)" }}>
        <span
          className="block h-full rounded-[3px] dt-bar-fill"
          style={{ background: accent, width: "70%" }}
        />
      </div>
    </div>
  );
}
