import type {
  DeliveryTripStop,
  PlanStatus,
  StopKind,
  TripStatus,
  VehicleMotion,
} from "@/lib/types/vehicleTracking";
import { formatCurrency } from "@/lib/utils";

/** Định dạng hiển thị module Tracking: giờ VN, km 1 chữ số, phút. */
const TZ = "Asia/Ho_Chi_Minh";

/** Tiền VNĐ: "30,000đ" (định dạng số chung của app) */
export const fmtVnd = (v: number) => `${formatCurrency(v)}đ`;

/** Phí vào chành dự kiến của chuyến; chành chưa có biểu phí cho loại xe → ghi chú số chành thiếu */
export function entryFeeText(fee: number, missing: number) {
  if (!missing) return fmtVnd(fee);
  const note = `${missing} chành chưa có phí`;
  return fee ? `${fmtVnd(fee)} (+ ${note})` : note;
}

/** Ngày hôm nay theo giờ VN (YYYY-MM-DD) */
export const todayVN = () =>
  new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);

export const fmtTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: TZ,
      })
    : "—";

export const fmtDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: TZ,
      })
    : "—";

export const fmtKm = (m: number | null | undefined) =>
  m == null
    ? "—"
    : `${(m / 1000).toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;

export const fmtMinutes = (s: number | null | undefined) =>
  s == null ? "—" : `${Math.round(s / 60)} phút`;

/** Số phút b − a (null nếu thiếu) */
export const diffMin = (
  a: string | null | undefined,
  b: string | null | undefined,
) =>
  a && b
    ? Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60_000)
    : null;

/** "Vừa xong" / "5 phút trước" / "2 giờ trước" */
export function ago(iso: string | null | undefined, now: number) {
  if (!iso) return "—";
  const mins = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "Vừa xong";
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

export const lateText = (min: number) =>
  min > 0 ? `trễ ${min}'` : min < 0 ? `sớm ${-min}'` : "đúng giờ";

export const MOTION: Record<VehicleMotion, { label: string; color: string }> = {
  moving: { label: "Đang chạy", color: "#16a34a" },
  stopped: { label: "Đang dừng", color: "#d97706" },
  acc_off: { label: "Tắt máy", color: "#64748b" },
  offline: { label: "Mất tín hiệu", color: "#9ca3af" },
};

export const TRIP_STATUS: Record<TripStatus, { label: string; tone: Tone }> = {
  planned: { label: "Chờ chạy", tone: "info" },
  running: { label: "Đang chạy", tone: "ok" },
  done: { label: "Đã xong", tone: "muted" },
  cancelled: { label: "Đã huỷ", tone: "muted" },
};

export const PLAN_STATUS: Record<PlanStatus, { label: string; tone: Tone }> = {
  pending: { label: "Đang lập kế hoạch", tone: "info" },
  ok: { label: "Đã tối ưu", tone: "ok" },
  partial: { label: "Thiếu điểm", tone: "warn" },
  failed: { label: "Lỗi lập kế hoạch", tone: "err" },
};

export const STOP_KIND: Record<StopKind, string> = {
  depot_out: "Kho (xuất)",
  customer: "Khách",
  carrier: "Chành",
  depot_in: "Kho (về)",
};

export const EVENT_LABEL: Record<string, string> = {
  DEPARTED_DEPOT: "Rời kho",
  ARRIVED: "Tới điểm",
  DEPARTED: "Rời điểm",
  DELIVERED: "Đã báo giao",
  DELAY_10: "Trễ 10 phút",
  DELAY_20: "Trễ 20 phút",
  DELAY_30: "Trễ 30 phút",
  EARLY: "Tới sớm",
  OFF_ROUTE: "Lệch tuyến",
  DWELL_TOO_LONG: "Dừng quá lâu",
  ACC_OFF: "Tắt máy",
  OFFLINE: "Mất tín hiệu",
  TRIP_DONE: "Về kho, xong chuyến",
  STALE_PLAN: "Quá 12 giờ chưa rời kho",
  ROUTE_REORDERED: "Tự tối ưu lại lộ trình",
};
/** Sự kiện cần chú ý (toast cảnh báo, chấm đỏ ở timeline) */
export const ALERT_EVENTS = new Set([
  "DELAY_10",
  "DELAY_20",
  "DELAY_30",
  "OFF_ROUTE",
  "OFFLINE",
  "DWELL_TOO_LONG",
  "STALE_PLAN",
  "ROUTE_REORDERED",
]);
/** Cảnh báo "đổi lộ trình" còn hiện trên thanh Cần chú ý trong khoảng này sau khi phát sinh (phút) */
export const REORDER_ALERT_MIN = 30;
export const eventLabel = (type: string) => EVENT_LABEL[type] ?? type;

export type Tone = "ok" | "warn" | "err" | "info" | "muted";
/** Màu chip / marker theo tone (xanh đúng giờ, vàng sắp tới, đỏ trễ, xám bỏ qua) */
export const TONE_COLOR: Record<Tone, string> = {
  ok: "#16a34a",
  warn: "#d97706",
  err: "#dc2626",
  info: "#00B7CC",
  muted: "#9ca3af",
};

/** Ngưỡng coi là trễ (phút) — khớp DELAY_THRESHOLDS_MIN[0] ở backend */
export const LATE_MIN = 10;

/** Trạng thái hiển thị của 1 điểm dừng. Trễ chỉ tính khi chuyến đang chạy (khớp backend) */
export function stopState(
  stop: DeliveryTripStop,
  now: number,
  tripStatus?: string,
): { label: string; tone: Tone } {
  if (stop.status === "skipped") return { label: "Bỏ qua", tone: "muted" };
  if (stop.flag === "no_carrier")
    return { label: "Chưa gắn chành", tone: "err" };
  if (stop.flag === "no_coords") return { label: "Thiếu toạ độ", tone: "err" };
  // Kho xuất: chỉ quan tâm đã rời kho chưa
  if (stop.kind === "depot_out")
    return stop.actualDepartAt || stop.status === "departed"
      ? { label: "Đã xuất kho", tone: "ok" }
      : { label: "Chờ xuất phát", tone: "info" };
  if (stop.actualArriveAt) {
    const late = diffMin(stop.plannedArriveAt, stop.actualArriveAt);
    const base = stop.deliveredAt
      ? "Đã giao"
      : stop.status === "departed"
        ? "Đã rời"
        : "Đã tới";
    if (late != null && late > LATE_MIN)
      return { label: `${base} · trễ ${late}'`, tone: "err" };
    return { label: base, tone: "ok" };
  }
  if (stop.deliveredAt) return { label: "Đã giao", tone: "ok" };
  if (stop.status === "arrived" || stop.status === "departed")
    return {
      label: stop.status === "departed" ? "Đã rời" : "Đã tới",
      tone: "ok",
    };
  if (tripStatus && tripStatus !== "running")
    return { label: "Chờ chạy", tone: "info" };
  if (stop.plannedArriveAt) {
    const late = Math.round(
      (now - new Date(stop.plannedArriveAt).getTime()) / 60_000,
    );
    if (late > LATE_MIN) return { label: `Trễ ${late}'`, tone: "err" };
  }
  return { label: "Sắp tới", tone: "warn" };
}

const TONE_CLASS: Record<Tone, string> = {
  ok: "ok",
  warn: "warn",
  err: "err",
  info: "info",
  muted: "muted",
};
/** Class `dt-st` theo tone (muted: style xám ở tracking.css) */
export const toneClass = (tone: Tone) => `dt-st ${TONE_CLASS[tone]}`;
