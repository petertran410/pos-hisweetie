"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueries } from "@tanstack/react-query";
import { deliveryTripsApi } from "@/lib/api/vehicleTracking";
import {
  Eye,
  EyeOff,
  Gauge,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  PanelRightClose,
  PanelRightOpen,
  Route,
  User,
} from "lucide-react";
import { LeadCard } from "@/components/reports/lead/leadUi";
import { CustomTooltip } from "@/components/ui/CustomTooltip";
import { useCan } from "@/lib/hooks/useCan";
import { useBranchStore } from "@/lib/store/branch";
import {
  tripDetailKey,
  usePositions,
  useTrackingRuntime,
  useTrail,
} from "@/lib/hooks/useVehicleTracking";
import { vehicleText } from "@/lib/internal-finance/vehicle-constants";
import {
  MOTION,
  ago,
  fmtDateTime,
  fmtTime,
} from "@/lib/vehicle-tracking/format";
import {
  vehicleMapColor,
  vehicleTypeIcon,
} from "@/lib/vehicle-tracking/vehicle-icons";
import type {
  DeliveryTripDetail,
  VehicleMotion,
  VehiclePosition,
} from "@/lib/types/vehicleTracking";
import {
  TrackingMap,
  type LatLng,
  type MapLine,
  type MapVehicle,
} from "./TrackingMap";
import { tripRoutes } from "./tripMapData";
import { TripStepper, tripSteps } from "./TripStepper";
import { Empty, ErrorNote, useNow } from "./ui";
import { VehicleTypeIcon } from "./VehicleTypeIcon";

