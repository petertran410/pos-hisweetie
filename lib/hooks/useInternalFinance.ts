import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { API_URL } from "@/lib/config/api";
import { useAuthStore } from "@/lib/store/auth";
import { useBranchStore } from "@/lib/store/branch";
import {
  internalFinanceApi,
  type InternalFinanceAttachment,
  type InternalFinanceEntry,
  type InternalFinanceResponse,
  type InternalFinanceQuery,
  type LarkApprovalQuery,
  type FuelAdvanceEntryInput,
  type FuelAdvanceQuery,
  type SalaryAdvanceQuery,
  type VehicleEntryQuery,
  type VehicleEntryUpdateInput,
  type WarehouseExpenseInput,
  type WarehouseExpenseQuery,
  type WarehouseReceipt,
  type WarehouseReceiptInput,
  type WarehouseReceiptQuery,
  type WeeklyLateEntries,
} from "@/lib/api/internal-finance";

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export function useInternalFinance(params: InternalFinanceQuery) {
  return useQuery({
    queryKey: ["internal-finance", params],
    queryFn: () => internalFinanceApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useInternalFinanceSummary(params: InternalFinanceQuery) {
  return useQuery({
    queryKey: ["internal-finance", "summary", params],
    queryFn: () => internalFinanceApi.summary(params),
    staleTime: 15_000,
  });
}

export function useInternalFinanceWeeklyBatches(params: InternalFinanceQuery) {
  return useQuery({
    queryKey: ["internal-finance", "weekly-batches", params],
    queryFn: () => internalFinanceApi.weeklyBatches(params),
  });
}

export function useInternalFinanceWeeklyBatch(id: number | null) {
  return useQuery({
    queryKey: ["internal-finance", "weekly-batch", id],
    queryFn: () => internalFinanceApi.weeklyBatch(id as number),
    enabled: id != null,
  });
}

export function useWarehouseExpenses(params: WarehouseExpenseQuery) {
  return useQuery({
    queryKey: ["warehouse-expenses", params],
    queryFn: () => internalFinanceApi.warehouseExpenses(params),
    placeholderData: (previous) => previous,
  });
}

export function useWarehouseExpensePayerSummary(
  params: WarehouseExpenseQuery,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["warehouse-expenses", "payer-summary", params],
    queryFn: () => internalFinanceApi.warehouseExpensePayerSummary(params),
    enabled,
  });
}

/**
 * Tải file Excel từ một endpoint xuất file theo bộ lọc của bảng (bỏ phân
 * trang). Tên file lấy từ header Content-Disposition của backend.
 */
function useExportFile<T extends object>(path: string, fallbackName: string) {
  const [isExporting, setIsExporting] = useState(false);
  const exportFile = async (params: T) => {
    setIsExporting(true);
    try {
      const url = new URL(`${API_URL}${path}`);
      for (const [key, value] of Object.entries(params)) {
        if (key === "page" || key === "limit") continue;
        if (value !== undefined && value !== null && value !== "")
          url.searchParams.append(key, String(value));
      }
      const token = useAuthStore.getState().token;
      const branch = useBranchStore.getState().selectedBranch;
      const res = await fetch(url.toString(), {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(branch?.id ? { "X-Branch-Id": String(branch.id) } : {}),
        },
      });
      if (!res.ok) {
        const text = await res.text();
        let message = text;
        try {
          const body = JSON.parse(text);
          message = Array.isArray(body.message)
            ? body.message.join(", ")
            : body.message || text;
        } catch {}
        throw new Error(message || "Xuất file thất bại");
      }
      const blob = await res.blob();
      const match = (res.headers.get("Content-Disposition") || "").match(
        /filename=([^;]+)/,
      );
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = match ? match[1].trim() : fallbackName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
      toast.success("Xuất file thành công");
    } catch (error) {
      toast.error(errorMessage(error, "Xuất file thất bại"));
    } finally {
      setIsExporting(false);
    }
  };
  return { exportFile, isExporting };
}

/** Xuất Excel toàn bộ phiếu chi kho khớp bộ lọc (bỏ phân trang). */
export function useExportWarehouseExpenses() {
  return useExportFile<WarehouseExpenseQuery>(
    "/internal-finance/warehouse-expenses/export",
    "PhieuChiKho.xlsx",
  );
}

