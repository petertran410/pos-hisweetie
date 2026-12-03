import { decodePolyline } from "@/lib/vehicle-tracking/polyline";
import {
  LATE_MIN,
  TONE_COLOR,
  fmtTime,
  fmtVnd,
  stopState,
} from "@/lib/vehicle-tracking/format";
import { vehicleMapColor } from "@/lib/vehicle-tracking/vehicle-icons";
import type {
  DeliveryTripDetail,
  DeliveryTripStop,
  TripStepStop,
  VehiclePosition,
} from "@/lib/types/vehicleTracking";
import type { LatLng, MapLine, MapStop, MapStopSlip } from "./TrackAsiaMap";
import { shortPlate } from "./fleetAlerts";

const PAY_LABEL: Record<string, string> = {
  cash: "Tiền mặt",
  transfer: "Chuyển khoản",
};

/** Dòng báo đơn giao hàng trên thẻ điểm: mã · giờ · số kiện · thu tiền mặt; rê chuột → chi tiết */
export function stopSlips(s: DeliveryTripStop): MapStopSlip[] {
  return (s.packingSlips ?? []).map((b) => {
    const cash = b.paymentMethod === "cash" && b.cashAmount > 0;
    return {
      code: b.code,
      href: `/don-hang/bao-don?Code=${encodeURIComponent(b.code)}`,
      time: fmtTime(b.createdAt),
      text: [
        `${b.numberOfPackages} kiện`,
        cash ? `TM ${fmtVnd(b.cashAmount)}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      title: [
        `Báo đơn ${b.code} — ${fmtTime(b.createdAt)}${b.creatorName ? ` · ${b.creatorName}` : ""}`,
        `Chứng từ: ${b.docs.join(", ")}`,
        `${b.numberOfPackages} kiện · ${PAY_LABEL[b.paymentMethod] ?? b.paymentMethod}${cash ? ` ${fmtVnd(b.cashAmount)}` : ""}`,
        b.imageCount ? `${b.imageCount} ảnh` : "",
        b.note ? `Ghi chú: ${b.note}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  });
}

/**
 * Thẻ dưới điểm dừng: tên khách – ETA – ATA. Kho xuất chỉ tên; bỏ qua → ghi chú. `late`: chuyến đang chạy, chưa
 * tới mà đã quá ETA > LATE_MIN.
 */
export function stopInfo(
  s: TripStepStop,
  tripStatus: string,
  now: number,
): Pick<MapStop, "name" | "eta" | "ata" | "late" | "note"> {
  if (s.kind === "depot_out") return { name: s.name };
  if (s.status === "skipped") return { name: s.name, note: "Bỏ qua" };
  const actual = s.actualArriveAt ?? s.deliveredAt;
  const late =
    !actual &&
    tripStatus === "running" &&
    !!s.plannedArriveAt &&
    now - new Date(s.plannedArriveAt).getTime() > LATE_MIN * 60_000;
  return {
    name: s.name,
    eta: s.plannedArriveAt ? fmtTime(s.plannedArriveAt) : null,
    ata: actual ? fmtTime(actual) : null,
    late,
  };
}

export const isDepot = (s: DeliveryTripStop) =>
  s.kind === "depot_out" || s.kind === "depot_in";
export const hasCoords = (
  s: DeliveryTripStop,
): s is DeliveryTripStop & { lat: number; lng: number } =>
  s.lat != null && s.lng != null;

/** Marker điểm dừng của chuyến: số thứ tự tối ưu, màu theo trạng thái; kho = "K" */
export function tripStops(
  trip: DeliveryTripDetail,
  now: number,
  activeId: number | null,
): MapStop[] {
  const sorted = [...trip.stops]
    .sort((a, b) => a.seq - b.seq)
    .filter(hasCoords);
  // Kho xuất và kho về cùng chỗ → 1 marker "K" ghi giờ xuất / giờ về
  const out = sorted.find((s) => s.kind === "depot_out");
  const back = sorted.find((s) => s.kind === "depot_in");
  const sameDepot =
    !!out &&
    !!back &&
    Math.abs(out.lat - back.lat) < 1e-4 &&
    Math.abs(out.lng - back.lng) < 1e-4;
  return sorted
    .filter((s) => !(sameDepot && s.kind === "depot_out"))
    .map((s) => {
      const st = stopState(s, now, trip.status);
      const info =
        sameDepot && s.kind === "depot_in"
          ? {
              name: s.name,
              note: [
                `Xuất ${fmtTime(out!.actualDepartAt ?? out!.plannedDepartAt)}`,
                `Về ${fmtTime(s.actualArriveAt ?? s.plannedArriveAt)}`,
              ].join(" · "),
            }
          : stopInfo(s, trip.status, now);
      return {
        id: s.id,
        lat: s.lat,
        lng: s.lng,
        text: isDepot(s) ? "K" : String(s.seq),
        depot: isDepot(s),
        color: TONE_COLOR[st.tone],
        title: `${isDepot(s) ? "" : `${s.seq}. `}${s.name} — ${st.label}`,
        active: s.id === activeId,
        ...info,
        ...(isDepot(s) ? {} : { slips: stopSlips(s) }),
      };
    });
}

/** Đường kế hoạch: polyline TrackAsia; chưa có thì nối thẳng các điểm (nét đứt) */
export function planLine(
  trip: DeliveryTripDetail,
  color = "#00B7CC",
): MapLine | null {
  if (trip.routeGeometry) {
    const points = decodePolyline(trip.routeGeometry);
    if (points.length > 1)
      return { id: "plan", points, color, weight: 5, opacity: 0.75 };
  }
  const points: LatLng[] = [...trip.stops]
    .sort((a, b) => a.seq - b.seq)
    .filter((s) => hasCoords(s) && s.status !== "skipped")
    .map((s) => [s.lat!, s.lng!]);
  return points.length > 1
    ? { id: "plan", points, color: "#9ca3af", weight: 3, dashed: true }
    : null;
}

/** Bình phương khoảng cách (xấp xỉ phẳng) — chỉ để so gần / xa */
const dist2 = (a: LatLng, b: LatLng) => {
  const kx = Math.cos((a[0] * Math.PI) / 180);
  return (a[0] - b[0]) ** 2 + ((a[1] - b[1]) * kx) ** 2;
};

/** Chỉ số điểm polyline gần nhất trong [from, to] */
function nearestIndex(
  points: LatLng[],
  p: LatLng,
  from = 0,
  to = points.length - 1,
) {
  let best = from;
  let bestD = Infinity;
  for (let i = from; i <= to; i++) {
    const d = dist2(points[i], p);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * Tách tuyến theo tiến độ xe: đoạn đã đi (nét liền) và đoạn chưa đi (nét đứt). Chờ chạy → cả tuyến chưa đi;
 * đã xong → cả tuyến đã đi. Đang chạy: bắt vị trí xe vào tuyến trong khoảng [điểm vừa xong, điểm kế tiếp] để
 * không nhảy sang đoạn đường đi lại trùng chỗ.
 */
export function splitByProgress(
  trip: DeliveryTripDetail,
  points: LatLng[],
  vehicle: VehiclePosition | undefined,
): { done: boolean; points: LatLng[] }[] {
  if (trip.status === "done") return [{ done: true, points }];
  if (trip.status !== "running" || !vehicle || points.length < 2)
    return [{ done: false, points }];
  // Chỉ số polyline của từng điểm dừng trên tuyến (tìm tăng dần theo thứ tự)
  const route = [...trip.stops]
    .sort((a, b) => a.seq - b.seq)
    .filter((s) => hasCoords(s) && !s.flag && s.status !== "skipped");
  // Kho xuất = đầu tuyến, kho về = cuối tuyến (tuyến quay về đúng chỗ kho → không tìm "gần nhất" cho kho)
  let from = 0;
  const idx = route.map((s) =>
    s.kind === "depot_out"
      ? 0
      : s.kind === "depot_in"
        ? points.length - 1
        : (from = nearestIndex(points, [s.lat!, s.lng!], from)),
  );
  const isDone = (s: DeliveryTripStop) =>
    s.kind === "depot_out"
      ? !!trip.actualDepartAt
      : !!s.actualArriveAt || !!s.deliveredAt || s.status !== "pending";
  let last = 0;
  route.forEach((s, i) => {
    if (isDone(s)) last = i;
  });
  const lo = idx[last] ?? 0;
  const hi = idx[Math.min(last + 1, idx.length - 1)] ?? points.length - 1;
  const here: LatLng = [vehicle.lat, vehicle.lng];
  const k = nearestIndex(points, here, lo, Math.max(lo, hi));
  // Xe xa tuyến (GPS trễ / đi đường khác) → không nối thẳng tới xe, tách tại điểm gần nhất trên tuyến
  const onRoute = Math.sqrt(dist2(points[k], here)) * 111_320 <= 1_000;
  const done = onRoute
    ? [...points.slice(0, k + 1), here]
    : points.slice(0, k + 1);
  const todo = onRoute ? [here, ...points.slice(k + 1)] : points.slice(k);
  return [
    ...(done.length > 1 ? [{ done: true, points: done }] : []),
    ...(todo.length > 1 ? [{ done: false, points: todo }] : []),
  ];
}

/** Màu điểm đã xong (đã giao / đã rời / bỏ qua) trên bản đồ realtime */
const DONE_STOP_COLOR = "#9ca3af";

/**
 * Bản đồ realtime: tuyến tối ưu (polyline TrackAsia lúc lập chuyến) + điểm dừng của các chuyến đang chạy / chờ chạy,
 * tô cùng màu xe (màu cấu hình, không xám theo trạng thái máy). Điểm đã xong → xám; kho chỉ vẽ 1 lần.
 */
export function tripRoutes(
  trips: DeliveryTripDetail[],
  vehicles: VehiclePosition[],
  now: number,
) {
  const lines: MapLine[] = [];
  const stops: MapStop[] = [];
  const vehicleByStop = new Map<number, number>();
  const depots = new Set<string>();
  for (const trip of trips) {
    const v = vehicles.find((p) => p.vehicleId === trip.vehicle.id);
    const color = vehicleMapColor(trip.vehicle.id, v?.color);
    const line = planLine(trip, color);
    if (line)
      for (const part of splitByProgress(trip, line.points, v))
        lines.push({
          ...line,
          id: `route-${trip.id}-${part.done ? "done" : "todo"}`,
          points: part.points,
          vehicleId: trip.vehicle.id,
          // Đoạn dự kiến (chưa đi): nét đứt mảnh, mờ để không lấn đoạn đã đi / marker
          weight: part.done ? 5 : 3,
          opacity: part.done ? 0.85 : 0.35,
          dashed: !part.done,
        });
    for (const s of [...trip.stops].sort((a, b) => a.seq - b.seq)) {
      if (!hasCoords(s) || s.flag) continue;
      if (isDepot(s)) {
        const key = `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`;
        if (depots.has(key)) continue;
        depots.add(key);
      }
      const done =
        !!s.deliveredAt || s.status === "departed" || s.status === "skipped";
      const st = stopState(s, now, trip.status);
      stops.push({
        id: s.id,
        lat: s.lat,
        lng: s.lng,
        text: isDepot(s) ? "K" : String(s.seq),
        depot: isDepot(s),
        color: isDepot(s) ? "#0d3b42" : done ? DONE_STOP_COLOR : color,
        // Viền màu xe + biển số rút gọn trên thẻ: nhiều chuyến cùng hiện vẫn biết điểm của xe nào (số 1, 2… lặp lại)
        ...(isDepot(s)
          ? {}
          : { ring: color, tag: shortPlate(trip.vehicle.plate) }),
        title: isDepot(s)
          ? s.name
          : `${trip.vehicle.plate} · ${s.seq}. ${s.name} — ${st.label}`,
        ...(isDepot(s)
          ? { name: s.name }
          : { ...stopInfo(s, trip.status, now), slips: stopSlips(s) }),
      });
      vehicleByStop.set(s.id, trip.vehicle.id);
    }
  }
  return { lines, stops, vehicleByStop };
}