const FLEET_OPEN_KEY = "vt-fleet-open";
/** Xe ẩn khỏi bản đồ: danh sách vehicleId cách nhau dấu phẩy (nhớ theo trình duyệt) */
const HIDDEN_KEY = "vt-hidden-vehicles";
/** Tooltip dải đội xe thu gọn hiện sau 200ms rê chuột */
const TOOLTIP_DELAY_MS = 200;
const PREF_EVENT = "vt-pref-change";
const readFleetOpen = () => {
  try {
    return localStorage.getItem(FLEET_OPEN_KEY) !== "0";
  } catch {
    return true;
  }
};
const writeFleetOpen = (open: boolean) => {
  try {
    localStorage.setItem(FLEET_OPEN_KEY, open ? "1" : "0");
  } catch {
    /* không lưu được (chặn bộ nhớ trình duyệt) → giữ nguyên trạng thái */
  }
  window.dispatchEvent(new Event(PREF_EVENT));
};
const subscribePref = (cb: () => void) => {
  window.addEventListener(PREF_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(PREF_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
/** Cỡ hiển thị ở chế độ màn hình TV (nhớ theo từng máy): chữ, marker, nét đường nhân theo hệ số này */
const TV_SCALE_KEY = "vt-tv-scale";
const TV_SCALES = [1, 1.25, 1.5, 1.75, 2];
const readTvScale = () => {
  try {
    const v = Number(localStorage.getItem(TV_SCALE_KEY));
    if (TV_SCALES.includes(v)) return v;
  } catch {
    /* bộ nhớ trình duyệt bị chặn → dùng mặc định */
  }
  // Mặc định: màn lớn (TV / màn ≥ 1800px) phóng 150%, laptop giữ 100%
  return window.innerWidth >= 1800 ? 1.5 : 1;
};
const readHidden = () => {
  try {
    return localStorage.getItem(HIDDEN_KEY) ?? "";
  } catch {
    return "";
  }
};
const writeHidden = (ids: number[]) => {
  try {
    localStorage.setItem(HIDDEN_KEY, ids.join(","));
  } catch {
    /* không lưu được → chỉ đổi trong phiên này */
  }
  window.dispatchEvent(new Event(PREF_EVENT));
};
const writeTvScale = (v: number) => {
  try {
    localStorage.setItem(TV_SCALE_KEY, String(v));
  } catch {
    /* không lưu được → chỉ đổi trong phiên này */
  }
  window.dispatchEvent(new Event(PREF_EVENT));
};
/** Không ai thao tác quá mức này → bỏ chọn xe, đưa bản đồ về toàn cảnh; sau đó fit lại định kỳ */
const TV_IDLE_MS = 2 * 60_000;
const TV_REFIT_MS = 5 * 60_000;
const MOTION_ORDER: VehicleMotion[] = [
  "moving",
  "stopped",
  "acc_off",
  "offline",
];
/** Số điểm vệt đường của xe đang chọn (khớp GPS_TRAIL_POINTS ở backend) */
const TRAIL_POINTS = 50;
const TRAIL_HOURS = 2;

/** Màu hiển thị của xe: tắt máy → xám; còn lại màu riêng của xe (cấu hình ở tab Cấu hình) */
export const displayColor = (p: VehiclePosition) =>
  p.motion === "acc_off"
    ? MOTION.acc_off.color
    : vehicleMapColor(p.vehicleId, p.color);

export const toMapVehicle = (
  p: VehiclePosition,
  selected = false,
): MapVehicle => ({
  id: p.vehicleId,
  lat: p.lat,
  lng: p.lng,
  course: p.course,
  color: displayColor(p),
  icon: vehicleTypeIcon(p.vehicleType),
  statusColor: MOTION[p.motion].color,
  arrow: p.motion === "moving" || p.motion === "stopped",
  label: p.plate,
  sublabel: p.motion === "moving" ? `${Math.round(p.speed)} km/h` : undefined,
  title: `${vehicleText(p)} · ${MOTION[p.motion].label} · ${Math.round(p.speed)} km/h`,
  selected,
});

/** Tab "Bản đồ": vị trí xe realtime + đội xe + vệt đường xe đang chọn. */
export function TrackingMapTab({ branchId }: { branchId: number | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const branchName = useBranchStore((st) => st.selectedBranch?.name);
  const canManage = useCan("vehicle_tracking", "manage");
  const positions = usePositions(branchId);
  const runtime = useTrackingRuntime(canManage);
  const now = useNow();
  const minute = Math.floor(now / 60_000) * 60_000;
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Thu gọn khung "Đội xe" thành dải icon (nhớ theo trình duyệt)
  const fleetOpen = useSyncExternalStore(
    subscribePref,
    readFleetOpen,
    () => true,
  );
  const tvScale = useSyncExternalStore(subscribePref, readTvScale, () => 1);
  const toggleFleet = () => writeFleetOpen(!fleetOpen);
  const hiddenRaw = useSyncExternalStore(subscribePref, readHidden, () => "");
  const hidden = useMemo(
    () => new Set(hiddenRaw.split(",").filter(Boolean).map(Number)),
    [hiddenRaw],
  );
  const toggleHidden = (id: number) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else {
      next.add(id);
      setSelectedId((cur) => (cur === id ? null : cur));
    }
    writeHidden([...next]);
  };
  // Toàn màn hình cho cả bản đồ + đội xe (màn hình điều phối): khung phủ kín cửa sổ, che menu; thử thêm
  // Fullscreen API của trình duyệt (bị chặn ở một số webview → vẫn còn khung phủ kín). Esc để thoát.
  // Màn hình TV: mở thẳng bằng ?tv=1 (đánh dấu trang trên TV). Trình duyệt không cho tự bật Fullscreen API khi
  // chưa có thao tác → khung phủ kín cửa sổ + nút "Phủ kín màn hình" trên thanh tiêu đề.
  const rootRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(() => params.get("tv") === "1");
  const [nativeFs, setNativeFs] = useState(false);
  const exitFullscreen = () => {
    setFullscreen(false);
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => undefined);
    if (params.get("tv"))
      router.replace("/don-hang/tracking", { scroll: false });
  };
  const exitRef = useRef(exitFullscreen);
  exitRef.current = exitFullscreen;
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && !document.fullscreenElement && exitRef.current();
    // Thoát fullscreen gốc (Esc / F11 của trình duyệt) → vẫn giữ khung phủ (màn TV), chỉ cập nhật nút
    const onChange = () => setNativeFs(!!document.fullscreenElement);
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, [fullscreen]);
  const enterNativeFs = () =>
    void rootRef.current?.requestFullscreen?.().catch(() => undefined);
  const enterFullscreen = () => {
    setFullscreen(true);
    enterNativeFs();
  };
  // Giữ màn hình luôn sáng khi đang chiếu (Wake Lock; trình duyệt không hỗ trợ → bỏ qua)
  useEffect(() => {
    if (!fullscreen || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const acquire = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (alive) lock = l;
          else void l.release();
        })
        .catch(() => undefined);
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release().catch(() => undefined);
    };
  }, [fullscreen]);
  // Fit lại toàn cảnh: khi đổi khung (vào/ra TV, đổi cỡ, thu gọn đội xe) và khi không ai thao tác (màn TV)
  const [fitTick, setFitTick] = useState(0);
  useEffect(() => {
    // Chờ khung đổi kích thước xong (ResizeObserver → map.resize) rồi mới fit
    const t = setTimeout(() => setFitTick((n) => n + 1), 350);
    return () => clearTimeout(t);
  }, [fullscreen, tvScale, fleetOpen]);
  useEffect(() => {
    if (!fullscreen) return;
    let lastActive = Date.now();
    let lastFit = 0;
    let idleFitted = false;
    const onActive = () => {
      lastActive = Date.now();
      idleFitted = false;
    };
    const events = ["pointerdown", "pointermove", "keydown", "wheel"];
    for (const e of events) window.addEventListener(e, onActive);
    const timer = setInterval(() => {
      const t = Date.now();
      if (t - lastActive < TV_IDLE_MS) return;
      if (idleFitted && t - lastFit < TV_REFIT_MS) return;
      idleFitted = true;
      lastFit = t;
      setSelectedId(null);
      setFitTick((n) => n + 1);
    }, 30_000);
    return () => {
      for (const e of events) window.removeEventListener(e, onActive);
      clearInterval(timer);
    };
  }, [fullscreen]);
  const uiScale = fullscreen ? tvScale : 1;
  const stepScale = (dir: 1 | -1) => {
    const i = TV_SCALES.indexOf(tvScale);
    const next =
      TV_SCALES[Math.min(TV_SCALES.length - 1, Math.max(0, i + dir))];
    if (next !== undefined) writeTvScale(next);
  };

  const list = useMemo(
    () =>
      [...(positions.data ?? [])].sort(
        (a, b) =>
          MOTION_ORDER.indexOf(a.motion) - MOTION_ORDER.indexOf(b.motion) ||
          a.plate.localeCompare(b.plate),
      ),
    [positions.data],
  );
  const selected = list.find((p) => p.vehicleId === selectedId) ?? null;
  const trail = useTrail(
    selected
      ? {
          vehicleId: selected.vehicleId,
          from: new Date(minute - TRAIL_HOURS * 3_600_000).toISOString(),
          to: new Date(minute + 60_000).toISOString(),
        }
      : null,
  );

  const vehicles = useMemo(
    () =>
      list
        .filter((p) => !hidden.has(p.vehicleId))
        .map((p) => toMapVehicle(p, p.vehicleId === selectedId)),
    [list, selectedId, hidden],
  );
  // Chuyến đang chạy / chờ chạy của các xe → tuyến tối ưu (polyline TrackAsia Directions lúc lập chuyến)
  const activeTripIds = useMemo(
    () =>
      [
        ...new Set(
          list.map((p) => p.activeTripId).filter((id): id is number => !!id),
        ),
      ].sort((a, b) => a - b),
    [list],
  );
  const tripQueries = useQueries({
    queries: activeTripIds.map((id) => ({
      queryKey: tripDetailKey(id),
      queryFn: () => deliveryTripsApi.detail(id),
      refetchInterval: 60_000,
      retry: false,
    })),
  });
  const activeTrips = tripQueries
    .map((q) => q.data)
    .filter((t): t is DeliveryTripDetail => !!t);
  const tripByVehicle = new Map(
    activeTrips
      .filter((t) => t.status === "planned" || t.status === "running")
      .map((t) => [t.vehicle.id, t]),
  );
  // Chỉ dựng lại khi dữ liệu chuyến / màu xe đổi (tránh vẽ lại marker điểm dừng mỗi lần vị trí cập nhật)
  const tripsVersion = tripQueries.map((q) => q.dataUpdatedAt).join("|");
  // Màu xe + vị trí xe có chuyến (tách tuyến đã đi / chưa đi theo vị trí)
  const colorsVersion = list
    .map(
      (p) =>
        `${p.vehicleId}:${p.color ?? ""}:${p.activeTripId ?? ""}` +
        (p.activeTripId ? `:${p.lat},${p.lng}` : ""),
    )
    .join("|");
  const routes = useMemo(
    () =>
      tripRoutes(
        activeTrips.filter((t) => !hidden.has(t.vehicle.id)),
        list,
        minute,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tripsVersion, colorsVersion, minute, hidden],
  );

  const lines = useMemo<MapLine[]>(() => {
    const out = [...routes.lines];
    if (selected && trail.data?.length) {
      const pts: LatLng[] = trail.data
        .slice(-TRAIL_POINTS)
        .map((t) => [t.lat, t.lng]);
      pts.push([selected.lat, selected.lng]);
      out.push({
        id: "trail",
        points: pts,
        color: "#0d3b42",
        weight: 3,
        dashed: true,
      });
    }
    return out;
  }, [routes.lines, selected, trail.data]);
  const counts = useMemo(() => {
    const c: Record<VehicleMotion, number> = {
      moving: 0,
      stopped: 0,
      acc_off: 0,
      offline: 0,
    };
    for (const p of list) c[p.motion]++;
    return c;
  }, [list]);

  const rt = runtime.data;
  const sourceWarning = rt
    ? !rt.enabled
      ? "Nguồn GPS đang tắt (VEHICLE_TRACKING_ENABLED ở backend)."
      : rt.paused
        ? "Nguồn GPS đang tạm dừng — bật lại ở tab Cấu hình."
        : rt.lastError && rt.consecutiveFailures > 0
          ? `Nguồn GPS lỗi ${rt.consecutiveFailures} lần liên tiếp: ${rt.lastError}`
          : null
    : null;
  const allOffline = list.length > 0 && counts.offline === list.length;

  return (
    <div
      ref={rootRef}
      className={`flex flex-col gap-3 lg:h-full ${fullscreen ? "fixed inset-0 z-[60] h-full p-3" : ""}`}
      style={fullscreen ? { background: "var(--dt-bg-soft)" } : undefined}
    >
      <div
        className="flex flex-col gap-3 empty:hidden"
        style={fullscreen ? { zoom: uiScale } : undefined}
      >
        {fullscreen && (
          <TvHeader
            branchName={branchName}
            counts={counts}
            now={now}
            scale={tvScale}
            canSmaller={tvScale > TV_SCALES[0]}
            canBigger={tvScale < TV_SCALES[TV_SCALES.length - 1]}
            onScale={stepScale}
            nativeFs={nativeFs}
            onNativeFs={enterNativeFs}
            onExit={exitFullscreen}
          />
        )}
        {sourceWarning && <Banner text={sourceWarning} />}
        {!sourceWarning && allOffline && (
          <Banner text="Mọi xe đều mất tín hiệu — nguồn GPS có thể chưa bật hoặc token VN Track đã hết hạn." />
        )}
        {positions.error && (
          <ErrorNote error={positions.error} what="vị trí xe" />
        )}
      </div>

      <div
        className={`grid min-h-0 flex-1 gap-3 ${
          fleetOpen
            ? "lg:grid-cols-[minmax(0,1fr)_340px]"
            : "lg:grid-cols-[minmax(0,1fr)_72px]"
        }`}
        style={
          fullscreen
            ? {
                gridTemplateColumns: `minmax(0,1fr) ${(fleetOpen ? 340 : 72) * uiScale}px`,
              }
            : undefined
        }
      >
        <div className="relative min-h-0 min-w-0 h-[60vh] lg:h-full">
          <TrackingMap
            vehicles={vehicles}
            animateVehicles
            lines={lines}
            stops={routes.stops}
            fitKey={
              selected
                ? `veh-${selected.vehicleId}-${trail.isSuccess}`
                : positions.isSuccess
                  ? `all-${branchId}-${activeTrips.length}-${fitTick}-${hiddenRaw}`
                  : undefined
            }
            uiScale={uiScale}
            onVehicleClick={(id) =>
              setSelectedId((cur) => (cur === id ? null : id))
            }
            onStopClick={(stopId) => {
              const v = routes.vehicleByStop.get(stopId);
              if (v) setSelectedId(v);
            }}
            style={{ height: "100%", minHeight: 320 }}
          />
          {!fullscreen && (
            <button
              type="button"
              onClick={enterFullscreen}
              className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium shadow-sm"
              style={{
                background: "rgb(var(--surface))",
                borderColor: "var(--dt-border)",
              }}
              aria-label="Xem toàn màn hình (màn hình TV)"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Toàn màn hình
            </button>
          )}
          {selected && (
            <div
              className="absolute bottom-3 left-3 right-3 z-10 lg:right-auto lg:w-[min(560px,calc(100%-1.5rem))]"
              style={fullscreen ? { zoom: uiScale } : undefined}
            >
              <SelectedVehicle
                p={selected}
                now={now}
                trailCount={trail.data?.length ?? null}
              />
            </div>
          )}
        </div>

        <div
          className="min-h-0 min-w-0 lg:h-full"
          style={fullscreen ? { zoom: uiScale } : undefined}
        >
          {!fleetOpen ? (
            <FleetRail
              list={list}
              selectedId={selectedId}
              hidden={hidden}
              onToggleHidden={toggleHidden}
              onSelect={(id) =>
                setSelectedId((cur) => (cur === id ? null : id))
              }
              onExpand={toggleFleet}
            />
          ) : (
            <LeadCard
              title="Đội xe"
              right={
                <CustomTooltip content="Thu gọn" delayMs={TOOLTIP_DELAY_MS}>
                  <button
                    type="button"
                    onClick={toggleFleet}
                    className="rounded-md p-1 hover:bg-black/5"
                    style={{ color: "var(--dt-text-secondary)" }}
                    aria-label="Thu gọn danh sách đội xe"
                  >
                    <PanelRightClose className="h-4 w-4" />
                  </button>
                </CustomTooltip>
              }
              subtitle={
                list.length
                  ? MOTION_ORDER.filter((m) => counts[m])
                      .map((m) => `${MOTION[m].label} ${counts[m]}`)
                      .join(" · ")
                  : undefined
              }
              className="lg:h-full lg:overflow-y-auto"
            >
              {positions.isLoading ? (
                <div className="space-y-2">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="dt-sk h-14" />
                  ))}
                </div>
              ) : !list.length && !positions.error ? (
                <Empty
                  text={
                    <>
                      Chưa có xe nào gắn thiết bị GPS
                      {branchId ? " ở chi nhánh này" : ""}.
                      {canManage ? " Gán thiết bị cho xe ở tab Cấu hình." : ""}
                    </>
                  }
                />
              ) : (
                <ul className="space-y-1.5">
                  {list.map((p) => (
                    <li
                      key={p.vehicleId}
                      className="relative"
                      style={{
                        opacity: hidden.has(p.vehicleId) ? 0.55 : undefined,
                      }}
                    >
                      <div className="absolute right-2 top-[30px] z-[1]">
                        <CustomTooltip
                          content={
                            hidden.has(p.vehicleId)
                              ? "Hiện xe trên bản đồ"
                              : "Ẩn xe khỏi bản đồ"
                          }
                          delayMs={TOOLTIP_DELAY_MS}
                        >
                          <button
                            type="button"
                            onClick={() => toggleHidden(p.vehicleId)}
                            className="rounded p-0.5 hover:bg-black/5"
                            style={{ color: "var(--dt-text-secondary)" }}
                            aria-label={`${hidden.has(p.vehicleId) ? "Hiện" : "Ẩn"} xe ${p.plate} trên bản đồ`}
                            aria-pressed={hidden.has(p.vehicleId)}
                          >
                            {hidden.has(p.vehicleId) ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </CustomTooltip>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedId((cur) =>
                            cur === p.vehicleId ? null : p.vehicleId,
                          )
                        }
                        className="w-full rounded-lg border px-3 py-2 text-left transition-colors"
                        style={{
                          borderColor:
                            p.vehicleId === selectedId
                              ? "var(--dt-primary)"
                              : "var(--dt-border)",
                          background:
                            p.vehicleId === selectedId
                              ? "var(--dt-cyan-bg)"
                              : undefined,
                        }}
                      >
                        <div className="flex items-start gap-2.5">
                          <VehicleTypeIcon
                            vehicleType={p.vehicleType}
                            color={displayColor(p)}
                            size={38}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-[13px] font-semibold">
                                {vehicleText(p)}
                              </span>
                              <MotionDot motion={p.motion} />
                            </div>
                            <div
                              className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 pr-5 text-[12px]"
                              style={{ color: "var(--dt-text-secondary)" }}
                            >
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {p.driverName || "Chưa gán tài xế"}
                              </span>
                              <span className="inline-flex items-center gap-1 dt-mono">
                                <Gauge className="h-3 w-3" />
                                {Math.round(p.speed)} km/h
                              </span>
                              <span title={fmtDateTime(p.gpsTime)}>
                                {ago(p.gpsTime, now)}
                              </span>
                              {p.activeTripId &&
                                !tripByVehicle.get(p.vehicleId) && (
                                  <span className="inline-flex items-center gap-1 text-brand">
                                    <Route className="h-3 w-3" />
                                    Có chuyến
                                  </span>
                                )}
                            </div>
                            {tripByVehicle.get(p.vehicleId) && (
                              <TripProgressMini
                                trip={tripByVehicle.get(p.vehicleId)!}
                                color={vehicleMapColor(p.vehicleId, p.color)}
                                now={now}
                              />
                            )}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </LeadCard>
          )}
        </div>
      </div>
    </div>
  );
}

/** Thanh tiêu đề màn hình TV: chi nhánh, số xe theo trạng thái, đồng hồ, cỡ hiển thị, thoát */
function TvHeader({
  branchName,
  counts,
  now,
  scale,
  canSmaller,
  canBigger,
  onScale,
  nativeFs,
  onNativeFs,
  onExit,
}: {
  branchName?: string;
  counts: Record<VehicleMotion, number>;
  now: number;
  scale: number;
  canSmaller: boolean;
  canBigger: boolean;
  onScale: (dir: 1 | -1) => void;
  nativeFs: boolean;
  onNativeFs: () => void;
  onExit: () => void;
}) {
  const btn =
    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium disabled:opacity-40";
  const btnStyle = {
    background: "rgb(var(--surface))",
    borderColor: "var(--dt-border)",
  };
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <div className="min-w-0">
        <div className="text-[18px] font-bold leading-tight">
          Tracking{branchName ? ` · ${branchName}` : ""}
        </div>
        <div
          className="text-[12.5px]"
          style={{ color: "var(--dt-text-secondary)" }}
        >
          Vị trí xe realtime · tuyến giao theo phiếu loading
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px]">
        {MOTION_ORDER.map((m) => (
          <span key={m} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: MOTION[m].color }}
            />
            {MOTION[m].label}
            <b className="dt-mono">{counts[m]}</b>
          </span>
        ))}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <span
          className="dt-mono text-[22px] font-bold tabular-nums"
          aria-label="Giờ hiện tại"
        >
          {fmtTime(new Date(now).toISOString())}
        </span>
        <div
          className="inline-flex items-center gap-1"
          role="group"
          aria-label="Cỡ hiển thị"
        >
          <button
            type="button"
            className={btn}
            style={btnStyle}
            disabled={!canSmaller}
            onClick={() => onScale(-1)}
            aria-label="Thu nhỏ cỡ hiển thị"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-11 text-center text-[13px] dt-mono">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            className={btn}
            style={btnStyle}
            disabled={!canBigger}
            onClick={() => onScale(1)}
            aria-label="Phóng to cỡ hiển thị"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        {!nativeFs && (
          <button
            type="button"
            className={btn}
            style={btnStyle}
            onClick={onNativeFs}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Phủ kín màn hình
          </button>
        )}
        <button type="button" className={btn} style={btnStyle} onClick={onExit}>
          <Minimize2 className="h-3.5 w-3.5" />
          Thoát
        </button>
      </div>
    </header>
  );
}