/** Xuất Excel toàn bộ phiếu xe (xăng dầu / chăm sóc xe) khớp bộ lọc. */
export function useExportVehicleEntries() {
  return useExportFile<VehicleEntryQuery>(
    "/internal-finance/vehicle-entries/export",
    "XeCo.xlsx",
  );
}

export function useWarehouseExpenseBatches(params: InternalFinanceQuery) {
  return useQuery({
    queryKey: ["warehouse-expenses", "weekly-batches", params],
    queryFn: () => internalFinanceApi.warehouseExpenseBatches(params),
  });
}

/** Phiếu sót tuần trước có thể gộp vào tuần bắt đầu từ `weekStart`. */
export function useWarehouseExpenseCarryOver(
  branchId: number,
  weekStart: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["warehouse-expenses", "carry-over", branchId, weekStart],
    queryFn: () =>
      internalFinanceApi.warehouseExpenseCarryOver({ branchId, weekStart }),
    enabled: enabled && Boolean(branchId && weekStart),
  });
}

export function useAddWeeklyBatchEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      batchId,
      entryIds,
    }: {
      batchId: number;
      entryIds: number[];
    }) => internalFinanceApi.addWeeklyBatchEntries(batchId, entryIds),
    onSuccess: (result) => {
      invalidateInternalFinance(queryClient);
      toast.success(
        `Đã thêm ${result.added} phiếu vào approval` +
          (result.skipped
            ? `, bỏ qua ${result.skipped} phiếu không đủ điều kiện`
            : ""),
      );
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Thêm phiếu vào approval thất bại")),
  });
}

export function useRemoveWeeklyBatchEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      batchId,
      entryIds,
    }: {
      batchId: number;
      entryIds: number[];
    }) => internalFinanceApi.removeWeeklyBatchEntries(batchId, entryIds),
    onSuccess: (result) => {
      invalidateInternalFinance(queryClient);
      toast.success(
        result.batchDeleted
          ? "Đã bỏ phiếu; batch không còn phiếu nào nên đã xóa"
          : "Đã bỏ phiếu khỏi approval",
      );
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Bỏ phiếu khỏi approval thất bại")),
  });
}

export function useLarkApprovals(params: LarkApprovalQuery) {
  return useQuery({
    queryKey: ["internal-finance", "lark-approvals", params],
    queryFn: () => internalFinanceApi.larkApprovals(params),
    placeholderData: (previous) => previous,
  });
}

export function useSalaryAdvances(params: SalaryAdvanceQuery) {
  return useQuery({
    queryKey: ["internal-finance", "salary-advances", params],
    queryFn: () => internalFinanceApi.salaryAdvances(params),
    placeholderData: (previous) => previous,
  });
}

/** Sổ tiền ứng xăng xe Kho HN trong khoảng ngày. */
export function useFuelAdvance(params: FuelAdvanceQuery) {
  return useQuery({
    queryKey: ["internal-finance", "fuel-advance", params],
    queryFn: () => internalFinanceApi.fuelAdvance(params),
    placeholderData: (previous) => previous,
  });
}

/** Nhập khoản ứng xăng Kho HN đã đi tiền ngoài đơn PHIẾU CHI (không ghi quỹ). */
export function useCreateFuelAdvanceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: FuelAdvanceEntryInput) =>
      internalFinanceApi.createFuelAdvanceEntry(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["internal-finance", "fuel-advance"],
      });
      toast.success("Đã nhập khoản ứng xăng");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Nhập khoản ứng thất bại")),
  });
}

/** Tách phiếu xăng khỏi tiền ứng để vào Approval tuần, hoặc trả về. */
export function useSetFuelAdvanceExcluded() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      excluded,
      reason,
    }: {
      id: number;
      excluded: boolean;
      reason: string;
    }) => internalFinanceApi.setFuelAdvanceExcluded(id, excluded, reason),
    onSuccess: (_data, { excluded }) => {
      invalidateInternalFinance(queryClient);
      toast.success(
        excluded
          ? "Đã đưa phiếu vào Approval tuần"
          : "Đã trả phiếu về tiền ứng xăng",
      );
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Chuyển phiếu xăng thất bại")),
  });
}

export function useCancelFuelAdvanceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      internalFinanceApi.cancelFuelAdvanceEntry(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["internal-finance", "fuel-advance"],
      });
      toast.success("Đã hủy khoản ứng");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Hủy khoản ứng thất bại")),
  });
}

