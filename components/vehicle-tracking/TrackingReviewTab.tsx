"use client";

import { useMemo, useState } from "react";
import { LeadCard } from "@/components/reports/lead/leadUi";
import { DatePickerInput } from "@/components/ui/DatePickerInput";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import {
  useDeliveryTrip,
  useDeliveryTrips,
  useTrail,
} from "@/lib/hooks/useVehicleTracking";
import { vehicleText } from "@/lib/internal-finance/vehicle-constants";
import { pathLengthM } from "@/lib/vehicle-tracking/polyline";
import {
  LATE_MIN,
  STOP_KIND,
  TRIP_STATUS,
  diffMin,
  fmtKm,
  fmtMinutes,
  fmtTime,
  lateText,
  stopState,
  todayVN,
} from "@/lib/vehicle-tracking/format";
import type { DeliveryTripDetail } from "@/lib/types/vehicleTracking";
import type { LatLng } from "./TrackingMap";
import { TrailPlayback } from "./TrailPlayback";
import { VehicleTrailReview } from "./VehicleTrailReview";
import { isDepot, planLine, tripStops } from "./tripMapData";
import { Chip, Empty, ErrorNote, useNow } from "./ui";

type ReviewMode = "trip" | "vehicle";
const MODES: { value: ReviewMode; label: string }[] = [
  { value: "trip", label: "Theo chuyến" },
  { value: "vehicle", label: "Theo xe / thời gian" },
];

/**
 * Tab "Xem lại": theo chuyến (so kế hoạch với thực tế) hoặc theo xe + khoảng thời gian (phát lại hành trình GPS,
 * không cần chuyến).
 */
