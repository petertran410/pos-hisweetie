import { apiClient } from "@/lib/config/api";
import type {
  DeliveryTripDetail,
  DeliveryTripListItem,
  GpsDevice,
  GpsTrailPoint,
  MissingCarrierCustomer,
  TrackingRuntimeAction,
  TrackingRuntimeStatus,
  TripStatus,
  VehiclePosition,
} from "@/lib/types/vehicleTracking";

export type TrailParams = { vehicleId: number; from: string; to: string };
export type TripListParams = {
  branchId?: number;
  date: string;
  status?: TripStatus;
};

/** Module Tracking — hợp đồng endpoint ở lib/types/vehicleTracking.ts */
export const vehicleTrackingApi = {
  positions: (branchId?: number): Promise<VehiclePosition[]> =>
    apiClient.get("/vehicle-tracking/positions", { branchId }),
  trail: (p: TrailParams): Promise<GpsTrailPoint[]> =>
    apiClient.get("/vehicle-tracking/trail", p),
  runtime: (): Promise<TrackingRuntimeStatus> =>
    apiClient.get("/vehicle-tracking/runtime"),
  runtimeAction: (
    body: TrackingRuntimeAction,
  ): Promise<TrackingRuntimeStatus> =>
    apiClient.post("/vehicle-tracking/runtime", body),
  devices: (): Promise<GpsDevice[]> =>
    apiClient.get("/vehicle-tracking/devices"),
  assignDevice: (body: {
    imei: string;
    vehicleId: number | null;
  }): Promise<GpsDevice> =>
    apiClient.post("/vehicle-tracking/devices/assign", body),
  setVehicleColor: (body: {
    vehicleId: number;
    color: string | null;
  }): Promise<{ vehicleId: number; color: string | null }> =>
    apiClient.post("/vehicle-tracking/vehicles/color", body),
};

export const deliveryTripsApi = {
  list: (p: TripListParams): Promise<DeliveryTripListItem[]> =>
    apiClient.get("/delivery-trips", p),
  detail: (id: number): Promise<DeliveryTripDetail> =>
    apiClient.get(`/delivery-trips/${id}`),
  // Gọi TrackAsia (ma trận + chỉ đường) → chừa thời gian
  replan: (id: number): Promise<DeliveryTripDetail> =>
    apiClient.post(`/delivery-trips/${id}/replan`, {}, 60_000),
  forceComplete: (id: number, note?: string): Promise<DeliveryTripDetail> =>
    apiClient.post(`/delivery-trips/${id}/force-complete`, { note }),
  reorder: (id: number, stopIds: number[]): Promise<DeliveryTripDetail> =>
    apiClient.post(`/delivery-trips/${id}/reorder`, { stopIds }, 60_000),
  setLocation: (
    stopId: number,
    body: { lat: number; lng: number },
  ): Promise<DeliveryTripDetail> =>
    apiClient.patch(`/delivery-trips/stops/${stopId}/location`, body),
  skip: (stopId: number, skipped: boolean): Promise<DeliveryTripDetail> =>
    apiClient.post(`/delivery-trips/stops/${stopId}/skip`, { skipped }),
  // Gắn chành + chuyển chứng từ sang giao chành rồi lập lại kế hoạch (TrackAsia) → chừa thời gian
  assignCarrier: (
    stopId: number,
    carrierId: number,
  ): Promise<DeliveryTripDetail> =>
    apiClient.post(
      `/delivery-trips/stops/${stopId}/carrier`,
      { carrierId },
      60_000,
    ),
  missingCarriers: (branchId?: number): Promise<MissingCarrierCustomer[]> =>
    apiClient.get("/delivery-trips/missing-carriers", { branchId }),
};