export function useWarehouseExpenseBatchPage(params: InternalFinanceQuery) {
  return useQuery({
    queryKey: ["warehouse-expenses", "weekly-batch-pages", params],
    queryFn: () => internalFinanceApi.warehouseExpenseBatchPage(params),
    placeholderData: (previous) => previous,
  });
}

export function useWarehouseExpenseBatch(id: number | null) {
  return useQuery({
    queryKey: ["warehouse-expenses", "weekly-batch", id],
    queryFn: () => internalFinanceApi.warehouseExpenseBatch(id as number),
    enabled: id != null,
  });
}

export function useCreateWarehouseExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WarehouseExpenseInput) =>
      internalFinanceApi.createWarehouseExpense(payload),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã tạo khoản chi");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Tạo khoản chi thất bại")),
  });
}

export function useUpdateWarehouseExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Parameters<typeof internalFinanceApi.updateWarehouseExpense>[1];
    }) => internalFinanceApi.updateWarehouseExpense(id, payload),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã cập nhật khoản chi");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Cập nhật khoản chi thất bại")),
  });
}

export function usePrepareWarehouseExpenseBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.prepareWarehouseExpenseBatch,
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã tổng hợp phiếu chi tuần");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Tổng hợp phiếu chi thất bại")),
  });
}

export function useCreateWarehouseExpenseApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload?: {
        detailUrl?: string;
        viewUrl?: string;
        allowLateEntries?: boolean;
      };
    }) => internalFinanceApi.createWarehouseExpenseApproval(id, payload),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã gửi Approval lên Lark");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Gửi Approval thất bại")),
  });
}

type SendCallbacks = { onSuccess?: () => void; onSettled?: () => void };

/**
 * Gửi Approval tuần kho: trước khi gửi kiểm tra phiếu đã đủ tick sau lần Tổng
 * hợp gần nhất. Có phiếu như vậy thì trả về `late` để hiện hộp thoại (Vẫn tạo
 * approval Lark / Đóng); không có thì gửi luôn.
 */
export function useSendWeeklyApproval() {
  const queryClient = useQueryClient();
  const createApproval = useCreateWarehouseExpenseApproval();
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [late, setLate] = useState<{
    batchId: number;
    data: WeeklyLateEntries;
    callbacks?: SendCallbacks;
  } | null>(null);

  const send = async (batchId: number, callbacks?: SendCallbacks) => {
    setCheckingId(batchId);
    let data: WeeklyLateEntries;
    try {
      data = await queryClient.fetchQuery({
        queryKey: ["warehouse-expenses", "late-entries", batchId],
        queryFn: () => internalFinanceApi.warehouseBatchLateEntries(batchId),
        staleTime: 0,
      });
    } catch (error) {
      toast.error(errorMessage(error, "Không kiểm tra được phiếu của batch"));
      callbacks?.onSettled?.();
      return;
    } finally {
      setCheckingId(null);
    }
    if (data.count > 0) {
      setLate({ batchId, data, callbacks });
      callbacks?.onSettled?.();
      return;
    }
    createApproval.mutate({ id: batchId }, callbacks);
  };

  /** Hộp thoại: người gửi chọn "Vẫn tạo approval Lark". */
  const confirmLate = () => {
    if (!late) return;
    const { batchId, callbacks } = late;
    createApproval.mutate(
      { id: batchId, payload: { allowLateEntries: true } },
      {
        onSuccess: () => {
          setLate(null);
          callbacks?.onSuccess?.();
        },
      },
    );
  };

  return {
    send,
    late: late?.data ?? null,
    confirmLate,
    closeLate: () => setLate(null),
    isPending: checkingId !== null || createApproval.isPending,
  };
}

export function useCancelWarehouseExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      internalFinanceApi.cancelWarehouseExpense(id, reason),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã hủy phiếu chi");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Hủy phiếu chi thất bại")),
  });
}

export function useWarehouseExpenseNotes(id: number | null) {
  return useQuery({
    queryKey: ["warehouse-expenses", "notes", id],
    queryFn: () => internalFinanceApi.warehouseExpenseNotes(id!),
    enabled: id != null,
  });
}

export function useWarehouseExpenseMentionCandidates(
  id: number | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["warehouse-expenses", "mention-candidates", id],
    queryFn: () => internalFinanceApi.warehouseExpenseMentionCandidates(id!),
    enabled: id != null && enabled,
    staleTime: 60_000,
  });
}

export function useCreateWarehouseExpenseNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      content,
      mentionUserIds,
    }: {
      id: number;
      content: string;
      mentionUserIds: number[];
    }) =>
      internalFinanceApi.createWarehouseExpenseNote(id, {
        content,
        mentionUserIds,
      }),
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["warehouse-expenses", "notes", variables.id],
      });
      queryClient.invalidateQueries({ queryKey: ["warehouse-expenses"] });
      const tagged = variables.mentionUserIds.length;
      if (!tagged) toast.success("Đã lưu ghi chú");
      else if (!result.failed)
        toast.success(`Đã lưu ghi chú và gửi Lark cho ${result.sent} người`);
      else
        toast.warning(
          `Đã lưu ghi chú; gửi Lark được ${result.sent}/${tagged} người`,
        );
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Lưu ghi chú thất bại")),
  });
}

export function useCancelWarehouseExpenseBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      internalFinanceApi.cancelWarehouseExpenseBatch(id, reason),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã hủy tổng hợp tuần");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Hủy tổng hợp tuần thất bại")),
  });
}

export function useMarkWarehouseExpenseIssued() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      cashIssued,
      reason,
    }: {
      id: number;
      cashIssued: boolean;
      reason?: string;
    }) => internalFinanceApi.markWarehouseExpenseIssued(id, cashIssued, reason),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã xác nhận chi và ghi sổ quỹ");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Xác nhận Đã chi thất bại")),
  });
}

export function useCheckWarehouseExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      role,
      checked,
    }: {
      id: number;
      role: "manager" | "accountant";
      checked: boolean;
    }) => internalFinanceApi.checkWarehouseExpense(id, role, checked),
    // Tick hiện ngay trên dòng, không chờ tải lại cả bảng.
    onMutate: async ({ id, role, checked }) => {
      await queryClient.cancelQueries({ queryKey: ["warehouse-expenses"] });
      const at = checked ? new Date().toISOString() : null;
      replaceWarehouseExpenseRow(queryClient, id, (row) =>
        role === "manager"
          ? { ...row, managerReviewedAt: at }
          : { ...row, accountantReviewedAt: at },
      );
    },
    onSuccess: (entry) => {
      replaceWarehouseExpenseRow(queryClient, entry.id, (row) => ({
        ...row,
        ...entry,
      }));
      invalidateInternalFinance(queryClient);
    },
    onError: (error) => {
      // Trả tick về đúng dữ liệu máy chủ.
      queryClient.invalidateQueries({ queryKey: ["warehouse-expenses"] });
      toast.error(errorMessage(error, "Cập nhật tick kiểm tra thất bại"));
    },
  });
}

export function useBulkCheckWarehouseExpenses() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.bulkCheckWarehouseExpenses,
    // Tick hiện ngay trên các dòng đã chọn, không chờ tải lại bảng.
    onMutate: async ({ ids, role }) => {
      await queryClient.cancelQueries({ queryKey: ["warehouse-expenses"] });
      const at = new Date().toISOString();
      for (const id of ids)
        replaceWarehouseExpenseRow(queryClient, id, (row) =>
          role === "manager"
            ? { ...row, managerReviewedAt: row.managerReviewedAt || at }
            : { ...row, accountantReviewedAt: row.accountantReviewedAt || at },
        );
    },
    onSuccess: (result) => {
      for (const entry of result.updated)
        replaceWarehouseExpenseRow(queryClient, entry.id, (row) => ({
          ...row,
          ...entry,
        }));
      invalidateInternalFinance(queryClient);
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-expenses"] });
      toast.error(errorMessage(error, "Tick hàng loạt thất bại"));
    },
  });
}

/** Sửa một dòng trong mọi trang danh sách phiếu chi kho đang lưu cache. */
function replaceWarehouseExpenseRow(
  queryClient: ReturnType<typeof useQueryClient>,
  id: number,
  update: (row: InternalFinanceEntry) => InternalFinanceEntry,
) {
  queryClient.setQueriesData<InternalFinanceResponse<InternalFinanceEntry>>(
    {
      // Chỉ danh sách phiếu ["warehouse-expenses", params]; bỏ qua batch, ghi chú.
      predicate: (query) =>
        query.queryKey[0] === "warehouse-expenses" &&
        query.queryKey.length === 2 &&
        typeof query.queryKey[1] === "object",
    },
    (current) =>
      current && Array.isArray(current.data)
        ? {
            ...current,
            data: current.data.map((row) =>
              row.id === id ? update(row) : row,
            ),
          }
        : current,
  );
}

