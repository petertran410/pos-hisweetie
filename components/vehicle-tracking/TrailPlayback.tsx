"use client";

import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import { Pause, Play, RotateCcw, X } from "lucide-react";
import { MOTION } from "@/lib/vehicle-tracking/format";
import {
  vehicleMapColor,
  vehicleTypeIcon,
} from "@/lib/vehicle-tracking/vehicle-icons";
import type { GpsTrailPoint, VehicleMotion } from "@/lib/types/vehicleTracking";
import {
  TrackingMap,
  type LatLng,
  type MapLine,
  type MapStop,
  type MapVehicle,
} from "./TrackingMap";

/** Tốc độ phát (lần thời gian thật): 60× = 1 phút hành trình / 1 giây */
const SPEEDS = [10, 30, 60, 120, 300];
const DEFAULT_SPEED = 60;
/** Nhịp cập nhật vị trí khi phát (ms) */
const STEP_MS = 50;
const ACTUAL_COLOR = "#f97316";

const fmtClock = (ms: number) =>
  new Date(ms).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  });

/** Chỉ số điểm cuối cùng có giờ ≤ t (times tăng dần) */
function indexAt(times: number[], t: number) {
  let lo = 0;
  let hi = times.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export const motionOf = (p: GpsTrailPoint): VehicleMotion =>
  p.accStatus === 0 ? "acc_off" : p.speed >= 3 ? "moving" : "stopped";

/**
 * Bản đồ xem lại + trình phát hành trình (kiểu playback VN Track): xe chạy theo giờ GPS (nội suy giữa 2 điểm),
 * đoạn đã đi tô đậm, đoạn còn lại mờ; phát / dừng / tua / tốc độ. Chưa phát → hiện toàn bộ đường đã đi như cũ.
 */
export type PlaybackVehicle = {
  id: number;
  plate: string;
  vehicleType: string;
  color: string | null;
};

/** Điều khiển từ ngoài (vd bấm giờ ở bảng dừng đỗ): tua tới thời điểm `ms` (epoch) */
export type PlaybackControls = { seekTo: (ms: number) => void };

export function TrailPlayback({
  vehicle,
  trail,
  stops,
  plan,
  fitKey,
  controlsRef,
}: {
  vehicle: PlaybackVehicle;
  trail: GpsTrailPoint[];
  stops: MapStop[];
  plan: MapLine | null;
  fitKey: string;
  controlsRef?: Ref<PlaybackControls>;
}) {
  const times = useMemo(
    () => trail.map((p) => new Date(p.gpsTime).getTime()),
    [trail],
  );
  const start = times[0] ?? 0;
  const end = times[times.length - 1] ?? 0;
  const canPlay = trail.length > 1 && end > start;
  // null = chưa xem lại
  const [t, setT] = useState<number | null>(null);
  const tRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const seek = (v: number | null) => {
    tRef.current = v;
    setT(v);
  };

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const next = Math.min(end, (tRef.current ?? start) + STEP_MS * speed);
      tRef.current = next;
      setT(next);
      if (next >= end) setPlaying(false);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [playing, speed, start, end]);

  useImperativeHandle(controlsRef, () => ({
    seekTo: (ms: number) => seek(Math.min(end, Math.max(start, ms))),
  }));

  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (tRef.current == null || tRef.current >= end) seek(start);
    setPlaying(true);
  };
  const stop = () => {
    setPlaying(false);
    seek(null);
  };

  // Vị trí xe tại t: nội suy giữa 2 điểm GPS
  const idx = t == null || !canPlay ? -1 : indexAt(times, t);
  const point = idx >= 0 ? trail[idx] : null;
  const here = useMemo<LatLng | null>(() => {
    if (idx < 0 || t == null) return null;
    const a = trail[idx];
    const b = trail[idx + 1];
    if (!b) return [a.lat, a.lng];
    const f = Math.min(1, (t - times[idx]) / (times[idx + 1] - times[idx]));
    return [a.lat + (b.lat - a.lat) * f, a.lng + (b.lng - a.lng) * f];
  }, [idx, t, trail, times]);

  const allPts = useMemo<LatLng[]>(
    () => trail.map((p) => [p.lat, p.lng]),
    [trail],
  );
  const lines = useMemo<MapLine[]>(() => {
    const out: MapLine[] = [];
    if (plan) out.push({ ...plan, dashed: true, weight: 4, opacity: 0.7 });
    if (allPts.length > 1)
      out.push({
        id: "actual",
        points: allPts,
        color: ACTUAL_COLOR,
        weight: 4,
        opacity: here ? 0.3 : 0.9,
      });
    if (here && idx >= 0) {
      const played = [...allPts.slice(0, idx + 1), here];
      if (played.length > 1)
        out.push({
          id: "played",
          points: played,
          color: ACTUAL_COLOR,
          weight: 5,
          opacity: 0.95,
        });
    }
    return out;
  }, [plan, allPts, here, idx]);

  const vehicles = useMemo<MapVehicle[]>(() => {
    if (!here || !point) return [];
    const motion = motionOf(point);
    return [
      {
        id: vehicle.id,
        lat: here[0],
        lng: here[1],
        course: point.course,
        color:
          motion === "acc_off"
            ? MOTION.acc_off.color
            : vehicleMapColor(vehicle.id, vehicle.color),
        icon: vehicleTypeIcon(vehicle.vehicleType),
        statusColor: MOTION[motion].color,
        arrow: motion !== "acc_off",
        label: vehicle.plate,
        sublabel:
          motion === "moving" ? `${Math.round(point.speed)} km/h` : undefined,
        selected: true,
      },
    ];
  }, [here, point, vehicle]);

  const motion = point ? motionOf(point) : null;
  return (
    <div className="relative">
      <TrackingMap
        stops={stops}
        lines={lines}
        vehicles={vehicles}
        fitKey={fitKey}
        fitPadBottom={canPlay ? 64 : 0}
        style={{ height: "min(60vh, 560px)", minHeight: 320 }}
      />
      {canPlay && (
        <div
          className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2 shadow-md"
          style={{
            background: "rgb(var(--surface))",
            borderColor: "var(--dt-border)",
          }}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white"
              aria-label={playing ? "Tạm dừng" : "Phát hành trình"}
              title={playing ? "Tạm dừng" : "Phát hành trình"}
            >
              {playing ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 translate-x-px" />
              )}
            </button>
            <button
              type="button"
              onClick={() => seek(start)}
              className="dt-icon-btn rounded-full p-2"
              aria-label="Phát lại từ đầu"
              title="Phát lại từ đầu"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
          <input
            type="range"
            min={start}
            max={end}
            step={1000}
            value={t ?? start}
            onChange={(e) => seek(Number(e.target.value))}
            className="min-w-[160px] flex-1 accent-[#00B7CC]"
            aria-label="Thời điểm xem lại"
          />
          <div className="flex items-center gap-3 text-[13px]">
            <span className="font-semibold dt-mono tabular-nums">
              {fmtClock(t ?? start)}
            </span>
            {point && motion && (
              <>
                <span className="dt-mono tabular-nums">
                  {Math.round(point.speed)} km/h
                </span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: MOTION[motion].color }}
                  />
                  {MOTION[motion].label}
                </span>
              </>
            )}
          </div>
          <div
            className="dt-seg dt-seg-sm w-fit"
            role="radiogroup"
            aria-label="Tốc độ phát"
          >
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={speed === s}
                data-on={speed === s}
                onClick={() => setSpeed(s)}
              >
                {s}×
              </button>
            ))}
          </div>
          {t != null && (
            <button
              type="button"
              onClick={stop}
              className="dt-icon-btn rounded-full p-2"
              aria-label="Thoát xem lại, hiện toàn bộ đường đã đi"
              title="Thoát xem lại"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
