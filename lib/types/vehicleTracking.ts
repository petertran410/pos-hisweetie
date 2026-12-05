/**
 * Module Tracking (plan v3.1) — HỢP ĐỒNG API giữa backend và frontend.
 * Backend: src/vehicle-tracking/* (NestJS). Mọi thời gian là chuỗi ISO (UTC). Toạ độ WGS84.
 * Quyền: vehicle_tracking:view (đọc) / vehicle_tracking:manage (ghi, cấu hình), theo chi nhánh (header x-branch-id).
 *
 * ── Nguồn GPS ───────────────────────────────────────────────────────────────
 * GET  /vehicle-tracking/positions?branchId=        (view)   → VehiclePosition[]  (xe đang dùng có gán GPS của chi nhánh)
 * GET  /vehicle-tracking/trail?vehicleId=&from=&to= (view)   → GpsTrailPoint[]    (tối đa 5.000 điểm, theo gpsTime tăng dần)
 * GET  /vehicle-tracking/runtime                    (manage) → TrackingRuntimeStatus
 * POST /vehicle-tracking/runtime                    (manage) body TrackingRuntimeAction → TrackingRuntimeStatus
 * GET  /vehicle-tracking/devices                    (manage) → GpsDevice[]          (lấy trực tiếp từ VN Track, mọi tài khoản trong cây)
 * POST /vehicle-tracking/devices/assign             (manage) body { imei, vehicleId | null } → GpsDevice  (gán / bỏ gán thiết bị cho xe)
 * POST /vehicle-tracking/vehicles/color             (manage) body { vehicleId, color: "#rrggbb" | null } → { vehicleId, color }
 * Socket.io event "vehicle.positions" → VehiclePositionsEvent (room theo chi nhánh có quyền view)
 *
 * ── Chuyến giao hàng ───────────────────────────────────────────────────────
 * GET   /delivery-trips?branchId=&date=YYYY-MM-DD&status= (view)   → DeliveryTripListItem[]  (date theo giờ VN của plannedDepartAt)
 * GET   /delivery-trips/:id                               (view)   → DeliveryTripDetail
 * POST  /delivery-trips/:id/replan                        (manage) → DeliveryTripDetail
 * POST  /delivery-trips/:id/reorder                       (manage) body { stopIds: number[] } (các điểm customer/carrier, thứ tự mới) → DeliveryTripDetail
 * PATCH /delivery-trips/stops/:stopId/location            (manage) body { lat, lng } → DeliveryTripDetail
 * POST  /delivery-trips/stops/:stopId/skip                (manage) body { skipped: boolean } → DeliveryTripDetail
 * GET   /delivery-trips/missing-carriers?branchId=        (view)   → MissingCarrierCustomer[] (khách có điểm chành không còn trong chuyến 30 ngày, hiện không gắn chành)
 * Socket.io event "delivery_trip.changed" → { tripId, branchId }
 *
 * ── Khách hàng ─────────────────────────────────────────────────────────────
 * Cập nhật khách (API customers hiện có) nhận thêm `carrierId: number | null`; chi tiết khách trả `carrierId` + `carrier { id, code, name, destinationArea }`.
 */

export type VehicleMotion = "moving" | "stopped" | "acc_off" | "offline";

export interface VehiclePosition {
  vehicleId: number;
  branchId: number;
  plate: string;
  label: string;
  vehicleType: string;
  /** Màu xe trên bản đồ (#rrggbb); null = màu mặc định theo id (vehicleMapColor) */
  color: string | null;
  driverName: string | null;
  imei: string;
  lat: number;
  lng: number;
  speed: number;
  course: number;
  accStatus: number | null;
  gpsTime: string;
  heartTime: string | null;
  motion: VehicleMotion;
  /** Chuyến đang chạy / sắp chạy của xe (nếu có) */
  activeTripId: number | null;
}

export interface VehiclePositionsEvent {
  branchId: number;
  positions: VehiclePosition[];
}

