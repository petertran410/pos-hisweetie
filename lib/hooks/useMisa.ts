import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { misaApi, MisaBuyerOverride, MisaBulkVoucherResult } from "../api/misa";
import { toast } from "sonner";
import { runChunkedMisaPush, type ChunkedPushSummary } from "./misaBulkPush";

export type MisaBulkPushSummary = ChunkedPushSummary<
  MisaBulkVoucherResult["results"][number]
>;

/** Danh sách nhân viên phụ trách (Misa) cho dropdown filter */
export function useMisaEmployees(enabled: boolean = true) {
  return useQuery({
    queryKey: ["misa-employees"],
    queryFn: () => misaApi.getEmployees(),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

/** Invalidate cả list + totals của trang hóa đơn VAT sau mỗi thao tác Misa */
function useInvalidateVat() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["invoices-vat"] });
    queryClient.invalidateQueries({ queryKey: ["invoices-vat-totals"] });
  };
}

/** Đẩy 1 hóa đơn lên Misa */
export function useCreateVoucher() {
  const invalidate = useInvalidateVat();
  return useMutation({
    mutationFn: (vars: {
      invoiceCode: string;
      buyerOverride?: MisaBuyerOverride;
      force?: boolean;
    }) => misaApi.createVoucher(vars.invoiceCode, vars.buyerOverride, vars.force),
    onSuccess: (res) => {
      if (res.success) {
        toast.success("Đã gửi hóa đơn vào hàng đợi Misa");
      } else {
        toast.error(res.message || "Đẩy hóa đơn lên Misa thất bại");
      }
      invalidate();
    },
    onError: (error: any) => {
      toast.error(error?.message || "Đẩy hóa đơn lên Misa thất bại");
    },
  });
}

/** Đẩy 1 phiếu chuyển hàng lên Misa (chứng từ Chuyển kho) */
export function useCreateTransferVoucher() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { transferCode: string; force?: boolean }) =>
      misaApi.createTransferVoucher(vars.transferCode, vars.force),
    onSuccess: (res) => {
      if (res.success) {
        toast.success("Đã gửi phiếu chuyển hàng vào hàng đợi Misa");
      } else {
        toast.error(res.message || "Đẩy phiếu chuyển hàng lên Misa thất bại");
      }
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
    },
    onError: (error: Error) => {
      toast.error(error?.message || "Đẩy phiếu chuyển hàng lên Misa thất bại");
    },
  });
}

/** Xóa chứng từ Chuyển kho Misa của 1 phiếu chuyển hàng */
export function useDeleteTransferVoucher() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (transferCode: string) =>
      misaApi.deleteTransferVoucher(transferCode),
    onSuccess: (res) => {
      if (res.success) {
        toast.success(res.message || "Đã xóa chứng từ Misa");
      } else {
        toast.error(res.message || "Xóa chứng từ Misa thất bại");
      }
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
    },
    onError: (error: Error) => {
      toast.error(error?.message || "Xóa chứng từ Misa thất bại");
    },
  });
}

/** Retry các hóa đơn đẩy Misa bị FAILED */
export function useRetryVouchers() {
  const invalidate = useInvalidateVat();
  return useMutation({
    mutationFn: () => misaApi.retryVouchers(),
    onSuccess: (res) => {
      if (res.success) {
        toast.success(
          `Đã retry ${res.retriedCount ?? 0} hóa đơn thành công`
        );
      } else {
        toast.error(res.message || "Retry thất bại");
      }
      invalidate();
    },
    onError: (error: any) => {
      toast.error(error?.message || "Retry thất bại");
    },
  });
}

/** Xóa đề nghị sinh chứng từ Misa theo mã hóa đơn */
export function useDeleteVoucher() {
  const invalidate = useInvalidateVat();
  return useMutation({
    mutationFn: (invoiceCode: string) => misaApi.deleteVoucher(invoiceCode),
    onSuccess: (res) => {
      if (res.success) {
        toast.success(res.message || "Xóa chứng từ Misa thành công");
      } else {
        toast.error(res.message || "Xóa chứng từ Misa thất bại");
      }
      invalidate();
    },
    onError: (error: any) => {
      toast.error(error?.message || "Xóa chứng từ Misa thất bại");
    },
  });
}

/** Đẩy hàng loạt hóa đơn lên Misa theo danh sách mã */
export function useCreateVouchersBulk() {
  const invalidate = useInvalidateVat();
  return useMutation({
    mutationFn: async (vars: {
      invoiceCodes: string[];
      buyerOverrides?: Record<string, MisaBuyerOverride>;
      /** Bấm Dừng → không gửi lô kế tiếp (lô đang chạy vẫn chạy cho xong). */
      signal?: AbortSignal;
    }): Promise<MisaBulkPushSummary> =>
      runChunkedMisaPush(
        vars.invoiceCodes,
        async (chunk, timeoutMs) => {
          const chunkOverrides: Record<string, MisaBuyerOverride> = {};
          for (const code of chunk) {
            const override = vars.buyerOverrides?.[code];
            if (override) chunkOverrides[code] = override;
          }
          const res = await misaApi.createVouchersBulk(
            chunk,
            chunkOverrides,
            undefined,
            timeoutMs
          );
          return res.results;
        },
        { unit: "hóa đơn", signal: vars.signal }
      ),
    onSuccess: (summary) => {
      const successCount = summary.results.filter((r) => r.success).length;
      if (summary.stoppedByUser) {
        toast.info(
          `Đã dừng: gửi ${successCount}/${summary.total} hóa đơn vào hàng đợi Misa`
        );
      } else if (successCount === summary.total) {
        toast.success(
          `Đã gửi ${successCount}/${summary.total} hóa đơn vào hàng đợi Misa`
        );
      } else if (successCount > 0) {
        // Không dùng màu xanh khi còn hóa đơn chưa gửi được, tránh hiểu nhầm.
        toast.warning(
          `Đã gửi ${successCount}/${summary.total} hóa đơn vào hàng đợi Misa, ${summary.total - successCount} chưa gửi được`
        );
      } else {
        toast.error(`Chưa gửi được hóa đơn nào trong ${summary.total} hóa đơn`);
      }
      invalidate();
    },
    onError: (error: any) => {
      toast.error(error?.message || "Đẩy hàng loạt thất bại");
    },
  });
}

/** Đồng bộ toàn bộ danh mục Misa về database */
export function useSyncMisaDictionary() {
  return useMutation({
    mutationFn: () => misaApi.syncDictionary(),
    onSuccess: (res) => {
      if (res.success) {
        const d = res.data;
        const detail = d
          ? ` (Hàng hóa: ${d.inventoryItems}, Kho: ${d.stocks}, Đối tượng: ${d.accountObjects}, Đơn vị: ${d.organizationUnits})`
          : "";
        toast.success(`${res.message || "Đồng bộ danh mục Misa thành công"}${detail}`);
      } else {
        toast.error(res.message || "Đồng bộ danh mục Misa thất bại");
      }
    },
    onError: (error: any) => {
      toast.error(error?.message || "Đồng bộ danh mục Misa thất bại");
    },
  });
}
