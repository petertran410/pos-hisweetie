import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import {
  misaReceiptApi,
  type ReceiptListParams,
  type ReceiptPushResult,
} from "../api/misa-receipt";
import { runChunkedMisaPush, type ChunkedPushSummary } from "./misaBulkPush";

export type ReceiptBulkPushSummary = ChunkedPushSummary<ReceiptPushResult>;

const LIST_KEY = ["misa-receipts"];
const BANK_MAPS_KEY = ["misa-bank-account-maps"];

const errMsg = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/** Invalidate danh sách Sổ quỹ Misa sau mỗi thao tác. */
function useInvalidateReceipts() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: LIST_KEY });
}

/** Danh sách + tổng theo bộ lọc. */
export function useMisaReceipts(params: ReceiptListParams) {
  return useQuery({
    queryKey: [...LIST_KEY, params],
    queryFn: () => misaReceiptApi.list(params),
    placeholderData: keepPreviousData,
  });
}

/** Khoá các dòng đẩy được theo bộ lọc (dùng cho "Chọn tất cả theo bộ lọc"). */
export function useReceiptPushCandidates() {
  return useMutation({
    mutationFn: (params: ReceiptListParams) =>
      misaReceiptApi.pushCandidates(params),
    onError: (error) => {
      toast.error(errMsg(error, "Không lấy được danh sách cần đẩy"));
    },
  });
}

/** Xem trước chứng từ sẽ gửi sang Misa. */
export function useReceiptPreview(key: string | null) {
  return useQuery({
    queryKey: ["misa-receipt-preview", key],
    queryFn: () => misaReceiptApi.preview(key as string),
    enabled: !!key,
    staleTime: 0,
  });
}

/** Đẩy / đẩy lại 1 dòng. */
export function useCreateReceipt() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: (vars: { key: string; force?: boolean }) =>
      misaReceiptApi.create(vars.key, vars.force),
    onSuccess: (res) => {
      if (res.success) toast.success("Đã gửi chứng từ vào hàng đợi Misa");
      else toast.error(res.message || "Đẩy chứng từ lên Misa thất bại");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Đẩy chứng từ lên Misa thất bại"));
    },
  });
}

/** Đẩy hàng loạt theo lô (giống hóa đơn VAT): lô 5, có nút Dừng. */
export function useCreateReceiptsBulk() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: (vars: {
      keys: string[];
      force?: boolean;
      /** Bấm Dừng → không gửi lô kế tiếp (lô đang chạy vẫn chạy cho xong). */
      signal?: AbortSignal;
    }): Promise<ReceiptBulkPushSummary> =>
      runChunkedMisaPush(
        vars.keys,
        async (chunk, timeoutMs) =>
          (await misaReceiptApi.bulkCreate(chunk, vars.force, timeoutMs))
            .results,
        { unit: "chứng từ", signal: vars.signal }
      ),
    onSuccess: (summary) => {
      const successCount = summary.results.filter((r) => r.success).length;
      if (summary.stoppedByUser) {
        toast.info(
          `Đã dừng: gửi ${successCount}/${summary.total} chứng từ vào hàng đợi Misa`
        );
      } else if (successCount === summary.total) {
        toast.success(
          `Đã gửi ${successCount}/${summary.total} chứng từ vào hàng đợi Misa`
        );
      } else if (successCount > 0) {
        toast.warning(
          `Đã gửi ${successCount}/${summary.total} chứng từ vào hàng đợi Misa, ${summary.total - successCount} chưa gửi được`
        );
      } else {
        toast.error(
          `Chưa gửi được chứng từ nào trong ${summary.total} chứng từ`
        );
      }
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Đẩy hàng loạt thất bại"));
      invalidate();
    },
  });
}

/** Xoá chứng từ đã đẩy trên Misa. */
export function useDeleteReceipt() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: (key: string) => misaReceiptApi.remove(key),
    onSuccess: (res) => {
      if (res.success) toast.success(res.message || "Đã xoá chứng từ trên Misa");
      else toast.error(res.message || "Xoá chứng từ Misa thất bại");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Xoá chứng từ Misa thất bại"));
    },
  });
}

/** Đẩy lại các dòng Thất bại (backend lấy tối đa 10 dòng, thử < 3 lần). */
export function useRetryReceipts() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: () => misaReceiptApi.retry(),
    onSuccess: (res) => {
      if (res.total === 0) toast.info("Không có dòng lỗi nào cần đẩy lại");
      else if (res.retriedCount === res.total)
        toast.success(`Đã đẩy lại ${res.retriedCount}/${res.total} dòng lỗi`);
      else
        toast.warning(
          `Đã đẩy lại ${res.retriedCount}/${res.total} dòng lỗi, còn ${res.total - res.retriedCount} dòng chưa gửi được`
        );
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Đẩy lại dòng lỗi thất bại"));
    },
  });
}

