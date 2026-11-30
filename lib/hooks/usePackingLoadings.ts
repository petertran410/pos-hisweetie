import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../store/auth";
import { API_URL, apiClient, getAuthHeaders } from "../config/api";

export function usePackingLoadings(params?: any) {
  return useQuery({
    queryKey: ["packing-loadings", params],
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      if (params?.branchId) queryParams.append("branchId", params.branchId);
      if (params?.search) queryParams.append("search", params.search);
      if (params?.pageSize) queryParams.append("pageSize", params.pageSize);
      if (params?.currentItem)
        queryParams.append("currentItem", params.currentItem);

      const res = await fetch(
        `${API_URL}/packing-loadings?${queryParams.toString()}`,
        {
          headers: getAuthHeaders(),
        }
      );
      if (!res.ok) throw new Error("Failed to fetch packing loadings");
      return res.json();
    },
  });
}

export function usePackingLoading(id: number) {
  return useQuery({
    queryKey: ["packing-loading", id],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/packing-loadings/${id}`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Failed to fetch packing loading");
      return res.json();
    },
    enabled: !!id,
  });
}

export function useCreatePackingLoading() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => apiClient.post("/packing-loadings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packing-loadings"] });
      queryClient.invalidateQueries({ queryKey: ["invoices", "for-packing"] });
      queryClient.invalidateQueries({ queryKey: ["consignments-for-packing"] });
    },
  });
}

export function useUpdatePackingLoading() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      apiClient.put(`/packing-loadings/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packing-loadings"] });
    },
  });
}

export function useDeletePackingLoading() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`${API_URL}/packing-loadings/${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        let msg = "Xóa phiếu loading thất bại";
        try {
          const j = await res.json();
          const m = j?.message;
          if (typeof m === "string") msg = m;
          else if (Array.isArray(m)) msg = m.join(", ");
          else if (typeof m?.message === "string") msg = m.message;
        } catch {}
        throw new Error(msg);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packing-loadings"] });
    },
  });
}

export function useResendPackingLoadingLark() {
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(
        `${API_URL}/packing-loadings/${id}/resend-lark`,
        {
          method: "POST",
          headers: getAuthHeaders(),
        }
      );
      if (!res.ok) {
        let message = "Gửi lại thông báo loading lên Lark thất bại";
        try {
          const body = await res.json();
          if (body?.message) message = body.message;
        } catch {
          // ignore parse error
        }
        throw new Error(message);
      }
      return res.json();
    },
  });
}

export async function uploadPackingLoadingImage(file: File): Promise<string> {
  const token = useAuthStore.getState().token;
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_URL}/upload/image?subfolder=loading`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  if (!res.ok) throw new Error("Upload failed");
  const result = await res.json();
  return result.url;
}

export async function uploadPackingLoadingImages(
  files: File[],
  // Ảnh ký gửi lưu riêng sang folder ky-gui để không lẫn với báo đơn hóa đơn.
  subfolder: string = "loading"
): Promise<{ urls: string[]; errors: { originalname: string; reason: string }[] }> {
  const token = useAuthStore.getState().token;
  const formData = new FormData();
  files.forEach((f) => formData.append("files", f));
  const res = await fetch(
    `${API_URL}/upload/images?subfolder=${encodeURIComponent(subfolder)}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    }
  );
  if (!res.ok) throw new Error("Upload failed");
  const result = await res.json();
  return {
    urls: result.items.map((it: { url: string }) => it.url),
    errors: result.errors ?? [],
  };
}

export interface LoadingVehicleOption {
  id: number;
  plate: string;
  label: string;
  vehicleType: string;
}

/** Xe chọn được cho phiếu loading: xe đang dùng của chi nhánh */
export function useLoadingVehicleOptions(branchId: number) {
  return useQuery<LoadingVehicleOption[]>({
    queryKey: ["packing-loading-vehicle-options", branchId],
    queryFn: async () => {
      const res = await fetch(
        `${API_URL}/packing-loadings/vehicle-options?branchId=${branchId}`,
        { headers: getAuthHeaders() }
      );
      if (!res.ok) throw new Error("Không tải được danh sách xe");
      return res.json();
    },
    enabled: branchId > 0,
  });
}
