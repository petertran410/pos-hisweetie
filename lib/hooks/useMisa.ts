import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { misaApi, MisaBuyerOverride, MisaBulkVoucherResult } from "../api/misa";
import { toast } from "sonner";

// Đẩy hàng loạt theo lô nhỏ: backend gửi tuần tự, nghỉ giữa các hóa đơn và tự
// thử lại khi MISA chập chờn, nên mỗi lô cần thời gian. Mỗi request tối đa 90s
// (dưới giới hạn 100s của Cloudflare).
const BULK_CHUNK_SIZE = 5;
const BULK_CHUNK_TIMEOUT_MS = 90_000;
// Một lô lỗi kết nối/timeout (backend có thể vẫn đang xử lý lô đó): nghỉ rồi
// chạy tiếp, để đợt đẩy dài (hàng nghìn hóa đơn) không dừng vì 1 lần chập chờn.
// Chỉ dừng hẳn khi nhiều lô liên tiếp đều lỗi (mạng/MISA đang có sự cố) để
// không dồn request lên MISA.
const BULK_FAILED_CHUNK_PAUSE_MS = 30_000;
const BULK_MAX_CONSECUTIVE_FAILED_CHUNKS = 3;

/** Chờ `ms`, kết thúc sớm nếu người dùng bấm Dừng. */
function waitOrAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
}

export interface MisaBulkPushSummary {
  total: number;
  results: MisaBulkVoucherResult["results"];
  /** Lô bị lỗi kết nối/timeout: backend có thể vẫn đang xử lý, chưa rõ kết quả. */
  unknownCodes: string[];
  /** Lý do lỗi của lô chứa từng mã trong `unknownCodes`. */
  unknownReasons: Record<string, string>;
  /** Các hóa đơn chưa gửi vì đã dừng (lỗi liên tiếp hoặc người dùng bấm Dừng). */
  notSentCodes: string[];
  /** Lỗi của lô gần nhất bị lỗi. */
  stopError: string | null;
  /** Người dùng bấm Dừng giữa chừng. */
  stoppedByUser: boolean;
}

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
    }): Promise<MisaBulkPushSummary> => {
      const codes = vars.invoiceCodes;
      const summary: MisaBulkPushSummary = {
        total: codes.length,
        results: [],
        unknownCodes: [],
        unknownReasons: {},
        notSentCodes: [],
        stopError: null,
        stoppedByUser: false,
      };
      const progressText = (done: number) =>
        `Đang đẩy ${done}/${codes.length} hóa đơn lên Misa…`;
      const toastId = toast.loading(progressText(0));
      let consecutiveFailures = 0;

      try {
        for (let i = 0; i < codes.length; i += BULK_CHUNK_SIZE) {
          if (vars.signal?.aborted) {
            summary.stoppedByUser = true;
            summary.notSentCodes = codes.slice(i);
            break;
          }
          const chunk = codes.slice(i, i + BULK_CHUNK_SIZE);
          const chunkOverrides: Record<string, MisaBuyerOverride> = {};
          for (const code of chunk) {
            const override = vars.buyerOverrides?.[code];
            if (override) chunkOverrides[code] = override;
          }

          try {
            const res = await misaApi.createVouchersBulk(
              chunk,
              chunkOverrides,
              undefined,
              BULK_CHUNK_TIMEOUT_MS
            );
            summary.results.push(...res.results);
            consecutiveFailures = 0;
          } catch (error) {
            // Lô lỗi kết nối có thể vẫn đang chạy ở backend → chưa rõ kết quả.
            const reason =
              error instanceof Error && error.message
                ? error.message
                : "Lỗi kết nối";
            summary.stopError = reason;
            summary.unknownCodes.push(...chunk);
            for (const code of chunk) summary.unknownReasons[code] = reason;
            consecutiveFailures++;

            if (consecutiveFailures >= BULK_MAX_CONSECUTIVE_FAILED_CHUNKS) {
              summary.notSentCodes = codes.slice(i + BULK_CHUNK_SIZE);
              break;
            }

            // Nghỉ cho backend xử lý xong lô đó / MISA ổn lại rồi chạy tiếp.
            const done = Math.min(i + BULK_CHUNK_SIZE, codes.length);
            toast.loading(
              `Lô lỗi (${reason}), nghỉ ${BULK_FAILED_CHUNK_PAUSE_MS / 1000} giây rồi chạy tiếp… ${done}/${codes.length}`,
              { id: toastId }
            );
            await waitOrAbort(BULK_FAILED_CHUNK_PAUSE_MS, vars.signal);
            continue;
          }

          toast.loading(
            progressText(Math.min(i + BULK_CHUNK_SIZE, codes.length)),
            { id: toastId }
          );
        }
      } finally {
        toast.dismiss(toastId);
      }

      return summary;
    },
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
