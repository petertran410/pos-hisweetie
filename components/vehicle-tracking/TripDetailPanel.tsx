"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCheck,
  EyeOff,
  GripVertical,
  MapPinned,
  Pencil,
  RotateCcw,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { LeadCard } from "@/components/reports/lead/leadUi";
import { confirmAction } from "@/lib/chat/confirm";
import { useCan } from "@/lib/hooks/useCan";
import { deliveryTripsApi } from "@/lib/api/vehicleTracking";
import {
  useDeliveryTrip,
  usePositions,
  useTripAction,
  useTripTrails,
} from "@/lib/hooks/useVehicleTracking";
import { CustomTooltip } from "@/components/ui/CustomTooltip";
import { vehicleText } from "@/lib/internal-finance/vehicle-constants";
import {
  ALERT_EVENTS,
  PLAN_STATUS,
  STOP_KIND,
  TRIP_STATUS,
  entryFeeText,
  eventLabel,
  fmtDateTime,
  fmtKm,
  fmtMinutes,
  fmtTime,
  fmtVnd,
  stopState,
} from "@/lib/vehicle-tracking/format";
import type {
  DeliveryTripDetail,
  DeliveryTripStop,
} from "@/lib/types/vehicleTracking";
import { TrackingMap, type MapLine } from "./TrackingMap";
import { toMapVehicle } from "./TrackingMapTab";
import { vehicleMapColor } from "@/lib/vehicle-tracking/vehicle-icons";
import { isDepot, planLine, routeLines, tripStops } from "./tripMapData";
import { Chip, Empty, ErrorNote, useNow } from "./ui";
import { AssignCarrierModal } from "./AssignCarrierModal";
import { TripMapLegend } from "./TripMapLegend";

/** "10.77, 106.70" / "10.77 106.70" → toạ độ hợp lệ hoặc null */
export function parseLatLng(text: string): { lat: number; lng: number } | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

const movable = (s: DeliveryTripStop) =>
  s.kind === "customer" || s.kind === "carrier";