export function invalidateInternalFinance(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  queryClient.invalidateQueries({ queryKey: ["internal-finance"] });
  queryClient.invalidateQueries({ queryKey: ["warehouse-receipts"] });
  queryClient.invalidateQueries({ queryKey: ["warehouse-expenses"] });
  queryClient.invalidateQueries({ queryKey: ["vehicle-entries"] });
  queryClient.invalidateQueries({ queryKey: ["vehicles"] });
  queryClient.invalidateQueries({ queryKey: ["internal-fund"] });
  queryClient.invalidateQueries({ queryKey: ["cashflows"] });
  queryClient.invalidateQueries({ queryKey: ["approval-requests"] });
  queryClient.invalidateQueries({ queryKey: ["invoices"] });
}

export function useCreateManualReceipt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.createManualReceipt,
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã tạo phiếu thu nội bộ");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Tạo phiếu thu thất bại")),
  });
}

export function useCreateManualExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.createManualExpense,
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã tạo phiếu chi nội bộ");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Tạo phiếu chi thất bại")),
  });
}

export function useCreateFuelEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.createFuel,
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã tạo phiếu xăng dầu");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Tạo phiếu xăng dầu thất bại")),
  });
}

export function useCreateVehicleCareEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.createVehicleCare,
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã tạo phiếu chăm sóc xe");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Tạo phiếu chăm sóc xe thất bại")),
  });
}

export function useVehicleEntries(params: VehicleEntryQuery, enabled = true) {
  return useQuery({
    queryKey: ["vehicle-entries", params],
    queryFn: () => internalFinanceApi.vehicleEntries(params),
    placeholderData: (previous) => previous,
    enabled,
  });
}

export function useUpdateVehicleEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: VehicleEntryUpdateInput;
    }) => internalFinanceApi.updateVehicleEntry(id, payload),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã cập nhật phiếu xe");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Cập nhật phiếu xe thất bại")),
  });
}

export function useCancelVehicleEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      internalFinanceApi.cancelVehicleEntry(id, reason),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã hủy phiếu xe");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Hủy phiếu xe thất bại")),
  });
}

export function useReviewInternalFinance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      role,
      payload,
    }: {
      id: number;
      role: "accountant" | "manager";
      payload: {
        decision: string;
        note?: string;
        reason?: string;
        dueAt?: string;
      };
    }) => internalFinanceApi.review(id, role, payload),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã cập nhật kiểm tra tài chính");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Cập nhật kiểm tra thất bại")),
  });
}

export function usePrepareWeeklyBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.prepareWeeklyBatch,
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã chuẩn bị tổng hợp chi phí tuần");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Chuẩn bị batch tuần thất bại")),
  });
}

export function useCreateWeeklyApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload?: { detailUrl?: string; viewUrl?: string };
    }) => internalFinanceApi.createWeeklyApproval(id, payload),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã tạo Approval tuần");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Tạo Approval tuần thất bại")),
  });
}

export function usePostWeeklyBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.postWeeklyBatch,
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã ghi nhận các khoản chi trong tuần");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Ghi nhận batch tuần thất bại")),
  });
}

export function useUpdateInternalFinanceCashIssued() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, cashIssued }: { id: number; cashIssued: boolean }) =>
      internalFinanceApi.updateCashIssued(id, cashIssued),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-finance"] });
      toast.success("Đã cập nhật trạng thái Đã chi");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Cập nhật trạng thái Đã chi thất bại")),
  });
}

export function useWarehouseReceipts(params: WarehouseReceiptQuery) {
  return useQuery({
    queryKey: ["warehouse-receipts", params],
    queryFn: () => internalFinanceApi.warehouseReceipts(params),
    placeholderData: (previous) => previous,
  });
}

export function useWarehouseReceipt(id: number | null) {
  return useQuery({
    queryKey: ["warehouse-receipts", "detail", id],
    queryFn: () => internalFinanceApi.warehouseReceipt(id as number),
    enabled: id != null,
  });
}

