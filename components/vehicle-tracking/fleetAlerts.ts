import {
  LATE_MIN,
  MOTION,
  REORDER_ALERT_MIN,
  fmtTime,
} from "@/lib/vehicle-tracking/format";
import type {
  DeliveryTripDetail,
  DeliveryTripStop,
  VehiclePosition,
} from "@/lib/types/vehicleTracking";

/**
 * Cảnh báo đang còn hiệu lực của từng xe (thanh "Cần chú ý", huy hiệu thẻ xe, thứ tự đội xe). Tính từ trạng thái
 * chuyến + vị trí hiện tại, kèm sự kiện backend đã ghi (lệch tuyến, tắt máy, dừng lâu, quá 12 giờ chưa xuất kho) —
 * sự kiện chỉ còn tính khi điểm liên quan chưa xong (vd lệch tuyến khi tới điểm đó, điểm đã tới thì thôi).
 * Tự tối ưu lại lộ trình (xe đến sai thứ tự) hiện trong REORDER_ALERT_MIN phút sau khi phát sinh.
 */
export type AlertKind =
  "late" | "offline" | "off_route" | "acc_off" | "dwell" | "reorder" | "stale";

/** Nhỏ hơn = cần chú ý hơn (thứ tự thanh cảnh báo / đội xe) */
const SEVERITY: Record<AlertKind, number> = {
  late: 0,
  offline: 1,
  off_route: 2,
  acc_off: 3,
  dwell: 4,
  reorder: 5,
  stale: 6,
};

export interface FleetAlert {
  key: string;
  vehicleId: number;
  plate: string;
  kind: AlertKind;
  /** Chữ ngắn trên huy hiệu thẻ xe, vd "Trễ 22'" */
  badge: string;
  /** Câu đầy đủ trên thanh cảnh báo (chưa có biển số), vd "Trễ 22' tới Nhà xe Thịnh Phát" */
  detail: string;
  /** Điểm dừng liên quan (bấm → mở thẻ điểm trên bản đồ) */
  stopId: number | null;
  /** Số phút (trễ / mất tín hiệu / dừng) — xếp cái lâu hơn lên trước */
  minutes: number;
  tone: "err" | "warn";
}

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

/** "29D - 233.19" → "233.19" (nhãn ngắn ở dải icon / thẻ điểm) */
export const shortPlate = (plate: string) =>
  plate.split("-").pop()?.trim() || plate;

const routeDone = (s: DeliveryTripStop) =>
  !!s.deliveredAt || s.status === "departed" || s.status === "skipped";

/** Điểm khách / chành kế tiếp chưa xong theo thứ tự tối ưu (bỏ điểm có cờ) */
function nextStop(trip: DeliveryTripDetail) {
  return [...trip.stops]
    .sort((a, b) => a.seq - b.seq)
    .find(
      (s) =>
        (s.kind === "customer" || s.kind === "carrier") &&
        !s.flag &&
        !routeDone(s),
    );
}

export function vehicleAlerts(
  p: VehiclePosition,
  trip: DeliveryTripDetail | undefined,
  now: number,
): FleetAlert[] {
  if (!trip) return [];
  const out: FleetAlert[] = [];
  const add = (
    kind: AlertKind,
    badge: string,
    detail: string,
    stopId: number | null = null,
    minutes = 0,
  ) =>
    out.push({
      key: `${p.vehicleId}:${kind}:${stopId ?? ""}`,
      vehicleId: p.vehicleId,
      plate: p.plate,
      kind,
      badge,
      detail,
      stopId,
      minutes,
      tone:
        kind === "dwell" || kind === "stale" || kind === "reorder"
          ? "warn"
          : "err",
    });
  const hasEvent = (type: string, stopId?: number) =>
    (trip.events ?? []).some(
      (e) => e.type === type && (stopId === undefined || e.stopId === stopId),
    );

  if (trip.status === "planned") {
    if (hasEvent("STALE_PLAN"))
      add(
        "stale",
        "Quá 12 giờ chưa xuất kho",
        `Chưa rời kho, đi dự kiến ${fmtTime(trip.plannedDepartAt)}`,
        null,
        minutesSince(trip.plannedDepartAt, now),
      );
    return out;
  }
  if (trip.status !== "running") return out;

  if (p.motion === "offline") {
    const m = minutesSince(p.heartTime ?? p.gpsTime, now);
    add("offline", `Mất GPS ${m}'`, `Mất tín hiệu GPS ${m} phút`, null, m);
  }
  const target = nextStop(trip);
  if (target && target.status === "pending") {
    if (
      target.plannedArriveAt &&
      now - new Date(target.plannedArriveAt).getTime() > LATE_MIN * 60_000
    ) {
      const m = minutesSince(target.plannedArriveAt, now);
      add("late", `Trễ ${m}'`, `Trễ ${m}' tới ${target.name}`, target.id, m);
    }
    if (hasEvent("OFF_ROUTE", target.id))
      add(
        "off_route",
        "Lệch tuyến",
        `Lệch tuyến khi tới ${target.name}`,
        target.id,
      );
    if (p.motion === "acc_off" && hasEvent("ACC_OFF", target.id))
      add(
        "acc_off",
        "Tắt máy dọc đường",
        `${MOTION.acc_off.label} trên đường tới ${target.name}`,
        target.id,
      );
  }
  // Lần tự tối ưu lại gần nhất (xe đến sai thứ tự) còn trong REORDER_ALERT_MIN phút
  const reorder = (trip.events ?? [])
    .filter((e) => e.type === "ROUTE_REORDERED")
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  if (reorder) {
    const m = minutesSince(reorder.at, now);
    if (m <= REORDER_ALERT_MIN) {
      const d = reorder.detail ?? {};
      const actual = String(d.actualStopName ?? "điểm khác");
      const expected = d.expectedStopName ? String(d.expectedStopName) : null;
      add(
        "reorder",
        "Đổi lộ trình",
        d.reason === "off_leg"
          ? `Đi hướng khác${expected ? ` thay vì tới ${expected}` : ""} — đã tối ưu lại lộ trình`
          : `Đến ${actual}${expected ? ` trước ${expected}` : ""} — đã tối ưu lại lộ trình`,
        reorder.stopId,
        m,
      );
    }
  }
  for (const s of trip.stops) {
    if (
      s.status === "arrived" &&
      s.actualArriveAt &&
      hasEvent("DWELL_TOO_LONG", s.id)
    ) {
      const m = minutesSince(s.actualArriveAt, now);
      add("dwell", `Dừng lâu ${m}'`, `Dừng ${m}' tại ${s.name}`, s.id, m);
    }
  }
  return out.sort(compareAlerts);
}

export const compareAlerts = (a: FleetAlert, b: FleetAlert) =>
  SEVERITY[a.kind] - SEVERITY[b.kind] || b.minutes - a.minutes;

/**
 * Thứ hạng xe trong đội xe (nhỏ → lên trên): có cảnh báo (theo mức nặng, lâu hơn trước) → đang chạy chuyến →
 * chờ xuất kho → không có chuyến
 */
export function fleetRank(
  alerts: FleetAlert[],
  trip: DeliveryTripDetail | undefined,
): [number, number] {
  if (alerts.length) return [SEVERITY[alerts[0].kind], -alerts[0].minutes];
  if (trip?.status === "running") return [10, 0];
  if (trip?.status === "planned") return [11, 0];
  return [12, 0];
}