/** Chi tiết chuyến (đặt key=tripId để đổi chuyến là reset nháp): bản đồ, điểm dừng (đổi thứ tự / sửa toạ độ / bỏ qua), timeline sự kiện. */
export function TripDetailPanel({
  tripId,
  branchId,
  canManage,
}: {
  tripId: number;
  branchId: number | null;
  canManage: boolean;
}) {
  const q = useDeliveryTrip(tripId);
  const positions = usePositions(branchId);
  const now = useNow();
  const trip = q.data;
  const [activeStopId, setActiveStopId] = useState<number | null>(null);
  const [draft, setDraft] = useState<number[] | null>(null);
  const [editCoords, setEditCoords] = useState(false);

  const reorder = useTripAction(
    (v: { stopIds: number[] }) => deliveryTripsApi.reorder(tripId, v.stopIds),
    "Đã lưu thứ tự mới, ETA đã tính lại",
  );
  const setLocation = useTripAction(
    (v: { stopId: number; lat: number; lng: number }) =>
      deliveryTripsApi.setLocation(v.stopId, { lat: v.lat, lng: v.lng }),
    "Đã cập nhật toạ độ điểm",
  );
  const skip = useTripAction(
    (v: { stopId: number; skipped: boolean }) =>
      deliveryTripsApi.skip(v.stopId, v.skipped),
    "Đã cập nhật điểm",
  );
  const replan = useTripAction(
    () => deliveryTripsApi.replan(tripId),
    "Đã lập lại kế hoạch",
  );
  const canForceComplete = useCan("vehicle_tracking", "force_complete");
  const forceComplete = useTripAction(
    (v: { note?: string }) => deliveryTripsApi.forceComplete(tripId, v.note),
    "Đã chuyển chuyến sang hoàn thành",
  );
  const assignCarrier = useTripAction(
    (v: { stopId: number; carrierId: number }) =>
      deliveryTripsApi.assignCarrier(v.stopId, v.carrierId),
    "Đã chuyển sang giao chành, tuyến đã tính lại",
  );
  const [carrierStop, setCarrierStop] = useState<DeliveryTripStop | null>(null);

  const editable =
    canManage &&
    !!trip &&
    (trip.status === "planned" || trip.status === "running");
  const sorted = useMemo(
    () => [...(trip?.stops ?? [])].sort((a, b) => a.seq - b.seq),
    [trip],
  );
  // Thứ tự hiển thị: kho xuất → điểm (theo nháp nếu đang sửa) → kho về
  const rows = useMemo(() => {
    if (!draft) return sorted;
    const byId = new Map(sorted.map((s) => [s.id, s]));
    return [
      ...sorted.filter((s) => s.kind === "depot_out"),
      ...draft.map((id) => byId.get(id)!).filter(Boolean),
      ...sorted.filter((s) => s.kind === "depot_in"),
    ];
  }, [sorted, draft]);

  const vehicle = positions.data?.find((p) => p.vehicleId === trip?.vehicle.id);
  const mapStops = useMemo(
    () => (trip ? tripStops(trip, now, activeStopId) : []),
    [trip, now, activeStopId],
  );
  // Đường xe thực đi từ lúc rời kho (chuyến đang chạy)
  const trails = useTripTrails(trip ? [trip] : []);
  const trail = trip ? trails.get(trip.id) : undefined;
  // Tuyến màu xe: đã đi nét liền (đường xe thực đi nếu có vệt GPS), chưa đi nét đứt (như bản đồ realtime);
  // chưa có polyline → nối thẳng nét đứt xám
  const lines = useMemo<MapLine[]>(() => {
    if (!trip) return [];
    const color = vehicleMapColor(trip.vehicle.id, vehicle?.color);
    const l = planLine(trip, color);
    const style = {
      done: { opacity: 0.85 },
      todo: { opacity: 0.75 },
      actualColor: color,
    };
    if (!trip.routeGeometry)
      return [
        ...routeLines(trip, null, vehicle, trail, style),
        ...(l ? [l] : []),
      ];
    return routeLines(trip, l, vehicle, trail, style);
  }, [trip, vehicle, trail]);
  const mapVehicles = useMemo(
    () =>
      vehicle &&
      trip &&
      (trip.status === "running" || trip.status === "planned")
        ? [toMapVehicle(vehicle, true, false, trip.loadingCreator)]
        : [],
    [vehicle, trip],
  );

  if (q.error) return <ErrorNote error={q.error} what="chi tiết chuyến" />;
  if (q.isLoading || !trip)
    return <div className="dt-sk h-[480px] rounded-xl" />;

  const move = (id: number, to: number) => {
    const ids = draft ?? sorted.filter(movable).map((s) => s.id);
    const from = ids.indexOf(id);
    if (from < 0 || to < 0 || to >= ids.length || from === to) return;
    const next = [...ids];
    next.splice(from, 1);
    next.splice(to, 0, id);
    setDraft(next);
  };
  const draftIndex = (id: number) =>
    (draft ?? sorted.filter(movable).map((s) => s.id)).indexOf(id);

  const onStopDrag = async (stopId: number, lat: number, lng: number) => {
    const s = trip.stops.find((x) => x.id === stopId);
    if (!s) return false;
    if (
      !(await confirmAction(
        `Cập nhật toạ độ "${s.name}" thành ${lat.toFixed(6)}, ${lng.toFixed(6)}?`,
      ))
    )
      return false;
    try {
      await setLocation.mutateAsync({ stopId, lat, lng });
      return true;
    } catch {
      return false;
    }
  };

  const flags = {
    noCarrier: trip.stops.filter((s) => s.flag === "no_carrier").length,
    noCoords: trip.stops.filter((s) => s.flag === "no_coords").length,
    approx: trip.stops.filter((s) => s.geocodeStatus === "approx").length,
  };
  const plan = PLAN_STATUS[trip.planStatus];
  const st = TRIP_STATUS[trip.status];
  const active = trip.status === "planned" || trip.status === "running";
  const busy =
    reorder.isPending ||
    setLocation.isPending ||
    skip.isPending ||
    replan.isPending ||
    forceComplete.isPending ||
    assignCarrier.isPending;

  return (
    <div className="space-y-3">
      <section className="dt-panel p-4 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[16px] font-semibold dt-mono">
                {trip.packingLoadingCode}
              </h3>
              <Chip tone={st.tone}>{st.label}</Chip>
              <Chip tone={plan.tone}>{plan.label}</Chip>
            </div>
            <div
              className="mt-0.5 text-[13px]"
              style={{ color: "var(--dt-text-secondary)" }}
            >
              {vehicleText(trip.vehicle)} ·{" "}
              {trip.driverName || "Chưa gán tài xế"}
              {!trip.vehicle.hasGps && (
                <span className="ml-1 text-amber-700">
                  · xe chưa gắn GPS (không theo dõi được)
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canManage && active && (
              <button
                type="button"
                disabled={busy}
                className="dt-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] disabled:opacity-50"
                onClick={async () => {
                  if (
                    await confirmAction(
                      "Lập lại kế hoạch? Thứ tự tối ưu và ETA sẽ được tính lại từ đầu.",
                    )
                  )
                    replan.mutate(undefined);
                }}
              >
                <RotateCcw
                  className={`h-4 w-4 ${replan.isPending ? "animate-spin" : ""}`}
                />{" "}
                Lập lại kế hoạch
              </button>
            )}
            {canForceComplete && active && (
              <button
                type="button"
                disabled={busy}
                title="Dùng khi hệ thống không tự đóng được chuyến (mất GPS, xe đã về kho…)"
                className="dt-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] text-red-700 disabled:opacity-50"
                onClick={async () => {
                  const r = await Swal.fire({
                    titleText: "Ép hoàn thành chuyến?",
                    text: "Chuyến chuyển sang Hoàn thành, giờ về kho là bây giờ; các điểm chưa tới giữ nguyên. Không hoàn tác được.",
                    icon: "warning",
                    input: "textarea",
                    inputPlaceholder: "Lý do (không bắt buộc)",
                    showCancelButton: true,
                    confirmButtonText: "Hoàn thành chuyến",
                    cancelButtonText: "Hủy bỏ",
                    confirmButtonColor: "#dc2626",
                    cancelButtonColor: "#6b7280",
                    reverseButtons: true,
                  });
                  if (r.isConfirmed)
                    forceComplete.mutate({
                      note: String(r.value ?? "").trim() || undefined,
                    });
                }}
              >
                <CheckCheck className="h-4 w-4" /> Hoàn thành chuyến
              </button>
            )}
          </div>
        </div>
        {trip.planError && (
          <div className="text-[13px] text-red-600">{trip.planError}</div>
        )}
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
          <span>
            Đi dự kiến <b>{fmtTime(trip.plannedDepartAt)}</b>
            {trip.actualDepartAt && (
              <>
                {" "}
                · thực tế <b>{fmtTime(trip.actualDepartAt)}</b>
              </>
            )}
          </span>
          {trip.actualReturnAt && (
            <span>
              Về kho <b>{fmtTime(trip.actualReturnAt)}</b>
            </span>
          )}
          <span>
            Lộ trình <b>{fmtKm(trip.plannedDistanceM)}</b> ·{" "}
            <b>{fmtMinutes(trip.plannedDurationS)}</b>
          </span>
          <span>
            Tiến độ{" "}
            <b>
              {trip.doneCount}/{trip.stopCount}
            </b>{" "}
            điểm
          </span>
          {trip.entryFee != null && (
            <span title="Mỗi lần vào chành tính 1 lần phí theo loại xe (biểu phí ở Chành xe)">
              Phí vào chành dự kiến{" "}
              <b>{entryFeeText(trip.entryFee, trip.entryFeeMissing)}</b>
            </span>
          )}
          {(trip.savingM != null || trip.savingS != null) && (
            <span className="text-emerald-700">
              Tiết kiệm {fmtKm(trip.savingM)} · {fmtMinutes(trip.savingS)} so
              với thứ tự gốc
            </span>
          )}
        </div>
        {(flags.noCarrier > 0 || flags.noCoords > 0 || flags.approx > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {flags.noCarrier > 0 && (
              <Chip
                tone="err"
                title="Hoá đơn chọn giao chành nhưng chành đã bị xoá: không đưa vào tối ưu"
              >
                {flags.noCarrier} điểm chành không còn
              </Chip>
            )}
            {flags.noCoords > 0 && (
              <Chip tone="err">{flags.noCoords} điểm thiếu toạ độ</Chip>
            )}
            {flags.approx > 0 && (
              <Chip
                tone="warn"
                title="Toạ độ lấy theo phường/xã — nên kéo marker sửa lại"
              >
                {flags.approx} toạ độ gần đúng
              </Chip>
            )}
          </div>
        )}
      </section>

      <div className="relative">
        <TrackingMap
          stops={mapStops}
          lines={lines}
          vehicles={mapVehicles}
          animateVehicles
          fitKey={`trip-${trip.id}`}
          draggableStops={editable && editCoords}
          onStopDrag={onStopDrag}
          onStopClick={(id) => {
            setActiveStopId(id);
            document
              .getElementById(`vt-stop-${id}`)
              ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }}
          style={{ height: "min(55vh, 520px)", minHeight: 300 }}
        />
        {editable && (
          <button
            type="button"
            onClick={() => setEditCoords((v) => !v)}
            className="absolute right-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium shadow"
            style={{
              background: editCoords
                ? "var(--dt-primary)"
                : "rgb(var(--surface))",
              color: editCoords ? "#fff" : "var(--dt-text)",
            }}
          >
            <MapPinned className="h-4 w-4" />
            {editCoords
              ? "Đang sửa toạ độ — kéo marker"
              : "Sửa toạ độ trên bản đồ"}
          </button>
        )}
        {/* Chú thích màu tuyến / điểm dừng; dưới nút Sửa toạ độ khi có */}
        <div
          className={`absolute right-3 z-[500] ${editable ? "top-14" : "top-3"}`}
        >
          <TripMapLegend
            routeColor={vehicleMapColor(trip.vehicle.id, vehicle?.color)}
          />
        </div>
      </div>

      <LeadCard
        title="Điểm dừng"
        subtitle={
          editable
            ? "Kéo thả hoặc dùng mũi tên để đổi thứ tự; bấm Lưu để tính lại lộ trình và ETA."
            : undefined
        }
        right={
          draft && (
            <div className="flex gap-2">
              <button
                type="button"
                className="dt-btn-ghost rounded-lg px-3 py-1.5 text-[13px]"
                onClick={() => setDraft(null)}
              >
                Huỷ
              </button>
              <button
                type="button"
                disabled={reorder.isPending}
                className="rounded-lg bg-brand px-3 py-1.5 text-[13px] font-medium text-white disabled:opacity-50"
                onClick={() =>
                  reorder.mutate(
                    { stopIds: draft },
                    { onSuccess: () => setDraft(null) },
                  )
                }
              >
                Lưu thứ tự
              </button>
            </div>
          )
        }
      >
        <StopsTable
          trip={trip}
          rows={rows}
          now={now}
          editable={editable}
          busy={busy}
          activeStopId={activeStopId}
          onActive={setActiveStopId}
          draftIndex={draftIndex}
          movableCount={sorted.filter(movable).length}
          onMove={move}
          onSetLocation={(stopId, lat, lng) =>
            setLocation.mutateAsync({ stopId, lat, lng })
          }
          onSkip={async (s) => {
            const skipped = s.status !== "skipped";
            if (
              await confirmAction(
                skipped
                  ? `Bỏ qua điểm "${s.name}"? Điểm sẽ không được theo dõi / tính ETA.`
                  : `Đưa điểm "${s.name}" trở lại chuyến?`,
              )
            )
              skip.mutate({ stopId: s.id, skipped });
          }}
          // Đổi điểm giao sang chành: chuyến chưa xuất kho (lập lại kế hoạch) hoặc đang chạy (điểm chưa tới)
          onAssignCarrier={editable ? setCarrierStop : undefined}
        />
      </LeadCard>
      {carrierStop && (
        <AssignCarrierModal
          trip={trip}
          stop={carrierStop}
          pending={assignCarrier.isPending}
          onPick={(carrierId) =>
            assignCarrier.mutate(
              { stopId: carrierStop.id, carrierId },
              { onSuccess: () => setCarrierStop(null) },
            )
          }
          onClose={() => setCarrierStop(null)}
        />
      )}

      <EventsTimeline trip={trip} />
    </div>
  );
}

function StopsTable({
  trip,
  rows,
  now,
  editable,
  busy,
  activeStopId,
  onActive,
  draftIndex,
  movableCount,
  onMove,
  onSetLocation,
  onSkip,
  onAssignCarrier,
}: {
  trip: DeliveryTripDetail;
  rows: DeliveryTripStop[];
  now: number;
  editable: boolean;
  busy: boolean;
  activeStopId: number | null;
  onActive: (id: number) => void;
  draftIndex: (id: number) => number;
  movableCount: number;
  onMove: (id: number, to: number) => void;
  onSetLocation: (stopId: number, lat: number, lng: number) => Promise<unknown>;
  onSkip: (s: DeliveryTripStop) => void;
  /** Có = được gắn chành cho điểm ngoài khu vực / thiếu chành chưa tới (chuyến chưa xong, quyền quản lý) */
  onAssignCarrier?: (s: DeliveryTripStop) => void;
}) {
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(
    null,
  );
  if (!rows.length) return <Empty text="Chuyến chưa có điểm dừng." />;
  // Cột phí chỉ hiện khi chuyến có ghé chành
  const hasFee = trip.entryFee != null;

  const saveCoords = async () => {
    if (!editing) return;
    const p = parseLatLng(editing.text);
    if (!p)
      return void toast.error(
        'Toạ độ không hợp lệ — nhập dạng "10.776900, 106.700900"',
      );
    try {
      await onSetLocation(editing.id, p.lat, p.lng);
      setEditing(null);
    } catch {
      // toast lỗi đã hiện ở hook
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="vt-table">
        <thead>
          <tr>
            <th>#</th>
            <th title="Thứ tự theo hoá đơn trong phiếu loading">Gốc</th>
            <th>Điểm</th>
            <th>Chặng</th>
            <th>ETA</th>
            <th>Thực tế</th>
            <th>Trạng thái</th>
            {hasFee && (
              <th
                className="text-right"
                title="Phí vào chành theo loại xe (biểu phí ở Chành xe); 1 lần mỗi điểm chành"
              >
                Phí chành
              </th>
            )}
            {editable && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const depot = isDepot(s);
            const canDrag = editable && !depot;
            const idx = canDrag ? draftIndex(s.id) : -1;
            const state = stopState(s, now, trip.status);
            return (
              <tr
                key={s.id}
                id={`vt-stop-${s.id}`}
                data-active={s.id === activeStopId}
                data-drag-over={overId === s.id && dragId !== s.id}
                draggable={canDrag}
                onClick={() => onActive(s.id)}
                onDragStart={(e) => {
                  setDragId(s.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  if (dragId == null || depot) return;
                  e.preventDefault();
                  setOverId(s.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragId != null && !depot)
                    onMove(dragId, draftIndex(s.id));
                  setDragId(null);
                  setOverId(null);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
                style={{ opacity: s.status === "skipped" ? 0.6 : 1 }}
              >
                <td className="whitespace-nowrap font-semibold dt-mono">
                  {canDrag && (
                    <GripVertical className="mr-0.5 inline h-3.5 w-3.5 cursor-grab opacity-50" />
                  )}
                  {depot ? "K" : idx >= 0 ? idx + 1 : s.seq}
                  {!depot && s.plannedSeq != null && s.plannedSeq !== s.seq && (
                    <span
                      className="ml-1 text-[10.5px] font-normal"
                      style={{ color: "var(--dt-text-muted)" }}
                      title="Thứ tự theo lộ trình kế hoạch ban đầu — đã tự tối ưu lại theo thực tế"
                    >
                      KH {s.plannedSeq}
                    </span>
                  )}
                </td>
                <td
                  className="dt-mono"
                  style={{ color: "var(--dt-text-muted)" }}
                >
                  {depot ? "" : s.seqSource}
                </td>
                <td className="min-w-[220px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="text-[11px] font-medium uppercase"
                      style={{ color: "var(--dt-text-muted)" }}
                    >
                      {STOP_KIND[s.kind]}
                    </span>
                    {s.customers?.length ? (
                      <span className="font-medium">
                        {s.customers.map((c, i) => (
                          <span key={c.id}>
                            {i > 0 && ", "}
                            {c.code && (
                              <>
                                <Link
                                  href={`/khach-hang?Code=${encodeURIComponent(c.code)}`}
                                  target="_blank"
                                  onClick={(e) => e.stopPropagation()}
                                  className="dt-mono text-brand hover:underline"
                                >
                                  {c.code}
                                </Link>
                                {" · "}
                              </>
                            )}
                            {c.name}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="font-medium">{s.name}</span>
                    )}
                    {s.geocodeStatus === "approx" && (
                      <Chip tone="warn">gần đúng</Chip>
                    )}
                    {s.geocodeStatus === "manual" && (
                      <Chip tone="info">sửa tay</Chip>
                    )}
                    {s.outOfArea && (
                      <Chip
                        tone="warn"
                        title="Ngoài khu vực giao tận nơi của kho — nên giao qua chành"
                      >
                        ngoài khu vực{s.province ? ` · ${s.province}` : ""}
                      </Chip>
                    )}
                    {onAssignCarrier &&
                      s.status === "pending" &&
                      (s.outOfArea || s.flag === "no_carrier") && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAssignCarrier(s);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[12px] font-medium text-brand hover:bg-gray-50 disabled:opacity-50"
                          style={{ borderColor: "var(--dt-border)" }}
                        >
                          <Truck className="h-3.5 w-3.5" /> Gắn chành
                        </button>
                      )}
                  </div>
                  {s.kind === "carrier" && s.carrier && (
                    <div className="text-[12px]">
                      <span style={{ color: "var(--dt-text-muted)" }}>
                        Gửi chành
                      </span>{" "}
                      <Link
                        href={`/khach-hang/chanh-xe?Code=${encodeURIComponent(s.carrier.code)}`}
                        target="_blank"
                        onClick={(e) => e.stopPropagation()}
                        className="dt-mono text-brand hover:underline"
                      >
                        {s.carrier.code}
                      </Link>{" "}
                      · <span className="font-medium">{s.carrier.name}</span>
                    </div>
                  )}
                  {s.address && (
                    <div
                      className="text-[12px]"
                      style={{ color: "var(--dt-text-secondary)" }}
                    >
                      {s.address}
                    </div>
                  )}
                  {(s.invoices.length > 0 || s.consignments.length > 0) && (
                    <div
                      className="text-[12px] dt-mono"
                      style={{ color: "var(--dt-text-muted)" }}
                    >
                      {[
                        ...s.invoices.map((x) => ({
                          ...x,
                          href: `/don-hang/hoa-don?Code=${encodeURIComponent(x.code)}`,
                        })),
                        ...s.consignments.map((x) => ({
                          ...x,
                          href: `/don-hang/ky-gui/${x.id}`,
                        })),
                      ].map((x, i) => (
                        <span key={x.href}>
                          {i > 0 && ", "}
                          {/* Tab mới: giữ nguyên chuyến đang xem / thứ tự đang kéo chưa lưu */}
                          <Link
                            href={x.href}
                            target="_blank"
                            onClick={(e) => e.stopPropagation()}
                            className="text-brand hover:underline"
                          >
                            {x.code}
                          </Link>
                        </span>
                      ))}
                    </div>
                  )}
                  {editing?.id === s.id && (
                    <div
                      className="mt-1 flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        className="dt-input dt-input-sm w-56 dt-mono"
                        value={editing.text}
                        placeholder="lat, lng"
                        aria-label="Toạ độ lat, lng"
                        onChange={(e) =>
                          setEditing({ id: s.id, text: e.target.value })
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void saveCoords();
                          if (e.key === "Escape") setEditing(null);
                        }}
                      />
                      <button
                        type="button"
                        className="dt-icon-btn rounded p-1"
                        onClick={() => void saveCoords()}
                        aria-label="Lưu toạ độ"
                        disabled={busy}
                      >
                        <Check className="h-4 w-4 text-emerald-600" />
                      </button>
                      <button
                        type="button"
                        className="dt-icon-btn rounded p-1"
                        onClick={() => setEditing(null)}
                        aria-label="Huỷ"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </td>
                <td
                  className="whitespace-nowrap"
                  style={{ color: "var(--dt-text-secondary)" }}
                >
                  {s.legDistanceM != null
                    ? `${fmtKm(s.legDistanceM)} · ${fmtMinutes(s.legDurationS)}`
                    : "—"}
                </td>
                <td className="whitespace-nowrap dt-mono">
                  {fmtTime(s.plannedArriveAt)}
                  {s.plannedDepartAt && s.kind !== "depot_in" && (
                    <span style={{ color: "var(--dt-text-muted)" }}>
                      {" "}
                      → {fmtTime(s.plannedDepartAt)}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap dt-mono">
                  {s.actualArriveAt || s.actualDepartAt ? (
                    <>
                      {fmtTime(s.actualArriveAt)}
                      {s.actualDepartAt && (
                        <span style={{ color: "var(--dt-text-muted)" }}>
                          {" "}
                          → {fmtTime(s.actualDepartAt)}
                        </span>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                  {s.deliveredAt && (
                    <div className="text-[12px] text-emerald-700">
                      Giao {fmtTime(s.deliveredAt)}
                    </div>
                  )}
                  {s.packingSlips.map((p) => (
                    <div key={p.id} className="text-[12px]">
                      <Link
                        href={`/don-hang/bao-don?Code=${encodeURIComponent(p.code)}`}
                        target="_blank"
                        onClick={(e) => e.stopPropagation()}
                        className="text-brand hover:underline"
                      >
                        {p.code}
                      </Link>
                    </div>
                  ))}
                </td>
                <td>
                  <Chip tone={state.tone}>{state.label}</Chip>
                </td>
                {hasFee && (
                  <td className="whitespace-nowrap text-right dt-mono">
                    {s.kind === "carrier" &&
                      s.carrierId != null &&
                      s.status !== "skipped" &&
                      (s.entryFeeSharedWith != null ? (
                        <CustomTooltip
                          content={`Cùng bến điểm ${s.entryFeeSharedWith} — mỗi bến chỉ tính 1 lần`}
                          delayMs={200}
                        >
                          <span style={{ color: "var(--dt-text-muted)" }}>
                            {fmtVnd(0)}
                          </span>
                        </CustomTooltip>
                      ) : s.entryFee == null ? (
                        <span
                          className="text-[12px] text-amber-700"
                          title="Chành chưa nhập phí bến bãi cho loại xe này"
                        >
                          Chưa có phí
                        </span>
                      ) : (
                        fmtVnd(s.entryFee)
                      ))}
                  </td>
                )}
                {editable && (
                  <td
                    className="whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!depot && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          className="dt-icon-btn rounded p-1 disabled:opacity-30"
                          disabled={idx <= 0}
                          onClick={() => onMove(s.id, idx - 1)}
                          aria-label="Lên"
                          title="Lên"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="dt-icon-btn rounded p-1 disabled:opacity-30"
                          disabled={idx < 0 || idx >= movableCount - 1}
                          onClick={() => onMove(s.id, idx + 1)}
                          aria-label="Xuống"
                          title="Xuống"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="dt-icon-btn rounded p-1"
                          onClick={() =>
                            setEditing({
                              id: s.id,
                              text:
                                s.lat != null && s.lng != null
                                  ? `${s.lat}, ${s.lng}`
                                  : "",
                            })
                          }
                          aria-label="Sửa toạ độ"
                          title="Sửa toạ độ (nhập lat, lng)"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="dt-icon-btn rounded p-1"
                          disabled={busy}
                          onClick={() => onSkip(s)}
                          aria-label={
                            s.status === "skipped"
                              ? "Đưa lại vào chuyến"
                              : "Bỏ qua điểm"
                          }
                          title={
                            s.status === "skipped"
                              ? "Đưa lại vào chuyến"
                              : "Bỏ qua điểm"
                          }
                        >
                          {s.status === "skipped" ? (
                            <Undo2 className="h-4 w-4" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        {hasFee && (
          <tfoot>
            <tr>
              <td colSpan={7} className="text-right font-semibold">
                Tổng phí chành dự kiến
              </td>
              <td className="whitespace-nowrap text-right font-semibold dt-mono">
                {entryFeeText(trip.entryFee!, trip.entryFeeMissing)}
              </td>
              {editable && <td />}
            </tr>
          </tfoot>
        )}
      </table>
      {trip.stops.some((s) => s.flag === "no_carrier") && (
        <p
          className="mt-2 text-[12px]"
          style={{ color: "var(--dt-text-muted)" }}
        >
          Điểm &quot;chành không còn&quot;: chọn lại giao hàng trên hoá đơn rồi
          bấm Lập lại kế hoạch.
        </p>
      )}
    </div>
  );
}

/** Chi tiết cảnh báo tự tối ưu lại lộ trình: điểm dự kiến / thực tế, lộ trình trước → sau */
function ReorderDetail({
  detail,
  at,
}: {
  detail: Record<string, unknown>;
  at: string;
}) {
  const names = (v: unknown) =>
    Array.isArray(v)
      ? ["Kho", ...v.map((x) => String((x as { name?: string }).name)), "Kho"]
      : [];
  const before = names(detail.before);
  const after = names(detail.after);
  const muted = { color: "var(--dt-text-secondary)" };
  return (
    <span
      className="mt-1 block rounded-lg border px-2.5 py-1.5 text-[12.5px]"
      style={{ background: "#fffbeb", borderColor: "#fde68a" }}
    >
      <span className="block" style={{ color: "#b45309" }}>
        {String(
          detail.message ??
            "Xe thực hiện điểm không đúng thứ tự dự kiến. Hệ thống đã tự động cập nhật và tối ưu lại lộ trình theo thực tế.",
        )}
      </span>
      <span className="block" style={muted}>
        {[
          detail.tripCode ? `Chuyến ${String(detail.tripCode)}` : null,
          detail.plate ? String(detail.plate) : null,
          fmtDateTime(at),
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
      <span className="block">
        Dự kiến tiếp theo: <b>{String(detail.expectedStopName ?? "—")}</b> ·{" "}
        {detail.reason === "off_leg" ? (
          <>
            Xe đi hướng khác
            {typeof detail.offLegM === "number"
              ? ` (lệch chặng ~${(detail.offLegM / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} km)`
              : ""}
          </>
        ) : (
          <>
            Thực tế đến: <b>{String(detail.actualStopName ?? "—")}</b>
          </>
        )}
      </span>
      {before.length > 0 && (
        <span className="block" style={muted}>
          Trước: {before.join(" → ")}
        </span>
      )}
      {after.length > 0 && (
        <span className="block">Sau: {after.join(" → ")}</span>
      )}
      {detail.optimized === false && (
        <span className="block" style={muted}>
          Chưa tính được thứ tự tối ưu — các điểm còn lại giữ thứ tự cũ.
        </span>
      )}
    </span>
  );
}

function EventsTimeline({ trip }: { trip: DeliveryTripDetail }) {
  const stopName = new Map(trip.stops.map((s) => [s.id, s.name]));
  const events = [...trip.events].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <LeadCard
      title="Sự kiện"
      subtitle={events.length ? `${events.length} sự kiện` : undefined}
    >
      {!events.length ? (
        <Empty text="Chưa có sự kiện nào." className="py-4" />
      ) : (
        <ol className="space-y-1.5 text-[13px]">
          {events.map((e) => (
            <li key={e.id} className="flex items-start gap-2.5">
              <span
                className="w-12 shrink-0 dt-mono"
                style={{ color: "var(--dt-text-muted)" }}
                title={fmtDateTime(e.at)}
              >
                {fmtTime(e.at)}
              </span>
              <span
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                style={{
                  background: ALERT_EVENTS.has(e.type) ? "#dc2626" : "#00B7CC",
                }}
              />
              <span>
                <b className={ALERT_EVENTS.has(e.type) ? "text-red-600" : ""}>
                  {eventLabel(e.type)}
                </b>
                {e.stopId != null && stopName.has(e.stopId) && (
                  <span style={{ color: "var(--dt-text-secondary)" }}>
                    {" "}
                    · {stopName.get(e.stopId)}
                  </span>
                )}
                {/* Tới vì đứng lâu gần điểm (ngoài bán kính) / đánh dấu tay */}
                {e.type === "ARRIVED" &&
                  (e.detail?.longStop === true ||
                    e.detail?.manual === true) && (
                    <span style={{ color: "var(--dt-text-secondary)" }}>
                      {e.detail.manual === true
                        ? " · đánh dấu tay"
                        : ` · xe đứng lâu cách điểm ~${Math.round(Number(e.detail.distanceM ?? 0))} m`}
                    </span>
                  )}
                {e.type === "ROUTE_REORDERED" && e.detail && (
                  <ReorderDetail detail={e.detail} at={e.at} />
                )}
                {e.type === "TRIP_DONE" && e.detail?.reason === "forced" && (
                  <span style={{ color: "var(--dt-text-secondary)" }}>
                    {" "}
                    · ép hoàn thành
                    {e.detail.userName
                      ? ` bởi ${String(e.detail.userName)}`
                      : ""}
                    {e.detail.note ? `: ${String(e.detail.note)}` : ""}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </LeadCard>
  );
}
