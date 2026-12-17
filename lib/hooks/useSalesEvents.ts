import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { salesEventsApi } from "@/lib/api/salesEvents";
import type { SalesEventInput } from "@/lib/types/sales-event";

export function useSalesEvents() {
  return useQuery({
    queryKey: ["salesEvents"],
    queryFn: () => salesEventsApi.getAll(),
  });
}

export function useSalesEventTransferOptions(branchId?: number) {
  return useQuery({
    queryKey: ["salesEventTransferOptions", branchId],
    queryFn: () => salesEventsApi.getTransferOptions(branchId!),
    enabled: !!branchId,
  });
}

/** Tìm hóa đơn chưa hủy theo mã để làm hàng nguồn của sự kiện. */
export function useSalesEventInvoiceOptions(search: string) {
  return useQuery({
    queryKey: ["salesEventInvoiceOptions", search],
    queryFn: () => salesEventsApi.getInvoiceOptions(search),
    enabled: search.trim().length >= 3,
  });
}

/**
 * Tồn phiếu của sự kiện (nhận − đã bán − đơn đang giữ).
 * Đang sửa đơn/hóa đơn (hoặc tạo HĐ từ đơn) → truyền exclude để tồn đã cộng lại SL của chính chứng từ đó.
 */
export function useSalesEventStock(
  id?: number | null,
  opts?: { excludeOrderId?: number; excludeInvoiceId?: number },
) {
  return useQuery({
    queryKey: [
      "salesEventStock",
      id,
      opts?.excludeOrderId ?? null,
      opts?.excludeInvoiceId ?? null,
    ],
    queryFn: () => salesEventsApi.getStock(id!, opts),
    enabled: !!id,
    staleTime: 10_000,
    // Nhiều thu ngân cùng bán ở sự kiện → tự làm mới tồn phiếu
    refetchInterval: 30_000,
  });
}

/** Sự kiện đang bật của (khách, chi nhánh) — trang bán hàng. */
export function useActiveSalesEvent(customerId?: number | null, branchId?: number | null) {
  return useQuery({
    queryKey: ["salesEventActive", customerId ?? null, branchId ?? null],
    queryFn: () => salesEventsApi.getActive(customerId!, branchId!),
    enabled: !!customerId && !!branchId,
    staleTime: 60_000,
  });
}

export function useSaveSalesEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: SalesEventInput }) =>
      id ? salesEventsApi.update(id, data) : salesEventsApi.create(data),
    onSuccess: (_r, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["salesEvents"] });
      queryClient.invalidateQueries({ queryKey: ["salesEventActive"] });
      toast.success(id ? "Đã cập nhật sự kiện" : "Đã tạo sự kiện");
    },
    onError: (e: Error) => toast.error(e.message || "Lưu sự kiện thất bại"),
  });
}

export function useToggleSalesEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      salesEventsApi.update(id, { isActive }),
    onSuccess: (_r, { isActive }) => {
      queryClient.invalidateQueries({ queryKey: ["salesEvents"] });
      queryClient.invalidateQueries({ queryKey: ["salesEventActive"] });
      toast.success(isActive ? "Đã bật sự kiện" : "Đã tắt sự kiện");
    },
    onError: (e: Error) => toast.error(e.message || "Cập nhật thất bại"),
  });
}

export function useDeleteSalesEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => salesEventsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["salesEvents"] });
      queryClient.invalidateQueries({ queryKey: ["salesEventActive"] });
      toast.success("Đã xóa sự kiện");
    },
    onError: (e: Error) => toast.error(e.message || "Xóa thất bại"),
  });
}