export interface GpsTrailPoint {
  lat: number;
  lng: number;
  speed: number;
  course: number;
  accStatus: number | null;
  gpsTime: string;
}

export interface TrackingRuntimeStatus {
  enabled: boolean;
  paused: boolean;
  leader: string | null;
  leaderAlive: boolean;
  tokenSource: "manual" | "login" | null;
  tokenAt: string | null;
  loginConfigured: boolean;
  /** Mốc làm mới token định kỳ kế tiếp (06:00 / 20:00 giờ VN); null khi chưa cấu hình đăng nhập */
  nextRefreshAt: string | null;
  lastPollAt: string | null;
  lastOkAt: string | null;
  consecutiveFailures: number;
  lastError: string | null;
  lastLoginAt: string | null;
  loginsToday: number;
  maxLoginsPerDay: number;
  trackedVehicles: number;
  customerTree: { customerId: number; name: string; deviceCount: number }[];
}

export type TrackingRuntimeAction =
  | { action: "pause" }
  | { action: "resume" }
  | { action: "set_token"; token: string }
  | { action: "refresh_token" };

export interface GpsDevice {
  imei: string;
  deviceName: string;
  vntrackCustomerId: number;
  vntrackCustomerName: string;
  vehicleId: number | null;
  vehiclePlate: string | null;
  vehicleColor: string | null;
  lastGpsTime: string | null;
}

export type TripStatus = "planned" | "running" | "done" | "cancelled";
export type PlanStatus = "pending" | "ok" | "partial" | "failed";
export type StopKind = "depot_out" | "customer" | "carrier" | "depot_in";
export type StopStatus = "pending" | "arrived" | "departed" | "skipped";

export interface DeliveryTripListItem {
  id: number;
  packingLoadingId: number;
  packingLoadingCode: string;
  /** Người tạo phiếu loading của chuyến */
  loadingCreator: { name: string; avatar: string | null } | null;
  branchId: number;
  vehicle: {
    id: number;
    plate: string;
    vehicleType: string;
    hasGps: boolean;
    /** Màu bản đồ đã cấu hình (null → bảng màu mặc định theo id xe) */
    color: string | null;
  };
  driverName: string | null;
  status: TripStatus;
  planStatus: PlanStatus;
  planError: string | null;
  plannedDepartAt: string;
  actualDepartAt: string | null;
  actualReturnAt: string | null;
  plannedDistanceM: number | null;
  plannedDurationS: number | null;
  stopCount: number;
  doneCount: number;
  flaggedCount: number;
  /** Phút trễ lớn nhất của điểm chưa tới (âm = sớm), null nếu chưa có ETA */
  maxDelayMin: number | null;
  /** Sự kiện mới nhất */
  lastEvent: { type: string; at: string } | null;
  /** Điểm dừng dạng gọn (theo seq) cho stepper tiến độ */
  steps: TripStepStop[];
  /** Phí vào chành dự kiến (VNĐ) theo loại xe; null = chuyến không vào chành */
  entryFee: number | null;
  /** Số lần vào chành chưa có biểu phí cho loại xe (tổng đang thiếu) */
  entryFeeMissing: number;
}

export type TripStepStop = Pick<
  DeliveryTripStop,
  | "id"
  | "seq"
  | "kind"
  | "name"
  | "status"
  | "flag"
  | "actualLegDistanceM"
  | "actualLegDurationS"
  | "plannedArriveAt"
  | "actualArriveAt"
  | "deliveredAt"
>;

export interface StopCarrierOption {
  id: number;
  code: string;
  name: string;
  destinationArea: string;
  yard: string | null;
  pickupAddress: string | null;
  customerId: number;
  isDefault: boolean;
}

export interface StopPackingSlip {
  id: number;
  code: string;
  createdAt: string;
  creatorName: string | null;
  numberOfPackages: number;
  /** cash | transfer */
  paymentMethod: string;
  cashAmount: number;
  note: string | null;
  imageCount: number;
  /** Mã hoá đơn / ký gửi của điểm mà báo đơn này báo */
  docs: string[];
}