/** Đội xe thu gọn: dải icon màu xe (bấm để chọn xe), chấm trạng thái; nút mở rộng ở trên */
function FleetRail({
  list,
  selectedId,
  hidden,
  onToggleHidden,
  onSelect,
  onExpand,
}: {
  list: VehiclePosition[];
  selectedId: number | null;
  hidden: Set<number>;
  onToggleHidden: (id: number) => void;
  onSelect: (id: number) => void;
  onExpand: () => void;
}) {
  return (
    <section className="dt-panel flex min-w-0 flex-row flex-wrap items-center gap-2 p-2 lg:h-full lg:flex-col lg:flex-nowrap lg:overflow-y-auto">
      <CustomTooltip content="Mở rộng đội xe" delayMs={TOOLTIP_DELAY_MS}>
        <button
          type="button"
          onClick={onExpand}
          className="cursor-pointer rounded-md p-1.5 hover:bg-black/5"
          style={{ color: "var(--dt-text-secondary)" }}
          aria-label="Mở rộng danh sách đội xe"
        >
          <PanelRightOpen className="h-4 w-4" />
        </button>
      </CustomTooltip>
      {list.map((p) => (
        <div
          key={p.vehicleId}
          className="flex flex-col items-center gap-0.5"
          style={{ opacity: hidden.has(p.vehicleId) ? 0.45 : undefined }}
        >
          <CustomTooltip
            content={`${vehicleText(p)} · ${MOTION[p.motion].label}`}
            delayMs={TOOLTIP_DELAY_MS}
          >
            <button
              type="button"
              onClick={() => onSelect(p.vehicleId)}
              aria-label={`${vehicleText(p)} · ${MOTION[p.motion].label}`}
              aria-pressed={p.vehicleId === selectedId}
              className="relative cursor-pointer rounded-full p-0.5"
              style={{
                boxShadow:
                  p.vehicleId === selectedId
                    ? "0 0 0 2px var(--dt-primary)"
                    : undefined,
              }}
            >
              <VehicleTypeIcon
                vehicleType={p.vehicleType}
                color={displayColor(p)}
                size={42}
              />
              <span
                className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-white"
                style={{ background: MOTION[p.motion].color }}
              />
            </button>
          </CustomTooltip>
          <CustomTooltip
            content={
              hidden.has(p.vehicleId)
                ? "Hiện xe trên bản đồ"
                : "Ẩn xe khỏi bản đồ"
            }
            delayMs={TOOLTIP_DELAY_MS}
          >
            <button
              type="button"
              onClick={() => onToggleHidden(p.vehicleId)}
              className="cursor-pointer rounded p-0.5 hover:bg-black/5"
              style={{ color: "var(--dt-text-secondary)" }}
              aria-label={`${hidden.has(p.vehicleId) ? "Hiện" : "Ẩn"} xe ${p.plate} trên bản đồ`}
              aria-pressed={hidden.has(p.vehicleId)}
            >
              {hidden.has(p.vehicleId) ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </CustomTooltip>
        </div>
      ))}
    </section>
  );
}

/** Tiến độ chuyến thu gọn trong thẻ xe: mã phiếu · đã xong/tổng điểm, stepper các điểm (màu xe), điểm kế tiếp + ETA */
function TripProgressMini({
  trip,
  color,
  now,
}: {
  trip: DeliveryTripDetail;
  color: string;
  now: number;
}) {
  const steps = tripSteps(trip, now);
  const current = steps.find((s) => s.state === "current");
  const next = current?.stop;
  const late = !!current?.late;
  return (
    <div className="mt-1.5 text-[11.5px]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1 font-medium">
          <Route className="h-3 w-3 shrink-0" style={{ color }} />
          <span className="truncate dt-mono">{trip.packingLoadingCode}</span>
        </span>
        <span
          className="shrink-0 dt-mono"
          style={{ color: "var(--dt-text-secondary)" }}
        >
          {trip.doneCount}/{trip.stopCount} điểm
        </span>
      </div>
      <TripStepper
        steps={steps}
        color={color}
        className="mt-1.5"
        label={`Tiến độ chuyến ${trip.packingLoadingCode}: ${trip.doneCount}/${trip.stopCount} điểm`}
      />
      <div
        className="mt-1 truncate"
        style={{ color: late ? "#dc2626" : "var(--dt-text-secondary)" }}
      >
        {trip.status === "planned"
          ? `Chờ xuất kho · Đi dự kiến ${fmtTime(trip.plannedDepartAt)}`
          : trip.status === "done"
            ? "Đã hoàn thành chuyến"
            : next && next.kind !== "depot_in"
              ? `Tiếp: ${next.name}${next.plannedArriveAt ? ` · ETA ${fmtTime(next.plannedArriveAt)}` : ""}${late ? " · trễ" : ""}`
              : "Đang về kho"}
      </div>
    </div>
  );
}

function MotionDot({ motion }: { motion: VehicleMotion }) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium"
      style={{ color: MOTION[motion].color }}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ background: MOTION[motion].color }}
      />
      {MOTION[motion].label}
    </span>
  );
}