export function useCreateWarehouseReceipt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WarehouseReceiptInput) =>
      internalFinanceApi.createWarehouseReceipt(payload),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã tạo phiếu tiền mặt");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Tạo phiếu tiền mặt thất bại")),
  });
}

export function useUpdateWarehouseReceipt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<WarehouseReceiptInput>;
    }) => internalFinanceApi.updateWarehouseReceipt(id, payload),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã cập nhật phiếu tiền mặt");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Cập nhật phiếu tiền mặt thất bại")),
  });
}

/** Kế toán kho xác nhận số tiền thực nhận: cập nhật ngay trên dòng, không tải lại bảng. */
export function useConfirmWarehouseReceiptAmount() {
  const queryClient = useQueryClient();
  const replace = (
    id: number,
    update: (row: WarehouseReceipt) => WarehouseReceipt,
  ) =>
    queryClient.setQueriesData<InternalFinanceResponse<WarehouseReceipt>>(
      {
        predicate: (query) =>
          query.queryKey[0] === "warehouse-receipts" &&
          query.queryKey.length === 2 &&
          typeof query.queryKey[1] === "object",
      },
      (current) =>
        current && Array.isArray(current.data)
          ? {
              ...current,
              data: current.data.map((row) =>
                row.id === id ? update(row) : row,
              ),
            }
          : current,
    );
  return useMutation({
    mutationFn: ({
      id,
      mode,
      amount,
    }: {
      id: number;
      mode: "MATCH" | "MANUAL" | "CLEAR";
      amount?: number;
    }) =>
      internalFinanceApi.confirmWarehouseReceiptAmount(id, { mode, amount }),
    onMutate: async ({ id, mode, amount }) => {
      await queryClient.cancelQueries({ queryKey: ["warehouse-receipts"] });
      replace(id, (row) => {
        const confirmed =
          mode === "CLEAR"
            ? null
            : mode === "MATCH"
              ? Number(row.amount)
              : Number(amount);
        return {
          ...row,
          confirmedAmount: confirmed,
          confirmedMode: mode === "CLEAR" ? null : mode,
          difference:
            confirmed === null ? null : Number(row.amount) - confirmed,
        };
      });
    },
    onSuccess: (entry) => {
      replace(entry.id, (row) => ({ ...row, ...entry }));
      queryClient.invalidateQueries({
        queryKey: ["warehouse-receipts", "detail", entry.id],
      });
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-receipts"] });
      toast.error(errorMessage(error, "Xác nhận số tiền thất bại"));
    },
  });
}

export function usePostWarehouseReceipt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      allocations,
    }: {
      id: number;
      allocations: Array<{
        customerId: number;
        amount: number;
        invoices: Array<{ invoiceId: number; amount: number }>;
      }>;
    }) => internalFinanceApi.postWarehouseReceipt(id, { allocations }),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã lập phiếu thu");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Lập phiếu thu thất bại")),
  });
}

export function useCancelWarehouseReceipt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      cancelCashFlows,
      reason,
    }: {
      id: number;
      cancelCashFlows: boolean;
      reason: string;
    }) =>
      internalFinanceApi.cancelWarehouseReceipt(id, {
        cancelCashFlows,
        reason,
      }),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["debt-tracking"] });
      queryClient.invalidateQueries({ queryKey: ["sepay-transactions"] });
      toast.success("Đã hủy phiếu tiền mặt kho");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Hủy phiếu tiền mặt kho thất bại")),
  });
}

export function usePostInternalFinanceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: internalFinanceApi.postEntry,
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã ghi nhận vào sổ quỹ");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Ghi nhận dòng tài chính thất bại")),
  });
}

export function useReplaceWarehouseExpenseAttachments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      attachments,
    }: {
      id: number;
      attachments: InternalFinanceAttachment[];
    }) =>
      internalFinanceApi.replaceWarehouseExpenseAttachments(id, attachments),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã lưu chứng từ");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Lưu chứng từ thất bại")),
  });
}

export function useAddInternalFinanceAttachments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      attachments,
    }: {
      id: number;
      attachments: Parameters<typeof internalFinanceApi.addAttachments>[1];
    }) => internalFinanceApi.addAttachments(id, attachments),
    onSuccess: () => {
      invalidateInternalFinance(queryClient);
      toast.success("Đã bổ sung chứng từ");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Bổ sung chứng từ thất bại")),
  });
}