export function TrackingReviewTab({ branchId }: { branchId: number | null }) {
  const [mode, setMode] = useState<ReviewMode>("trip");
  return (
    <div className="space-y-3">
      <div
        className="dt-seg dt-seg-sm w-fit"
        role="radiogroup"
        aria-label="Kiểu xem lại"
      >
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={mode === m.value}
            data-on={mode === m.value}
            onClick={() => setMode(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>
      {mode === "trip" ? (
        <TripReview branchId={branchId} />
      ) : (
        <VehicleTrailReview branchId={branchId} />
      )}
    </div>
  );
}

/** Xem lại theo chuyến: ETA vs giờ tới thật, đường kế hoạch vs đường đã đi */
function TripReview({ branchId }: { branchId: number | null }) {
  const [date, setDate] = useState(todayVN);
  const [tripId, setTripId] = useState<number | null>(null);
  const trips = useDeliveryTrips({ branchId: branchId ?? undefined, date });
  // Chỉ chuyến đã rời kho (có giờ đi thật)
  const ran = useMemo(
    () => (trips.data ?? []).filter((t) => t.actualDepartAt),
    [trips.data],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <DatePickerInput
          className="dt-input dt-input-sm w-36 flex items-center justify-between text-left"
          value={date}
          onChange={(v) => {
            if (!v) return;
            setDate(v);
            setTripId(null);
          }}
          placeholder="Ngày"
        />
        {trips.error ? null : (
          <div className="w-full max-w-md">
            <SearchableSelect
              size="sm"
              value={tripId ? String(tripId) : ""}
              onChange={(v) => setTripId(Number(v) || null)}
              disabled={!ran.length}
              placeholder={
                trips.isLoading
                  ? "Đang tải…"
                  : ran.length
                    ? "Chọn chuyến đã chạy"
                    : "Không có chuyến đã chạy"
              }
              searchPlaceholder="Tìm mã loading, biển số…"
              options={ran.map((t) => ({
                value: String(t.id),
                label: `${t.packingLoadingCode} · ${vehicleText(t.vehicle)} · đi ${fmtTime(t.actualDepartAt)} · ${TRIP_STATUS[t.status].label}`,
              }))}
            />
          </div>
        )}
      </div>
      {trips.error && <ErrorNote error={trips.error} what="danh sách chuyến" />}
      {tripId ? (
        <ReviewDetail tripId={tripId} />
      ) : (
        <section className="dt-panel">
          <Empty
            text="Chọn ngày và chuyến đã chạy để so kế hoạch với thực tế."
            className="py-16"
          />
        </section>
      )}
    </div>
  );
}

function ReviewDetail({ tripId }: { tripId: number }) {
  const q = useDeliveryTrip(tripId);
  const now = useNow(60_000);
  const trip = q.data;
  const minute = Math.floor(now / 60_000) * 60_000;
  const trail = useTrail(
    trip?.actualDepartAt
      ? {
          vehicleId: trip.vehicle.id,
          from: trip.actualDepartAt,
          to: trip.actualReturnAt ?? new Date(minute + 60_000).toISOString(),
        }
      : null,
  );
  const actualPts = useMemo<LatLng[]>(
    () => (trail.data ?? []).map((t) => [t.lat, t.lng]),
    [trail.data],
  );
  const plan = useMemo(() => (trip ? planLine(trip) : null), [trip]);
  const stops = useMemo(
    () => (trip ? tripStops(trip, now, null) : []),
    [trip, now],
  );

  if (q.error) return <ErrorNote error={q.error} what="chi tiết chuyến" />;
  if (q.isLoading || !trip)
    return <div className="dt-sk h-[480px] rounded-xl" />;

  const summary = reviewSummary(trip);
  const actualM = actualPts.length > 1 ? pathLengthM(actualPts) : null;
  const actualS = diffMin(trip.actualDepartAt, trip.actualReturnAt);

  return (
    <div className="space-y-3">
      <section className="dt-panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[16px] font-semibold dt-mono">
            {trip.packingLoadingCode}
          </h3>
          <Chip tone={TRIP_STATUS[trip.status].tone}>
            {TRIP_STATUS[trip.status].label}
          </Chip>
          <span
            className="text-[13px]"
            style={{ color: "var(--dt-text-secondary)" }}
          >
            {vehicleText(trip.vehicle)} · {trip.driverName || "Chưa gán tài xế"}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
          <Stat
            label="Kế hoạch"
            value={`${fmtKm(trip.plannedDistanceM)} · ${fmtMinutes(trip.plannedDurationS)}`}
          />
          <Stat
            label="Thực tế (GPS)"
            value={`${actualM != null ? fmtKm(actualM) : trail.isLoading ? "…" : "—"} · ${actualS != null ? `${actualS} phút` : "đang chạy"}`}
          />
          <Stat
            label="Đúng giờ / trễ"
            value={`${summary.onTime} / ${summary.late} điểm`}
            warn={summary.late > 0}
          />
          <Stat
            label="Lệch TB / lớn nhất"
            value={
              summary.avg == null ? "—" : `${summary.avg}' / ${summary.max}'`
            }
            warn={(summary.max ?? 0) > LATE_MIN}
          />
        </div>
        <div
          className="mt-2 flex flex-wrap gap-4 text-[12px]"
          style={{ color: "var(--dt-text-muted)" }}
        >
          <Legend color="#00B7CC" dashed text="Đường kế hoạch" />
          <Legend
            color="#f97316"
            text={`Đường đã đi${trail.data ? ` (${trail.data.length} điểm GPS)` : ""}`}
          />
        </div>
      </section>
      {trail.error && <ErrorNote error={trail.error} what="đường đã đi" />}

      <TrailPlayback
        key={trip.id}
        vehicle={trip.vehicle}
        trail={trail.data ?? []}
        stops={stops}
        plan={plan}
        fitKey={`review-${trip.id}-${trail.isSuccess}`}
      />

      <LeadCard
        title="Kế hoạch vs thực tế từng điểm"
        subtitle="Lệch = giờ tới thật − ETA (dương là trễ)."
      >
        <div className="overflow-x-auto">
          <table className="vt-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Điểm</th>
                <th>ETA tới</th>
                <th>Tới thật</th>
                <th>Lệch</th>
                <th>Rời: dự kiến / thật</th>
                <th>Giao</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {[...trip.stops]
                .sort((a, b) => a.seq - b.seq)
                .map((s) => {
                  const late = diffMin(s.plannedArriveAt, s.actualArriveAt);
                  const st = stopState(s, now, trip.status);
                  return (
                    <tr
                      key={s.id}
                      style={{ opacity: s.status === "skipped" ? 0.6 : 1 }}
                    >
                      <td className="font-semibold dt-mono">
                        {isDepot(s) ? "K" : s.seq}
                      </td>
                      <td className="min-w-[200px]">
                        <span
                          className="mr-1.5 text-[11px] font-medium uppercase"
                          style={{ color: "var(--dt-text-muted)" }}
                        >
                          {STOP_KIND[s.kind]}
                        </span>
                        <span className="font-medium">{s.name}</span>
                      </td>
                      <td className="dt-mono">{fmtTime(s.plannedArriveAt)}</td>
                      <td className="dt-mono">{fmtTime(s.actualArriveAt)}</td>
                      <td
                        className={`whitespace-nowrap dt-mono ${late != null && late > LATE_MIN ? "font-semibold text-red-600" : late != null && late < -LATE_MIN ? "text-amber-700" : ""}`}
                      >
                        {late == null ? "—" : lateText(late)}
                      </td>
                      <td className="whitespace-nowrap dt-mono">
                        {fmtTime(s.plannedDepartAt)} /{" "}
                        {fmtTime(s.actualDepartAt)}
                      </td>
                      <td className="dt-mono">{fmtTime(s.deliveredAt)}</td>
                      <td>
                        <Chip tone={st.tone}>{st.label}</Chip>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </LeadCard>
    </div>
  );
}

/** Đếm điểm (khách/chành đã tới) đúng giờ / trễ, lệch trung bình & lớn nhất (phút) */
function reviewSummary(trip: DeliveryTripDetail) {
  const deltas = trip.stops
    .filter((s) => !isDepot(s))
    .map((s) => diffMin(s.plannedArriveAt, s.actualArriveAt))
    .filter((d): d is number => d != null);
  const late = deltas.filter((d) => d > LATE_MIN).length;
  return {
    onTime: deltas.length - late,
    late,
    avg: deltas.length
      ? Math.round(deltas.reduce((a, b) => a + b, 0) / deltas.length)
      : null,
    max: deltas.length ? Math.max(...deltas) : null,
  };
}

function Stat({
  label,
  value,
  warn,
}: {
  label: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <div>
      <div className="text-[12px]" style={{ color: "var(--dt-text-muted)" }}>
        {label}
      </div>
      <div className={`font-semibold dt-mono ${warn ? "text-red-600" : ""}`}>
        {value}
      </div>
    </div>
  );
}

function Legend({
  color,
  text,
  dashed,
}: {
  color: string;
  text: string;
  dashed?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block w-6"
        style={{ borderTop: `3px ${dashed ? "dashed" : "solid"} ${color}` }}
      />
      {text}
    </span>
  );
}