export interface DeliveryTripStop {
  id: number;
  /** Thứ tự hiện hành (đã tối ưu lại theo thực tế nếu xe đến sai thứ tự) */
  seq: number;
  /** Thứ tự theo lộ trình kế hoạch ban đầu (lúc xuất kho); null = chuyến chưa rời kho */
  plannedSeq: number | null;
  seqSource: number;
  kind: StopKind;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  radiusM: number;
  dwellMin: number;
  geocodeStatus: "ok" | "approx" | "missing" | "manual" | null;
  flag: "no_carrier" | "no_coords" | null;
  customerId: number | null;
  carrierId: number | null;
  /** Khách của điểm theo hoá đơn / ký gửi (điểm có thể gộp nhiều khách) */
  customers: { id: number; code: string; name: string }[];
  /** Chành của điểm chành */
  carrier: { id: number; code: string; name: string } | null;
  /** Điểm giao tận nơi nằm ngoài TP.HCM cũ (Kho Sài Gòn) / Hà Nội cũ (Kho Hà Nội) → nên giao qua chành */
  outOfArea: boolean;
  /** Tỉnh (trước sáp nhập) của địa chỉ khách — gợi ý tìm chành; chỉ có ở điểm cần gắn chành */
  province: string | null;
  /** Chành cùng chi nhánh khách của điểm đã gắn (★ trước) — chỉ có ở điểm cần gắn chành */
  customerCarriers: StopCarrierOption[];
  invoices: { id: number; code: string }[];
  consignments: { id: number; code: string }[];
  /** Báo đơn giao hàng (chưa huỷ) của hoá đơn / ký gửi ở điểm này, theo giờ tạo */
  packingSlips: StopPackingSlip[];
  legDistanceM: number | null;
  legDurationS: number | null;
  /** Chặng thực tế đã đi tới điểm này (GPS); chưa tới → null */
  actualLegDistanceM: number | null;
  actualLegDurationS: number | null;
  plannedArriveAt: string | null;
  plannedDepartAt: string | null;
  actualArriveAt: string | null;
  actualDepartAt: string | null;
  deliveredAt: string | null;
  status: StopStatus;
  /** Phí vào chành (điểm chành, theo loại xe); null = không phải chành / chưa có biểu phí */
  entryFee: number | null;
  /** Chành cùng bến với điểm đã tính phí trước đó (seq điểm đó) → không tính lại */
  entryFeeSharedWith: number | null;
}

export interface DeliveryTripEvent {
  id: number;
  stopId: number | null;
  type: string;
  at: string;
  detail: Record<string, unknown> | null;
}

/** Điểm trong 1 phiên bản lộ trình (chỉ điểm khách / chành; kho đầu / cuối ngầm hiểu) */
export interface RouteVersionStop {
  stopId: number;
  seq: number;
  kind: StopKind;
  name: string;
  plannedArriveAt: string | null;
}

/** Lịch sử lộ trình: bản 0 = kế hoạch lúc xuất kho, 1.. = mỗi lần tự tối ưu lại khi xe đến sai thứ tự */
export interface DeliveryTripRouteVersion {
  id: number;
  version: number;
  kind: "planned" | "optimized";
  triggerStopId: number | null;
  expectedStopId: number | null;
  stops: RouteVersionStop[];
  distanceM: number | null;
  durationS: number | null;
  createdAt: string;
}

export interface DeliveryTripDetail extends DeliveryTripListItem {
  routingProfile: "car" | "moto" | "truck" | null;
  /** Polyline Google encoded (precision 5) */
  routeGeometry: string | null;
  savingM: number | null;
  savingS: number | null;
  stops: DeliveryTripStop[];
  events: DeliveryTripEvent[];
  routeVersions: DeliveryTripRouteVersion[];
}

export interface MissingCarrierCustomer {
  customerId: number;
  customerCode: string | null;
  customerName: string;
  address: string | null;
  lastTripAt: string;
}
