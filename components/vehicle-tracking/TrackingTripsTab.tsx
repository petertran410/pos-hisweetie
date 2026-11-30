"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { LeadCard } from "@/components/reports/lead/leadUi";
import { DatePickerInput } from "@/components/ui/DatePickerInput";
import { confirmAction } from "@/lib/chat/confirm";
import { deliveryTripsApi } from "@/lib/api/vehicleTracking";
import { useCan } from "@/lib/hooks/useCan";
import { useDeliveryTrips, useMissingCarriers, useTripAction } from "@/lib/hooks/useVehicleTracking";
import { vehicleText } from "@/lib/internal-finance/vehicle-constants";
import { vehicleMapColor } from "@/lib/vehicle-tracking/vehicle-icons";
import {
  ALERT_EVENTS,
  LATE_MIN,
  PLAN_STATUS,
  TRIP_STATUS,
  entryFeeText,
  eventLabel,
  fmtDateTime,
  fmtTime,
  lateText,
  todayVN,
} from "@/lib/vehicle-tracking/format";
import type { DeliveryTripListItem, TripStatus } from "@/lib/types/vehicleTracking";
import { TripDetailPanel } from "./TripDetailPanel";
import { TripStepper, tripSteps } from "./TripStepper";
import { Chip, Empty, ErrorNote, useNow } from "./ui";

const STATUS_FILTERS: [TripStatus | "", string][] = [
  ["", "Tất cả"],
  ["planned", "Chờ chạy"],
  ["running", "Đang chạy"],
  ["done", "Đã xong"],
  ["cancelled", "Đã huỷ"],
];
/** Chỉ toast sự kiện mới trong khoảng này (tránh toast lại sự kiện cũ sau khi refetch) */
const TOAST_WINDOW_MS = 15 * 60_000;

