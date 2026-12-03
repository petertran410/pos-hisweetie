import { useMemo } from "react";
import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import {
  deliveryTripsApi,
  vehicleTrackingApi,
  type TrailParams,
  type TripListParams,
} from "@/lib/api/vehicleTracking";
import type {
  DeliveryTripDetail,
  GpsDevice,
  TrackingRuntimeAction,
} from "@/lib/types/vehicleTracking";

/** Khoá cache (useRealtimeSync cập nhật theo socket) */
export const VT_KEY = "vehicle-tracking";
export const TRIP_KEY = "delivery-trips";
export const positionsKey = (branchId: number | null) =>
  [VT_KEY, "positions", branchId ?? null] as const;
export const tripDetailKey = (id: number) => [TRIP_KEY, "detail", id] as const;

/** Vị trí xe: socket cập nhật cache, refetch 30 giây phòng mất socket */
export function usePositions(branchId: number | null) {
  return useQuery({
    queryKey: positionsKey(branchId),
    queryFn: () => vehicleTrackingApi.positions(branchId ?? undefined),
    refetchInterval: 30_000,
    retry: false,
  });
}

export function useTrail(params: TrailParams | null) {
  return useQuery({
    queryKey: [VT_KEY, "trail", params],
    queryFn: () => vehicleTrackingApi.trail(params!),
    enabled: !!params,
    staleTime: 30_000,
    retry: false,
  });
}

/**
 * Đường xe thực đi (vệt GPS từ lúc rời kho) của các chuyến đang chạy → vẽ nét liền "đã đi" kể cả khi xe lệch
 * khỏi lộ trình. Map theo tripId, điểm [lat, lng] theo giờ GPS tăng dần.
 */
export function useTripTrails(
  trips: {
    id: number;
    status: string;
    actualDepartAt: string | null;
    vehicle: { id: number };
  }[],
) {
  const running = trips.filter(
    (t) => t.status === "running" && !!t.actualDepartAt,
  );
  const queries = useQueries({
    queries: running.map((t) => ({
      queryKey: [VT_KEY, "trip-trail", t.id, t.vehicle.id, t.actualDepartAt],
      queryFn: () =>
        vehicleTrackingApi.trail({
          vehicleId: t.vehicle.id,
          from: t.actualDepartAt!,
          to: new Date().toISOString(),
        }),
      refetchInterval: 60_000,
      staleTime: 30_000,
      retry: false,
    })),
  });
  const version =
    running.map((t) => t.id).join(",") +
    "|" +
    queries.map((q) => q.dataUpdatedAt).join(",");
  return useMemo(() => {
    const out = new Map<number, [number, number][]>();
    running.forEach((t, i) => {
      const data = queries[i]?.data;
      if (data && data.length > 1)
        out.set(
          t.id,
          data.map((p) => [p.lat, p.lng]),
        );
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

export function useTrackingRuntime(enabled = true) {
  return useQuery({
    queryKey: [VT_KEY, "runtime"],
    queryFn: vehicleTrackingApi.runtime,
    enabled,
    refetchInterval: 15_000,
    retry: false,
  });
}

export function useTrackingRuntimeAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TrackingRuntimeAction) =>
      vehicleTrackingApi.runtimeAction(body),
    onSuccess: (status) => qc.setQueryData([VT_KEY, "runtime"], status),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useGpsDevices(enabled = true) {
  return useQuery({
    queryKey: [VT_KEY, "devices"],
    queryFn: vehicleTrackingApi.devices,
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

/** Đổi màu xe trên bản đồ: cập nhật cache thiết bị tại chỗ (không gọi lại VN Track), làm mới vị trí */
export function useSetVehicleColor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: vehicleTrackingApi.setVehicleColor,
    onSuccess: (r) => {
      qc.setQueryData<GpsDevice[]>([VT_KEY, "devices"], (list) =>
        list?.map((d) =>
          d.vehicleId === r.vehicleId ? { ...d, vehicleColor: r.color } : d,
        ),
      );
      qc.invalidateQueries({ queryKey: [VT_KEY, "positions"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useAssignDevice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: vehicleTrackingApi.assignDevice,
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: [VT_KEY] });
      toast.success(
        d.vehiclePlate
          ? `Đã gán ${d.deviceName} cho xe ${d.vehiclePlate}`
          : `Đã bỏ gán ${d.deviceName}`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeliveryTrips(params: TripListParams) {
  return useQuery({
    queryKey: [TRIP_KEY, "list", params],
    queryFn: () => deliveryTripsApi.list(params),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    retry: false,
  });
}

export function useDeliveryTrip(id: number | null) {
  return useQuery({
    queryKey: tripDetailKey(id ?? 0),
    queryFn: () => deliveryTripsApi.detail(id!),
    enabled: !!id,
    refetchInterval: (q) =>
      q.state.data && ["planned", "running"].includes(q.state.data.status)
        ? 60_000
        : false,
    retry: false,
  });
}

export function useMissingCarriers(branchId: number | null) {
  return useQuery({
    queryKey: [TRIP_KEY, "missing-carriers", branchId ?? null],
    queryFn: () => deliveryTripsApi.missingCarriers(branchId ?? undefined),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** Thao tác trên chuyến (manage): kết quả là chi tiết chuyến mới → ghi thẳng vào cache */
export function useTripAction<V>(
  fn: (v: V) => Promise<DeliveryTripDetail>,
  success: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (trip) => {
      if (trip?.id) qc.setQueryData(tripDetailKey(trip.id), trip);
      qc.invalidateQueries({ queryKey: [TRIP_KEY, "list"] });
      toast.success(success);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