/** Hỏi lại Misa kết quả các chứng từ đang chờ (khi lỡ callback). */
export function useReconcileReceipts() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: () => misaReceiptApi.reconcile(),
    onSuccess: (res) => {
      if (res.success)
        toast.success(
          res.message || `Đã cập nhật ${res.applied ?? 0} chứng từ từ Misa`
        );
      else toast.error(res.message || "Kiểm tra lại kết quả thất bại");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Kiểm tra lại kết quả thất bại"));
    },
  });
}

/** Bỏ chặn "Có thể trùng giao dịch SePay" cho phiếu nhập tay. */
export function useUnblockReceipt() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: (key: string) => misaReceiptApi.unblock(key),
    onSuccess: () => {
      toast.success("Đã bỏ chặn trùng SePay");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Bỏ chặn thất bại"));
    },
  });
}

/** Đánh dấu / bỏ đánh dấu "Đã nhập tay trên AMIS". */
export function useMarkReceiptManual() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: (vars: { key: string; note?: string }) =>
      misaReceiptApi.markManual(vars.key, vars.note),
    onSuccess: () => {
      toast.success("Đã đánh dấu đã nhập tay, dòng này sẽ không đẩy Misa");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Đánh dấu đã nhập tay thất bại"));
    },
  });
}

export function useUnmarkReceiptManual() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: (key: string) => misaReceiptApi.unmarkManual(key),
    onSuccess: () => {
      toast.success("Đã bỏ đánh dấu đã nhập tay");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Bỏ đánh dấu thất bại"));
    },
  });
}

/** Tìm đối tượng (khách) MISA. */
export function useMisaAccountObjects(search: string, enabled = true) {
  return useQuery({
    queryKey: ["misa-account-objects", search],
    queryFn: () => misaReceiptApi.searchAccountObjects(search),
    enabled,
    staleTime: 60 * 1000,
  });
}

/** Gắn / bỏ gắn khách POS với đối tượng MISA. */
export function useSetCustomerAccountObject() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: (vars: { customerId: number; accountObjectId: string | null }) =>
      misaReceiptApi.setCustomerAccountObject(
        vars.customerId,
        vars.accountObjectId
      ),
    onSuccess: (_res, vars) => {
      toast.success(
        vars.accountObjectId
          ? "Đã lưu khách MISA cho khách POS"
          : "Đã bỏ gắn khách MISA"
      );
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Lưu khách MISA thất bại"));
    },
  });
}

/** Tạo thử đối tượng MISA từ khách POS có MST. */
export function useCreateMisaAccountObject() {
  const invalidate = useInvalidateReceipts();
  return useMutation({
    mutationFn: (customerId: number) =>
      misaReceiptApi.createAccountObject(customerId),
    onSuccess: (res) => {
      if (res.success)
        toast.success(res.message || "Đã gửi yêu cầu tạo đối tượng sang Misa");
      else toast.error(res.message || "Tạo đối tượng Misa thất bại");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Tạo đối tượng Misa thất bại"));
    },
  });
}

// ── Cài đặt: tài khoản ngân hàng ──

export function useBankAccountMaps(enabled = true) {
  return useQuery({
    queryKey: BANK_MAPS_KEY,
    queryFn: () => misaReceiptApi.bankAccountMaps(),
    enabled,
    staleTime: 60 * 1000,
  });
}

function useInvalidateBankMaps() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: BANK_MAPS_KEY });
    // Cấu hình tài khoản đổi → lý do chặn trên Sổ quỹ Misa đổi theo.
    queryClient.invalidateQueries({ queryKey: LIST_KEY });
  };
}

export function useUpdateBankAccountMap() {
  const invalidate = useInvalidateBankMaps();
  return useMutation({
    mutationFn: (vars: {
      id: number;
      misaBankAccountId?: string | null;
      debitAccount?: string | null;
    }) => {
      const { id, ...body } = vars;
      return misaReceiptApi.updateBankAccountMap(id, body);
    },
    onSuccess: () => {
      toast.success("Đã lưu cấu hình tài khoản");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Lưu cấu hình tài khoản thất bại"));
    },
  });
}

export function useLinkPosBankAccount() {
  const invalidate = useInvalidateBankMaps();
  return useMutation({
    mutationFn: (vars: { posBankAccountId: number; mapId: number | null }) =>
      misaReceiptApi.linkPosBankAccount(vars.posBankAccountId, vars.mapId),
    onSuccess: () => {
      toast.success("Đã đổi tài khoản thật cho tài khoản POS");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Đổi tài khoản thật thất bại"));
    },
  });
}

export function useSyncMisaBankAccounts() {
  const invalidate = useInvalidateBankMaps();
  return useMutation({
    mutationFn: () => misaReceiptApi.syncMisaBankAccounts(),
    onSuccess: (res) => {
      if (res.success)
        toast.success(`Đã kéo ${res.count ?? 0} tài khoản ngân hàng từ MISA`);
      else toast.error("Kéo danh mục tài khoản từ MISA thất bại");
      invalidate();
    },
    onError: (error) => {
      toast.error(errMsg(error, "Kéo danh mục tài khoản từ MISA thất bại"));
    },
  });
}