/** Tab "Chuyến": chuyến giao hàng theo ngày (từ phiếu loading), chi tiết điểm dừng + thao tác điều phối. */
export function TrackingTripsTab({ branchId }: { branchId: number | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const canManage = useCan("vehicle_tracking", "manage");
  const [date, setDate] = useState(todayVN);
  const [status, setStatus] = useState<TripStatus | "">("");
  const selectedId = Number(params.get("trip")) || null;
  const now = useNow();
  const trips = useDeliveryTrips({ branchId: branchId ?? undefined, date, status: status || undefined });
  const replan = useTripAction((id: number) => deliveryTripsApi.replan(id), "Đã lập lại kế hoạch");

  const select = (id: number | null) =>
    router.replace(`/don-hang/tracking?tab=chuyen${id ? `&trip=${id}` : ""}`, { scroll: false });

  // Toast khi chuyến có sự kiện mới (danh sách được làm mới qua socket delivery_trip.changed)
  const seen = useRef(new Map<number, string>());
  useEffect(() => {
    for (const t of trips.data ?? []) {
      if (!t.lastEvent) continue;
      const sig = `${t.lastEvent.type}@${t.lastEvent.at}`;
      const prev = seen.current.get(t.id);
      seen.current.set(t.id, sig);
      if (prev === undefined || prev === sig) continue;
      if (Date.now() - new Date(t.lastEvent.at).getTime() > TOAST_WINDOW_MS) continue;
      const text = `${t.packingLoadingCode} · ${t.vehicle.plate}: ${eventLabel(t.lastEvent.type)} (${fmtTime(t.lastEvent.at)})`;
      if (ALERT_EVENTS.has(t.lastEvent.type)) toast.warning(text);
      else toast.info(text);
    }
  }, [trips.data]);

  const doReplan = async (t: DeliveryTripListItem) => {
    if (await confirmAction(`Lập lại kế hoạch chuyến ${t.packingLoadingCode}? Thứ tự và ETA sẽ được tính lại.`))
      replan.mutate(t.id);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <DatePickerInput
          className="dt-input dt-input-sm w-36 flex items-center justify-between text-left"
          value={date}
          onChange={(v) => v && setDate(v)}
          placeholder="Ngày"
        />
        <div
          className="dt-seg dt-seg-sm w-fit max-w-full overflow-x-auto"
          role="radiogroup"
          aria-label="Trạng thái chuyến">
          {STATUS_FILTERS.map(([k, label]) => (
            <button
              key={k || "all"}
              type="button"
              role="radio"
              aria-checked={status === k}
              data-on={status === k}
              onClick={() => setStatus(k)}>
              {label}
            </button>
          ))}
        </div>
        {date !== todayVN() && (
          <button type="button" className="text-[13px] text-brand" onClick={() => setDate(todayVN())}>
            Hôm nay
          </button>
        )}
      </div>

      <MissingCarriers branchId={branchId} />

      <div className="grid gap-3 xl:grid-cols-[360px_minmax(0,1fr)]">
        <LeadCard
          title="Chuyến"
          subtitle={trips.data ? `${trips.data.length} chuyến` : undefined}
          className="xl:max-h-[calc(100vh-180px)] xl:overflow-y-auto">
          {trips.error ? (
            <ErrorNote error={trips.error} what="danh sách chuyến" />
          ) : trips.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="dt-sk h-20" />
              ))}
            </div>
          ) : !trips.data?.length ? (
            <Empty text="Không có chuyến nào trong ngày này. Chuyến được tạo khi lập phiếu loading có chọn xe." />
          ) : (
            <ul className="space-y-2">
              {trips.data.map((t) => (
                <li key={t.id}>
                  <TripCard
                    t={t}
                    now={now}
                    selected={t.id === selectedId}
                    onSelect={() => select(t.id === selectedId ? null : t.id)}
                    onReplan={canManage ? () => doReplan(t) : undefined}
                    replanning={replan.isPending && replan.variables === t.id}
                  />
                </li>
              ))}
            </ul>
          )}
        </LeadCard>

        <div className="min-w-0">
          {selectedId ? (
            <TripDetailPanel key={selectedId} tripId={selectedId} branchId={branchId} canManage={canManage} />
          ) : (
            <section className="dt-panel">
              <Empty text="Chọn một chuyến để xem lộ trình, điểm dừng và sự kiện." className="py-16" />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function TripCard({
  t,
  selected,
  onSelect,
  onReplan,
  replanning,
  now,
}: {
  t: DeliveryTripListItem;
  now: number;
  selected: boolean;
  onSelect: () => void;
  onReplan?: () => void;
  replanning: boolean;
}) {
  const st = TRIP_STATUS[t.status];
  const plan = PLAN_STATUS[t.planStatus];
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect())}
      aria-pressed={selected}
      className="cursor-pointer rounded-lg border px-3 py-2.5 text-[13px] transition-colors"
      style={{
        borderColor: selected ? "var(--dt-primary)" : "var(--dt-border)",
        background: selected ? "var(--dt-cyan-bg)" : undefined,
      }}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold dt-mono">{t.packingLoadingCode}</span>
        <Chip tone={st.tone}>{st.label}</Chip>
      </div>
      <div className="mt-0.5 truncate" style={{ color: "var(--dt-text-secondary)" }}>
        {vehicleText(t.vehicle)} · {t.driverName || "Chưa gán tài xế"}
        {!t.vehicle.hasGps && <span className="ml-1 text-amber-700">· chưa gắn GPS</span>}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <TripStepper
          steps={tripSteps({ ...t, stops: t.steps }, now)}
          color={vehicleMapColor(t.vehicle.id, t.vehicle.color)}
          className="min-w-0 flex-1"
          label={`Tiến độ chuyến ${t.packingLoadingCode}: ${t.doneCount}/${t.stopCount} điểm`}
        />
        <span className="shrink-0 text-[12px] dt-mono" style={{ color: "var(--dt-text-secondary)" }}>
          {t.doneCount}/{t.stopCount} điểm
        </span>
      </div>
      <div
        className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]"
        style={{ color: "var(--dt-text-muted)" }}>
        <span>Đi {fmtTime(t.actualDepartAt ?? t.plannedDepartAt)}</span>
        {t.entryFee != null && (
          <span title="Phí vào chành dự kiến theo loại xe (biểu phí ở Chành xe)">
            Phí chành <b style={{ color: "var(--dt-text)" }}>{entryFeeText(t.entryFee, t.entryFeeMissing)}</b>
          </span>
        )}
        {t.maxDelayMin != null && (
          <span className={t.maxDelayMin > LATE_MIN ? "font-semibold text-red-600" : ""}>
            {t.maxDelayMin > 0 ? `Trễ lớn nhất ${t.maxDelayMin}'` : lateText(t.maxDelayMin)}
          </span>
        )}
        {t.flaggedCount > 0 && <span className="text-red-600">{t.flaggedCount} điểm cần xử lý</span>}
        {t.planStatus !== "ok" && <Chip tone={plan.tone}>{plan.label}</Chip>}
        {t.lastEvent && (
          <span title={fmtDateTime(t.lastEvent.at)}>
            {eventLabel(t.lastEvent.type)} {fmtTime(t.lastEvent.at)}
          </span>
        )}
      </div>
      {t.planStatus === "failed" && (
        <div className="mt-2 space-y-1.5">
          {t.planError && <div className="text-[12px] text-red-600">{t.planError}</div>}
          {onReplan && (
            <button
              type="button"
              disabled={replanning}
              onClick={(e) => {
                e.stopPropagation();
                onReplan();
              }}
              className="inline-flex items-center gap-1 rounded-md bg-brand px-2.5 py-1 text-[12px] font-medium text-white disabled:opacity-50">
              <RotateCcw className="h-3.5 w-3.5" /> Lập lại kế hoạch
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Khách có điểm "chành không còn" trong chuyến gần đây và hiện không gắn chành nào */
function MissingCarriers({ branchId }: { branchId: number | null }) {
  const q = useMissingCarriers(branchId);
  const [open, setOpen] = useState(false);
  if (q.error) return <ErrorNote error={q.error} what="khách chưa gắn chành" />;
  const rows = q.data ?? [];
  if (!rows.length) return null;
  return (
    <LeadCard
      title={`Khách chưa gắn chành (${rows.length})`}
      subtitle="Hoá đơn chọn giao chành nhưng chành đã bị xoá (chuyến 30 ngày gần đây) — gắn chành cho khách, chọn lại giao hàng trên hoá đơn rồi bấm Lập lại kế hoạch."
      right={
        <button type="button" className="text-[13px] text-brand" onClick={() => setOpen((o) => !o)}>
          {open ? "Thu gọn" : "Xem"}
        </button>
      }>
      {open && (
        <div className="overflow-x-auto">
          <table className="vt-table" style={{ minWidth: 560 }}>
            <thead>
              <tr>
                <th>Khách</th>
                <th>Địa chỉ</th>
                <th>Chuyến gần nhất</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.customerId}>
                  <td>
                    <div className="font-medium">{c.customerName}</div>
                    {c.customerCode && (
                      <div className="text-[12px] dt-mono" style={{ color: "var(--dt-text-muted)" }}>
                        {c.customerCode}
                      </div>
                    )}
                  </td>
                  <td style={{ color: "var(--dt-text-secondary)" }}>{c.address || "—"}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(c.lastTripAt)}</td>
                  <td className="whitespace-nowrap">
                    {c.customerCode && (
                      <Link
                        href={`/khach-hang?Code=${encodeURIComponent(c.customerCode)}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-brand">
                        Mở khách <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </LeadCard>
  );
}
