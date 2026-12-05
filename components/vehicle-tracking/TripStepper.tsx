"use client";

import { Check } from "lucide-react";
import { CustomTooltip } from "@/components/ui/CustomTooltip";
import { fmtKm, fmtTime } from "@/lib/vehicle-tracking/format";
import type { TripStatus, TripStepStop } from "@/lib/types/vehicleTracking";
import { stopInfo } from "./tripMapData";

const TOOLTIP_DELAY_MS = 200;

type StepState = "done" | "current" | "pending" | "skipped";

const STEP_LABEL: Record<StepState, string> = {
  done: "đã xong",
  current: "đang tới",
  pending: "chưa tới",
  skipped: "bỏ qua",
};

export type StepperTrip = {
  status: TripStatus;
  plannedDepartAt: string;
  actualDepartAt: string | null;
  stops: TripStepStop[];
};

/** Quãng đường · thời gian thực tế của chặng đã đi tới điểm (trên line trước điểm): "3,2 km · 12'"; chưa tới → null */
const legText = (s: TripStepStop) =>
  s.actualLegDurationS == null
    ? null
    : [
        s.actualLegDistanceM != null && fmtKm(s.actualLegDistanceM),
        `${Math.round(s.actualLegDurationS / 60)}'`,
      ]
        .filter(Boolean)
        .join(" · ");

/** Bước stepper: kho xuất → các điểm giao (thứ tự tối ưu) → kho về; bỏ điểm có cờ */
export function tripSteps(trip: StepperTrip, now: number) {
  const route = [...trip.stops]
    .sort((a, b) => a.seq - b.seq)
    .filter((s) => !s.flag);
  const running = trip.status === "running";
  const finished = trip.status === "done";
  const pointDone = (s: TripStepStop) =>
    !!s.deliveredAt || s.status === "departed" || s.status === "skipped";
  const allPointsDone = route
    .filter((s) => s.kind === "customer" || s.kind === "carrier")
    .every(pointDone);
  let currentTaken = false;
  return route
    .filter((s) => s.kind !== "depot_in" || route.at(-1) === s)
    .map((s) => {
      let state: StepState;
      if (s.kind === "depot_out")
        state = running || finished || trip.actualDepartAt ? "done" : "current";
      else if (s.kind === "depot_in")
        state = finished
          ? "done"
          : running && allPointsDone
            ? "current"
            : "pending";
      else if (s.status === "skipped") state = "skipped";
      else if (pointDone(s)) state = "done";
      else if (running && !currentTaken) {
        state = "current";
        currentTaken = true;
      } else state = "pending";
      // Chuyến đã huỷ: không có bước "đang tới"
      if (trip.status === "cancelled" && state === "current") state = "pending";
      const info = stopInfo(s, trip.status, now);
      const depot = s.kind === "depot_out" || s.kind === "depot_in";
      const leg = legText(s);
      return {
        stop: s,
        label: depot ? "K" : String(s.seq),
        depot,
        state,
        late: state === "current" && !!info.late,
        leg,
        tip:
          s.kind === "depot_out"
            ? `Xuất kho ${s.name} · ${trip.actualDepartAt ? `đi ${fmtTime(trip.actualDepartAt)}` : `dự kiến ${fmtTime(trip.plannedDepartAt)}`}`
            : [
                `${depot ? "Về kho " : `${s.seq}. `}${s.name}`,
                info.note,
                info.eta && `ETA ${info.eta}`,
                info.ata && `ATA ${info.ata}`,
                leg && `đi thực tế ${leg}`,
              ]
                .filter(Boolean)
                .join(" · "),
      };
    });
}

export type TripStep = ReturnType<typeof tripSteps>[number];

/**
 * Stepper tiến độ chuyến: K → 1 → 2 … → K. Đã xong tô màu xe + ✓, đang tới viền màu xe nhấp nháy (đỏ nếu trễ),
 * chưa tới rỗng xám, bỏ qua gạch. Rê chuột từng bước: tên · ETA · ATA. Nhiều bước → chấm nhỏ không số.
 * Trên line của chặng đã đi: km · phút thực tế (GPS); ẩn khi line quá hẹp.
 */
export function TripStepper({
  steps,
  color,
  label,
  className = "",
  showLegs = true,
}: {
  steps: TripStep[];
  color: string;
  label: string;
  className?: string;
  /** Hiện km · phút trên line (tắt ở chỗ hẹp như sidebar bản đồ — vẫn có trong tooltip) */
  showLegs?: boolean;
}) {
  const compact = steps.length > 12;
  const legs = showLegs && !compact && steps.some((s) => s.leg);
  return (
    <ol
      className={`vt-stepper ${className}`}
      data-compact={compact}
      data-legs={legs}
      style={{ ["--vt-step" as string]: color }}
      aria-label={label}
    >
      {steps.map((s, i) => (
        <li
          key={s.stop.id}
          className="vt-step"
          data-state={s.state}
          data-late={s.late}
          data-first={i === 0}
        >
          {i > 0 && (
            <span
              className="vt-step-line"
              data-filled={s.state === "done" || s.state === "current"}
              aria-hidden
            >
              {legs && s.leg && (
                <span className="vt-step-leg" title={s.leg}>
                  {s.leg}
                </span>
              )}
            </span>
          )}
          <CustomTooltip content={s.tip} delayMs={TOOLTIP_DELAY_MS}>
            <span
              className="vt-step-dot"
              data-depot={s.depot}
              aria-label={`${s.tip} — ${STEP_LABEL[s.state]}`}
            >
              {compact ? null : s.state === "done" ? (
                <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
              ) : (
                s.label
              )}
            </span>
          </CustomTooltip>
        </li>
      ))}
    </ol>
  );
}
