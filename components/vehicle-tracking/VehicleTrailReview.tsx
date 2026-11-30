"use client";

import { useMemo, useRef, useState } from "react";
import { LeadCard } from "@/components/reports/lead/leadUi";
import { DatePickerInput } from "@/components/ui/DatePickerInput";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { usePositions, useTrail } from "@/lib/hooks/useVehicleTracking";
import { vehicleText } from "@/lib/internal-finance/vehicle-constants";
import { pathLengthM } from "@/lib/vehicle-tracking/polyline";
import { MOTION, fmtKm, fmtTime, todayVN } from "@/lib/vehicle-tracking/format";
import type { GpsTrailPoint } from "@/lib/types/vehicleTracking";
import type { LatLng, MapStop } from "./TrackingMap";
import {
  TrailPlayback,
  motionOf,
  type PlaybackControls,
} from "./TrailPlayback";
import { Empty, ErrorNote, useNow } from "./ui";

/** Dừng liên tục ≥ ngần này phút mới tính là 1 lần dừng đỗ */
const PARK_MIN = 5;
/** 2 điểm GPS cách nhau quá ngần này phút → coi là mất tín hiệu, không cộng vào giờ chạy */
const GAP_MIN = 10;
/** Backend trả tối đa ngần này điểm / lần (TRAIL_MAX_POINTS) */
const TRAIL_MAX = 5_000;

const ms = (p: GpsTrailPoint) => new Date(p.gpsTime).getTime();
/** Giờ VN của ngày `date` (HH:mm) → ISO */
const vnIso = (date: string, hm: string, sec = "00") =>
  new Date(`${date}T${hm}:${sec}+07:00`).toISOString();

type Parking = {
  from: string;
  to: string;
  min: number;
  accOff: boolean;
  lat: number;
  lng: number;
};

/** Các lần dừng đỗ ≥ PARK_MIN phút: chuỗi điểm liên tiếp không chạy, kết thúc ở điểm chạy kế tiếp */
function parkings(trail: GpsTrailPoint[]): Parking[] {
  const out: Parking[] = [];
  let i = 0;
  while (i < trail.length) {
    if (motionOf(trail[i]) === "moving") {
      i++;
      continue;
    }
    let j = i;
    let accOff = motionOf(trail[i]) === "acc_off";
    while (j + 1 < trail.length && motionOf(trail[j + 1]) !== "moving") {
      j++;
      if (motionOf(trail[j]) === "acc_off") accOff = true;
    }
    const end = trail[j + 1] ?? trail[j];
    const min = (ms(end) - ms(trail[i])) / 60_000;
    if (min >= PARK_MIN)
      out.push({
        from: trail[i].gpsTime,
        to: end.gpsTime,
        min: Math.round(min),
        accOff,
        lat: trail[i].lat,
        lng: trail[i].lng,
      });
    i = j + 1;
  }
  return out;
}

/** Tổng phút xe chạy (bỏ khoảng mất tín hiệu > GAP_MIN) */
function movingMin(trail: GpsTrailPoint[]) {
  let total = 0;
  for (let i = 0; i + 1 < trail.length; i++) {
    const d = ms(trail[i + 1]) - ms(trail[i]);
    if (motionOf(trail[i]) === "moving" && d <= GAP_MIN * 60_000) total += d;
  }
  return Math.round(total / 60_000);
}

const fmtDur = (min: number) =>
  min >= 60 ? `${Math.floor(min / 60)} giờ ${min % 60} phút` : `${min} phút`;