function Banner({ text }: { text: string }) {
  return (
    <div
      className="rounded-lg px-3 py-2 text-[13px]"
      style={{ background: "rgba(201, 168, 76, 0.14)", color: "#9a7a2a" }}
    >
      {text}
    </div>
  );
}

function SelectedVehicle({
  p,
  now,
  trailCount,
}: {
  p: VehiclePosition;
  now: number;
  trailCount: number | null;
}) {
  return (
    <section className="dt-panel p-3 text-[13px] shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold">
          {vehicleText(p)}
          {p.label && p.label !== p.plate && (
            <span
              className="ml-1.5 font-normal"
              style={{ color: "var(--dt-text-muted)" }}
            >
              ({p.label})
            </span>
          )}
        </div>
        <MotionDot motion={p.motion} />
      </div>
      <div
        className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4"
        style={{ color: "var(--dt-text-secondary)" }}
      >
        <span>Tài xế: {p.driverName || "—"}</span>
        <span className="dt-mono">
          {Math.round(p.speed)} km/h · {Math.round(p.course)}°
        </span>
        <span title={fmtDateTime(p.gpsTime)}>GPS: {ago(p.gpsTime, now)}</span>
        <span>
          Máy: {p.accStatus === 1 ? "Bật" : p.accStatus === 0 ? "Tắt" : "—"}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]">
        <span
          className="inline-flex items-center gap-1"
          style={{ color: "var(--dt-text-muted)" }}
        >
          <MapPin className="h-3.5 w-3.5" />
          <span className="dt-mono">
            {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
          </span>
        </span>
        <span style={{ color: "var(--dt-text-muted)" }}>
          {trailCount == null
            ? "Đang tải vệt đường…"
            : `Vệt ${TRAIL_HOURS} giờ gần nhất: ${Math.min(trailCount, TRAIL_POINTS)} điểm`}
        </span>
        {p.activeTripId && (
          <Link
            href={`/don-hang/tracking?tab=chuyen&trip=${p.activeTripId}`}
            className="inline-flex items-center gap-1 text-brand"
          >
            <Route className="h-3.5 w-3.5" /> Xem chuyến đang chạy
          </Link>
        )}
      </div>
    </section>
  );
}