/** Xem lại theo xe + khoảng thời gian (không cần chuyến): phát lại hành trình GPS, các lần dừng đỗ */
export function VehicleTrailReview({ branchId }: { branchId: number | null }) {
  const positions = usePositions(branchId);
  const [vehicleId, setVehicleId] = useState<number | null>(null);
  const [date, setDate] = useState(todayVN);
  const [fromHm, setFromHm] = useState("00:00");
  const [toHm, setToHm] = useState("23:59");
  const now = useNow(60_000);
  const playback = useRef<PlaybackControls>(null);
  const mapBox = useRef<HTMLDivElement>(null);
  // Bấm giờ ở bảng dừng đỗ → tua tới đó, cuộn bản đồ vào tầm nhìn
  const seekTo = (iso: string) => {
    playback.current?.seekTo(new Date(iso).getTime());
    mapBox.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const vehicles = useMemo(
    () =>
      [...(positions.data ?? [])].sort((a, b) =>
        a.plate.localeCompare(b.plate),
      ),
    [positions.data],
  );
  const vehicle = vehicles.find((v) => v.vehicleId === vehicleId) ?? null;

  const from = vnIso(date, fromHm);
  // Hôm nay: chặn ở phút hiện tại (+1) để không xin dữ liệu tương lai
  const minute = Math.floor(now / 60_000) * 60_000;
  const toRaw = vnIso(date, toHm, "59");
  const to =
    new Date(toRaw).getTime() > minute + 60_000
      ? new Date(minute + 60_000).toISOString()
      : toRaw;
  const rangeOk = from < to;
  const trail = useTrail(vehicleId && rangeOk ? { vehicleId, from, to } : null);
  const points = useMemo(() => trail.data ?? [], [trail.data]);

  const stats = useMemo(() => {
    const pts: LatLng[] = points.map((p) => [p.lat, p.lng]);
    const parks = parkings(points);
    return {
      distanceM: pts.length > 1 ? pathLengthM(pts) : 0,
      moving: movingMin(points),
      parks,
    };
  }, [points]);
  const stops = useMemo<MapStop[]>(
    () =>
      stats.parks.map((p, i) => ({
        id: i + 1,
        lat: p.lat,
        lng: p.lng,
        text: String(i + 1),
        color: p.accOff ? MOTION.acc_off.color : MOTION.stopped.color,
        title: `Dừng ${i + 1}: ${fmtTime(p.from)}–${fmtTime(p.to)} (${fmtDur(p.min)})`,
        name: `Dừng ${fmtDur(p.min)}`,
        note: `${fmtTime(p.from)}–${fmtTime(p.to)}`,
      })),
    [stats.parks],
  );

  const rangeKey = `${vehicleId}-${from}-${to}`;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full max-w-xs">
          <SearchableSelect
            size="sm"
            value={vehicleId ? String(vehicleId) : ""}
            onChange={(v) => setVehicleId(Number(v) || null)}
            disabled={!vehicles.length}
            placeholder={
              positions.isLoading
                ? "Đang tải…"
                : vehicles.length
                  ? "Chọn xe"
                  : "Chưa có xe gắn GPS"
            }
            searchPlaceholder="Tìm biển số, tài xế…"
            options={vehicles.map((v) => ({
              value: String(v.vehicleId),
              label: `${vehicleText(v)}${v.driverName ? ` · ${v.driverName}` : ""}`,
            }))}
          />
        </div>
        <DatePickerInput
          className="dt-input dt-input-sm w-36 flex items-center justify-between text-left"
          value={date}
          onChange={(v) => v && setDate(v)}
          placeholder="Ngày"
        />
        <label className="inline-flex items-center gap-1.5 text-[13px]">
          Từ
          <input
            type="time"
            value={fromHm}
            onChange={(e) => e.target.value && setFromHm(e.target.value)}
            className="dt-input dt-input-sm w-28"
            aria-label="Giờ bắt đầu"
          />
        </label>
        <label className="inline-flex items-center gap-1.5 text-[13px]">
          đến
          <input
            type="time"
            value={toHm}
            onChange={(e) => e.target.value && setToHm(e.target.value)}
            className="dt-input dt-input-sm w-28"
            aria-label="Giờ kết thúc"
          />
        </label>
        {(fromHm !== "00:00" || toHm !== "23:59") && (
          <button
            type="button"
            className="dt-btn-ghost rounded-lg px-3 py-1.5 text-[13px]"
            onClick={() => {
              setFromHm("00:00");
              setToHm("23:59");
            }}
          >
            Cả ngày
          </button>
        )}
      </div>
      {positions.error && (
        <ErrorNote error={positions.error} what="danh sách xe" />
      )}
      {!rangeOk && (
        <p className="text-[13px] text-red-600">
          Giờ bắt đầu phải trước giờ kết thúc (và không ở tương lai).
        </p>
      )}
      {trail.error && <ErrorNote error={trail.error} what="hành trình" />}

      {!vehicle ? (
        <section className="dt-panel">
          <Empty
            text="Chọn xe, ngày và khoảng giờ để phát lại hành trình GPS."
            className="py-16"
          />
        </section>
      ) : trail.isLoading ? (
        <div className="dt-sk h-[480px] rounded-xl" />
      ) : points.length < 2 ? (
        <section className="dt-panel">
          <Empty
            text={`Không có dữ liệu GPS của ${vehicle.plate} trong khoảng ${fromHm}–${toHm} ngày ${date.split("-").reverse().join("/")}.`}
            className="py-16"
          />
        </section>
      ) : (
        <>
          <section className="dt-panel p-4">
            <div className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              <Stat label="Quãng đường (GPS)" value={fmtKm(stats.distanceM)} />
              <Stat label="Thời gian chạy" value={fmtDur(stats.moving)} />
              <Stat
                label={`Dừng đỗ ≥ ${PARK_MIN} phút`}
                value={`${stats.parks.length} lần · ${fmtDur(stats.parks.reduce((a, p) => a + p.min, 0))}`}
              />
              <Stat
                label="Dữ liệu GPS"
                value={`${fmtTime(points[0].gpsTime)}–${fmtTime(points[points.length - 1].gpsTime)} · ${points.length} điểm`}
              />
            </div>
            {points.length >= TRAIL_MAX && (
              <p className="mt-2 text-[12px] text-amber-700">
                Khoảng giờ có hơn {TRAIL_MAX.toLocaleString("vi-VN")} điểm GPS —
                chỉ hiện {TRAIL_MAX.toLocaleString("vi-VN")} điểm đầu. Thu hẹp
                khoảng giờ để xem phần sau.
              </p>
            )}
          </section>

          <div ref={mapBox} className="scroll-mt-4">
            <TrailPlayback
              key={rangeKey}
              controlsRef={playback}
              vehicle={{
                id: vehicle.vehicleId,
                plate: vehicle.plate,
                vehicleType: vehicle.vehicleType,
                color: vehicle.color,
              }}
              trail={points}
              stops={stops}
              plan={null}
              fitKey={`veh-${rangeKey}-${trail.isSuccess}`}
            />
          </div>

          {stats.parks.length > 0 && (
            <LeadCard
              title="Các lần dừng đỗ"
              subtitle={`Dừng liên tục từ ${PARK_MIN} phút; số thứ tự khớp marker trên bản đồ. Bấm giờ để tua tới lúc đó.`}
            >
              <div className="overflow-x-auto">
                <table className="vt-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Từ</th>
                      <th>Đến</th>
                      <th>Thời lượng</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.parks.map((p, i) => {
                      const m = MOTION[p.accOff ? "acc_off" : "stopped"];
                      return (
                        <tr key={p.from}>
                          <td className="font-semibold dt-mono">{i + 1}</td>
                          <td>
                            <SeekTime iso={p.from} onSeek={seekTo} />
                          </td>
                          <td>
                            <SeekTime iso={p.to} onSeek={seekTo} />
                          </td>
                          <td className="dt-mono">{fmtDur(p.min)}</td>
                          <td>
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ background: m.color }}
                              />
                              {m.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </LeadCard>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[12px]" style={{ color: "var(--dt-text-muted)" }}>
        {label}
      </div>
      <div className="font-semibold dt-mono">{value}</div>
    </div>
  );
}

/** Giờ bấm được: tua trình phát lại tới thời điểm đó */
function SeekTime({
  iso,
  onSeek,
}: {
  iso: string;
  onSeek: (iso: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSeek(iso)}
      className="dt-mono -mx-1 rounded px-1 text-brand underline decoration-dotted underline-offset-2 hover:bg-[rgba(0,183,204,0.1)]"
      title={`Tua tới ${fmtTime(iso)}`}
      aria-label={`Tua hành trình tới ${fmtTime(iso)}`}
    >
      {fmtTime(iso)}
    </button>
  );
}
