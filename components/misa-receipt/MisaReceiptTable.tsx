"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  RefreshCw,
  SearchCheck,
  SlidersHorizontal,
  Square,
  UploadCloud,
} from "lucide-react";
import Swal from "sweetalert2";
import { toast } from "sonner";
import {
  useCreateReceipt,
  useCreateReceiptsBulk,
  useDeleteReceipt,
  useMarkReceiptManual,
  useMisaReceipts,
  useReceiptPushCandidates,
  useReconcileReceipts,
  useRetryReceipts,
  useUnblockReceipt,
  useUnmarkReceiptManual,
  type ReceiptBulkPushSummary,
} from "@/lib/hooks/useMisaReceipt";
import type {
  ReceiptCustomer,
  ReceiptListParams,
  ReceiptRow,
} from "@/lib/api/misa-receipt";
import { useCan } from "@/lib/hooks/useCan";
import { usePageSize } from "@/lib/hooks/usePageSize";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { TablePagination } from "@/components/shared/TablePagination";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { escapeHtml } from "@/lib/utils/html-safety";
import {
  formatReceiptDate,
  IssueChip,
  MATCHED_BY_LABEL,
  ReceiptSourceChip,
  ReceiptStatusBadge,
} from "./MisaReceiptBadges";
import { MisaReceiptPreviewModal } from "./MisaReceiptPreviewModal";
import { MisaAccountObjectPicker } from "./MisaAccountObjectPicker";
import type { ReceiptFilters } from "./MisaReceiptSidebar";

const DUPLICATE_PREFIX = "Có thể trùng";

/** Dòng đẩy thường được (không cần force) — khớp isPushable của backend. */
const isPushable = (row: ReceiptRow) =>
  !row.invalid &&
  row.blockReasons.length === 0 &&
  (row.sync.status === "NOT_PUSHED" || row.sync.status === "FAILED");

/** Dòng hiện nút "Đẩy lại" (gọi với force). */
const canRepush = (row: ReceiptRow) =>
  !row.invalid &&
  row.blockReasons.length === 0 &&
  (row.sync.status === "FAILED" ||
    ((row.sync.status === "SYNCED" || row.sync.status === "PENDING") &&
      row.changedAfterPush));

const formatDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("vi-VN") : "";

function SummaryTile({
  label,
  value,
  sub,
  valueClass = "",
}: {
  label: string;
  value: string;
  sub?: string;
  valueClass?: string;
}) {
  return (
    <div className="bg-white border rounded-xl px-3.5 py-2.5 min-w-0">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-xl font-bold ${valueClass}`}>{value}</div>
      {sub && <div className="text-xs text-gray-500 truncate">{sub}</div>}
    </div>
  );
}

export function MisaReceiptTable({
  filters,
  onToggleFilters,
}: {
  filters: ReceiptFilters;
  /** Mobile: mở/đóng bộ lọc. */
  onToggleFilters: () => void;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = usePageSize("misaReceiptPageSize");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  // Chọn TẤT CẢ dòng theo bộ lọc (giống hóa đơn VAT): lưu khoá bộ lọc lúc bấm,
  // bộ lọc đổi → khoá lệch → tự hết chọn.
  const [selectAllFilterKey, setSelectAllFilterKey] = useState<string | null>(
    null
  );
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [pickerCustomer, setPickerCustomer] = useState<ReceiptCustomer | null>(
    null
  );
  // Bấm "Dừng" khi đang đẩy hàng loạt → không gửi các lô kế tiếp.
  const bulkAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const canPush = useCan("cashflows_misa", "push");
  const canDelete = useCan("cashflows_misa", "delete");

  const baseParams: ReceiptListParams = useMemo(
    () => ({
      from: filters.from || undefined,
      to: filters.to || undefined,
      source: filters.source || undefined,
      accountNumber: filters.accountNumber || undefined,
      status: filters.status.length ? filters.status : undefined,
      issue: filters.issue || undefined,
      search: debouncedSearch || undefined,
    }),
    [filters, debouncedSearch]
  );
  const filterKey = useMemo(() => JSON.stringify(baseParams), [baseParams]);

  // Bộ lọc đổi → về trang 1, bỏ chọn (điều chỉnh state ngay trong render).
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
    setSelectedKeys([]);
  }

  const { data, isLoading, isFetching } = useMisaReceipts({
    ...baseParams,
    page,
    limit,
  });
  const rows = useMemo(() => data?.data ?? [], [data]);
  const total = data?.total ?? 0;
  const summary = data?.summary;

  const createReceipt = useCreateReceipt();
  const createBulk = useCreateReceiptsBulk();
  const deleteReceipt = useDeleteReceipt();
  const retry = useRetryReceipts();
  const reconcile = useReconcileReceipts();
  const unblock = useUnblockReceipt();
  const markManual = useMarkReceiptManual();
  const unmarkManual = useUnmarkReceiptManual();
  const pushCandidates = useReceiptPushCandidates();

  // ── Chọn dòng ──
  const selectAllMatching = selectAllFilterKey === filterKey;
  const pushableOnPage = rows.filter(isPushable);
  const allOnPageSelected =
    pushableOnPage.length > 0 &&
    pushableOnPage.every((r) => selectedKeys.includes(r.key));
  const selectedCount = selectAllMatching ? total : selectedKeys.length;
  const canSelectAllMatching =
    canPush && allOnPageSelected && total > rows.length;

  const clearSelection = () => {
    setSelectAllFilterKey(null);
    setSelectedKeys([]);
  };

  const toggleSelect = (key: string) => {
    if (selectAllMatching) {
      setSelectAllFilterKey(null);
      setSelectedKeys(
        pushableOnPage.map((r) => r.key).filter((k) => k !== key)
      );
      return;
    }
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleSelectAll = () => {
    if (selectAllMatching || allOnPageSelected) {
      clearSelection();
      return;
    }
    setSelectedKeys(pushableOnPage.map((r) => r.key));
  };

  const changePage = (next: number) => {
    setPage(next);
    setSelectedKeys([]);
  };

  // ── Thao tác 1 dòng ──
  const handlePush = async (row: ReceiptRow, force: boolean) => {
    const result = await Swal.fire({
      title: force ? "Đẩy lại chứng từ lên Misa?" : "Đẩy chứng từ lên Misa?",
      text: force
        ? `Chứng từ ${row.refno} sẽ được gửi lại sang Misa với cùng mã chứng từ (ghi đè bản đã gửi).`
        : `Tạo chứng từ Thu tiền gửi trên Misa cho ${row.refno} (${formatCurrency(row.amount)}).`,
      icon: force ? "warning" : "question",
      showCancelButton: true,
      confirmButtonText: force ? "Đẩy lại Misa" : "Đẩy Misa",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) createReceipt.mutate({ key: row.key, force });
  };

  const handleDelete = async (row: ReceiptRow) => {
    const result = await Swal.fire({
      title: "Xoá chứng từ trên Misa?",
      text: `Xoá chứng từ ${row.refno} đã gửi sang Misa. Nếu kế toán đã lập chứng từ trên AMIS thì cần xoá trên AMIS trước.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Xoá chứng từ",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#dc2626",
    });
    if (result.isConfirmed) deleteReceipt.mutate(row.key);
  };

  const handleUnblock = async (row: ReceiptRow) => {
    const result = await Swal.fire({
      title: "Bỏ chặn trùng SePay?",
      text: `Xác nhận phiếu ${row.refno} không trùng giao dịch SePay nào, cho phép đẩy sang Misa.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Bỏ chặn",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) unblock.mutate(row.key);
  };

  const handleMarkManual = async (row: ReceiptRow) => {
    const result = await Swal.fire({
      title: "Đánh dấu đã nhập tay trên AMIS?",
      text: `Dòng ${row.refno} sẽ không đẩy sang Misa nữa.`,
      icon: "question",
      input: "text",
      inputPlaceholder: "Ghi chú (tuỳ chọn)",
      showCancelButton: true,
      confirmButtonText: "Đánh dấu",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed)
      markManual.mutate({
        key: row.key,
        note: String(result.value ?? "").trim() || undefined,
      });
  };

  const handleUnmarkManual = async (row: ReceiptRow) => {
    const result = await Swal.fire({
      title: "Bỏ đánh dấu đã nhập tay?",
      text: `Dòng ${row.refno} sẽ quay lại danh sách chờ đẩy Misa.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Bỏ đánh dấu",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) unmarkManual.mutate(row.key);
  };

  // ── Thanh trên ──
  const handleRetry = async () => {
    const result = await Swal.fire({
      title: "Đẩy lại các dòng lỗi?",
      text: "Thử đẩy lại các chứng từ Thất bại (mỗi lần tối đa 10 dòng, dòng đã thử 3 lần sẽ bỏ qua).",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đẩy lại",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) retry.mutate();
  };

  const refnoByKey = useMemo(
    () => new Map(rows.map((r) => [r.key, r.refno])),
    [rows]
  );

  // Liệt kê rõ từng dòng chưa gửi được (kèm lý do) sau khi đẩy hàng loạt.
  const showBulkPushIssues = (summary: ReceiptBulkPushSummary) => {
    const failed = summary.results.filter((r) => !r.success);
    if (
      failed.length === 0 &&
      summary.unknownCodes.length === 0 &&
      summary.notSentCodes.length === 0
    )
      return;

    const MAX_ROWS = 100;
    const label = (key: string) => refnoByKey.get(key) ?? key;
    const section = (title: string, items: string[]) =>
      items.length === 0
        ? ""
        : `<p class="font-semibold text-gray-800 mt-3 mb-1">${escapeHtml(title)}</p>
           <ul class="space-y-1">${items.slice(0, MAX_ROWS).join("")}${
             items.length > MAX_ROWS
               ? `<li class="text-gray-500">… và ${escapeHtml(formatNumber(items.length - MAX_ROWS))} chứng từ khác</li>`
               : ""
           }</ul>`;
    const item = (key: string, reason?: string) =>
      `<li><span class="font-medium">${escapeHtml(label(key))}</span>${
        reason
          ? `<span class="text-gray-500">: ${escapeHtml(reason)}</span>`
          : ""
      }</li>`;

    Swal.fire({
      title: "Có chứng từ chưa gửi được lên Misa",
      html: `<div class="text-left text-sm max-h-80 overflow-y-auto">
        ${section(
          `Lỗi (${failed.length}) - có thể đẩy lại`,
          failed.map((r) => item(r.key, r.message))
        )}
        ${section(
          `Chưa rõ kết quả (${summary.unknownCodes.length}) - kiểm tra cột trạng thái sau ít phút`,
          summary.unknownCodes.map((key) =>
            item(
              key,
              summary.unknownReasons[key] || summary.stopError || undefined
            )
          )
        )}
        ${section(
          summary.stoppedByUser
            ? `Chưa gửi do đã dừng (${summary.notSentCodes.length})`
            : `Chưa gửi (${summary.notSentCodes.length})`,
          summary.notSentCodes.map((key) => item(key))
        )}
      </div>`,
      icon: "warning",
      confirmButtonText: "Đóng",
      confirmButtonColor: "#2563eb",
    });
  };

  const startBulkPush = (keys: string[]) => {
    const controller = new AbortController();
    bulkAbortRef.current = controller;
    createBulk.mutate(
      { keys, signal: controller.signal },
      {
        onSuccess: (res) => {
          clearSelection();
          showBulkPushIssues(res);
        },
        onSettled: () => {
          if (bulkAbortRef.current === controller) bulkAbortRef.current = null;
        },
      }
    );
  };

  const handleBulkPush = async () => {
    if (selectAllMatching) {
      let candidates;
      try {
        candidates = await pushCandidates.mutateAsync(baseParams);
      } catch {
        return; // toast lỗi đã hiện trong hook
      }
      if (candidates.keys.length === 0) {
        toast.info(
          `Không có dòng nào cần đẩy Misa trong ${formatNumber(candidates.total)} dòng theo bộ lọc`
        );
        return;
      }
      const skipped = candidates.total - candidates.keys.length;
      const result = await Swal.fire({
        title: `Đẩy ${formatNumber(candidates.keys.length)} chứng từ lên Misa?`,
        text: `Toàn bộ dòng theo bộ lọc đang chọn. ${
          skipped > 0
            ? `Bỏ qua ${formatNumber(skipped)} dòng đã đẩy, bị chặn hoặc đã nhập tay. `
            : ""
        }Hệ thống xử lý tuần tự, giữ trang này mở đến khi xong. Có thể bấm "Dừng" để ngừng giữa chừng.`,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Đẩy hàng loạt",
        cancelButtonText: "Hủy",
        confirmButtonColor: "#2563eb",
      });
      if (result.isConfirmed) startBulkPush(candidates.keys);
      return;
    }
    if (selectedKeys.length === 0) return;
    const result = await Swal.fire({
      title: `Đẩy ${selectedKeys.length} chứng từ lên Misa?`,
      text: "Hệ thống sẽ tạo chứng từ Thu tiền gửi trên Misa cho các dòng đã chọn. Quá trình xử lý tuần tự, có thể mất chút thời gian.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đẩy hàng loạt",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) startBulkPush(selectedKeys);
  };

  const rowBusy = (key: string) =>
    (createReceipt.isPending && createReceipt.variables?.key === key) ||
    (deleteReceipt.isPending && deleteReceipt.variables === key) ||
    (unblock.isPending && unblock.variables === key) ||
    (markManual.isPending && markManual.variables?.key === key) ||
    (unmarkManual.isPending && unmarkManual.variables === key);

  const btn =
    "px-2.5 py-1 border rounded-lg text-xs font-medium hover:bg-gray-50 disabled:opacity-50 whitespace-nowrap";
  const linkBtn =
    "text-xs hover:underline disabled:opacity-50 whitespace-nowrap text-left";

  const renderCustomers = (row: ReceiptRow) => {
    if (row.customers.length === 0)
      return <span className="text-gray-400">-</span>;
    return (
      <div className="space-y-2">
        {row.customers.map((c) => (
          <div key={c.id}>
            <div className="text-gray-900">
              {c.name || c.code || `#${c.id}`}
              {row.customers.length > 1 && (
                <span className="text-xs text-gray-500">
                  {" "}
                  · {formatCurrency(c.amount)}
                </span>
              )}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">
              →{" "}
              {c.misa ? (
                <>
                  {c.misa.accountObjectCode} · {c.misa.accountObjectName} ·{" "}
                  {MATCHED_BY_LABEL[c.misa.matchedBy] ?? c.misa.matchedBy}
                  {canPush && (
                    <>
                      {" · "}
                      <button
                        onClick={() => setPickerCustomer(c)}
                        className="text-brand hover:underline">
                        Đổi
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>
                  (trống)
                  {canPush && (
                    <>
                      {" · "}
                      <button
                        onClick={() => setPickerCustomer(c)}
                        className="text-brand hover:underline">
                        Chọn khách MISA
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderIssues = (row: ReceiptRow) => {
    const items: React.ReactNode[] = [];
    row.blockReasons.forEach((b, i) =>
      items.push(
        <IssueChip key={`b${i}`} tone={b.startsWith(DUPLICATE_PREFIX) ? "orange" : "red"}>
          {b}
        </IssueChip>
      )
    );
    if (row.invalid)
      items.push(
        <IssueChip key="invalid" tone="red">
          Không còn hợp lệ, còn trên MISA
        </IssueChip>
      );
    if (row.changedAfterPush)
      items.push(
        <IssueChip key="changed" tone="yellow">
          Đã thay đổi sau khi đẩy
        </IssueChip>
      );
    row.warnings.forEach((w, i) =>
      items.push(
        <IssueChip key={`w${i}`} tone="yellow">
          {w}
        </IssueChip>
      )
    );
    if (row.sync.status === "FAILED" && row.sync.errorMessage)
      items.push(
        <div key="err" className="text-xs text-red-700 break-words">
          {row.sync.errorMessage}
        </div>
      );
    if (row.sync.status === "PENDING" && row.sync.syncedAt)
      items.push(
        <div key="pending" className="text-xs text-gray-500">
          Đã gửi {formatDateTime(row.sync.syncedAt)}, chờ MISA trả kết quả
        </div>
      );
    if (row.sync.status === "SKIP" && row.sync.note)
      items.push(
        <div key="note" className="text-xs text-gray-500 break-words">
          {row.sync.note}
        </div>
      );
    if (items.length === 0) return <span className="text-gray-400">-</span>;
    return <div className="flex flex-col items-start gap-1">{items}</div>;
  };

  const renderActions = (row: ReceiptRow) => {
    const busy = rowBusy(row.key);
    const status = row.sync.status;
    return (
      <div className="flex flex-col items-start gap-1.5">
        <button onClick={() => setPreviewKey(row.key)} className={btn}>
          Xem trước
        </button>
        {canPush && status === "NOT_PUSHED" && isPushable(row) && (
          <button
            onClick={() => handlePush(row, false)}
            disabled={busy}
            className={`${btn} border-brand text-brand`}>
            Đẩy
          </button>
        )}
        {canPush && canRepush(row) && (
          <button
            onClick={() => handlePush(row, true)}
            disabled={busy}
            className={`${btn} border-brand text-brand`}>
            Đẩy lại
          </button>
        )}
        {canPush &&
          row.blockReasons.some((b) => b.startsWith(DUPLICATE_PREFIX)) && (
            <button
              onClick={() => handleUnblock(row)}
              disabled={busy}
              className={`${linkBtn} text-orange-700`}>
              Bỏ chặn
            </button>
          )}
        {canDelete && row.sync.orgRefId && status !== "SKIP" && (
          <button
            onClick={() => handleDelete(row)}
            disabled={busy}
            className={`${linkBtn} text-red-600`}>
            Xoá Misa
          </button>
        )}
        {canPush && (status === "NOT_PUSHED" || status === "FAILED") && (
          <button
            onClick={() => handleMarkManual(row)}
            disabled={busy}
            className={`${linkBtn} text-gray-600`}>
            Đã nhập tay
          </button>
        )}
        {canPush && status === "SKIP" && (
          <button
            onClick={() => handleUnmarkManual(row)}
            disabled={busy}
            className={`${linkBtn} text-gray-600`}>
            Bỏ đánh dấu
          </button>
        )}
      </div>
    );
  };

  const COLS = 11;

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3 p-4 md:pl-4">
      {/* Tiêu đề + nút */}
      <div className="flex flex-wrap items-end justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Sổ quỹ Misa</h1>
          <p className="text-sm text-gray-500 mt-0.5 max-w-3xl">
            Đẩy tiền khách chuyển khoản sang MISA AMIS thành chứng từ Thu tiền
            gửi: giao dịch SePay &quot;Hoàn thành&quot; và phiếu thu chuyển
            khoản nhập tay.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onToggleFilters}
            className="md:hidden px-3 py-1.5 border rounded-lg text-sm text-gray-700 flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4" />
            Bộ lọc
          </button>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm số chứng từ, phiếu thu, khách..."
            aria-label="Tìm kiếm"
            className="w-64 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
          />
          <PermissionGate resource="cashflows_misa" action="push">
            <button
              onClick={() => reconcile.mutate()}
              disabled={reconcile.isPending}
              title="Hỏi lại Misa kết quả các chứng từ đang chờ xử lý"
              className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50">
              {reconcile.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <SearchCheck className="w-4 h-4" />
              )}
              Kiểm tra lại kết quả
            </button>
            <button
              onClick={handleRetry}
              disabled={retry.isPending}
              className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50">
              {retry.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Retry dòng lỗi
            </button>
          </PermissionGate>
          {createBulk.isPending && (
            <button
              onClick={() => bulkAbortRef.current?.abort()}
              title="Ngừng gửi các chứng từ còn lại (lô đang gửi vẫn chạy cho xong)"
              className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5">
              <Square className="w-4 h-4" />
              Dừng
            </button>
          )}
          <PermissionGate resource="cashflows_misa" action="push">
            <button
              onClick={handleBulkPush}
              disabled={
                selectedCount === 0 ||
                createBulk.isPending ||
                pushCandidates.isPending
              }
              className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
              {createBulk.isPending || pushCandidates.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UploadCloud className="w-4 h-4" />
              )}
              Đẩy Misa
              {selectedCount > 0 && (
                <span className="bg-white/25 text-white text-[11px] font-bold rounded-full px-1.5 min-w-[18px] text-center">
                  {formatNumber(selectedCount)}
                </span>
              )}
            </button>
          </PermissionGate>
        </div>
      </div>

      {/* Ô tổng */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 shrink-0">
        <SummaryTile
          label="SePay / Nhập tay"
          value={
            summary
              ? `${formatNumber(summary.sepay)} / ${formatNumber(summary.cashFlow)}`
              : "-"
          }
          sub={summary ? `Tổng ${formatCurrency(summary.totalAmount)}` : undefined}
        />
        <SummaryTile
          label="Chưa đẩy"
          value={summary ? formatNumber(summary.byStatus.NOT_PUSHED) : "-"}
          sub={
            summary && summary.unmatched > 0
              ? `${formatNumber(summary.unmatched)} chưa ghép khách MISA`
              : undefined
          }
        />
        <SummaryTile
          label="Chờ xử lý"
          value={summary ? formatNumber(summary.byStatus.PENDING) : "-"}
        />
        <SummaryTile
          label="Đã đồng bộ"
          value={summary ? formatNumber(summary.byStatus.SYNCED) : "-"}
          valueClass="text-green-700"
          sub={
            summary && summary.byStatus.SKIP > 0
              ? `${formatNumber(summary.byStatus.SKIP)} đã nhập tay`
              : undefined
          }
        />
        <SummaryTile
          label="Thất bại"
          value={summary ? formatNumber(summary.byStatus.FAILED) : "-"}
          valueClass="text-red-700"
          sub={
            summary && summary.blocked > 0
              ? `${formatNumber(summary.blocked)} dòng bị chặn`
              : undefined
          }
        />
      </div>

      {/* Chọn tất cả theo bộ lọc */}
      {(selectAllMatching || canSelectAllMatching) && (
        <div className="border rounded-lg px-4 py-2 text-sm bg-brand-soft text-gray-700 shrink-0 flex flex-wrap items-center gap-2">
          {selectAllMatching ? (
            <>
              <span>
                Đã chọn tất cả{" "}
                <span className="font-semibold">{formatNumber(total)}</span>{" "}
                dòng theo bộ lọc (chỉ đẩy các dòng đẩy được).
              </span>
              <button
                onClick={clearSelection}
                className="text-brand font-medium hover:underline">
                Bỏ chọn
              </button>
            </>
          ) : (
            <>
              <span>
                Đã chọn{" "}
                <span className="font-semibold">
                  {formatNumber(selectedKeys.length)}
                </span>{" "}
                dòng trên trang này.
              </span>
              <button
                onClick={() => setSelectAllFilterKey(filterKey)}
                className="text-brand font-medium hover:underline">
                Chọn tất cả {formatNumber(total)} dòng theo bộ lọc
              </button>
            </>
          )}
        </div>
      )}

      {/* Bảng */}
      <div className="flex-1 min-h-[360px] md:min-h-0 flex flex-col bg-white border rounded-xl overflow-hidden">
        <div className="flex-1 overflow-auto">
          <table className="w-full min-w-[1280px] text-sm">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wide">
                <th className="px-3 py-2.5 w-10">
                  {canPush && (
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả"
                      checked={selectAllMatching || allOnPageSelected}
                      onChange={toggleSelectAll}
                      disabled={pushableOnPage.length === 0}
                      className="cursor-pointer accent-brand"
                    />
                  )}
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">Nguồn</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Ngày</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Số chứng từ</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Tài khoản</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Phiếu thu POS</th>
                <th className="px-3 py-2.5 min-w-[260px]">
                  Khách POS → khách MISA
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap text-right">
                  Số tiền
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">
                  Trạng thái Misa
                </th>
                <th className="px-3 py-2.5 min-w-[180px]">Lý do chặn / lỗi</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={COLS} className="py-16 text-center text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                    Đang tải...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={COLS} className="py-16 text-center text-gray-400">
                    Không có dòng nào
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const pushable = isPushable(row);
                  return (
                    <tr
                      key={row.key}
                      className="border-b align-top hover:bg-gray-50">
                      <td className="px-3 py-2.5">
                        {canPush && (
                          <input
                            type="checkbox"
                            aria-label={`Chọn ${row.refno}`}
                            checked={
                              pushable &&
                              (selectAllMatching ||
                                selectedKeys.includes(row.key))
                            }
                            onChange={() => toggleSelect(row.key)}
                            disabled={!pushable}
                            title={
                              pushable
                                ? undefined
                                : "Dòng này không đẩy hàng loạt được (đã đẩy, bị chặn hoặc đã nhập tay)"
                            }
                            className="cursor-pointer accent-brand disabled:cursor-not-allowed"
                          />
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <ReceiptSourceChip source={row.sourceType} />
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {formatReceiptDate(row.date)}
                      </td>
                      <td
                        className="px-3 py-2.5 font-semibold break-all max-w-[180px]"
                        title={row.content ?? undefined}>
                        {row.refno}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div>{row.bank.bankName || "-"}</div>
                        <div className="text-xs text-gray-500">
                          {row.bank.accountNumber || ""}
                        </div>
                        {row.bank.subAccount && (
                          <div className="text-[11px] text-gray-400">
                            VA {row.bank.subAccount}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {row.cashFlows.length === 0 ? (
                          <span className="text-gray-400">-</span>
                        ) : (
                          row.cashFlows.map((cf) => (
                            <div key={cf.id}>
                              <a
                                href={`/tai-chinh/so-quy?Code=${encodeURIComponent(cf.code)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-brand hover:underline">
                                {cf.code}
                              </a>
                            </div>
                          ))
                        )}
                      </td>
                      <td className="px-3 py-2.5">{renderCustomers(row)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap font-medium">
                        {formatCurrency(row.amount)}
                      </td>
                      <td className="px-3 py-2.5">
                        <ReceiptStatusBadge status={row.sync.status} />
                      </td>
                      <td className="px-3 py-2.5 max-w-[260px]">
                        {renderIssues(row)}
                      </td>
                      <td className="px-3 py-2.5">{renderActions(row)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={page}
          total={total}
          limit={limit}
          unit="dòng"
          onPageChange={changePage}
          onLimitChange={(next) => {
            setLimit(next);
            changePage(1);
          }}
          loading={isFetching}
        />
      </div>

      {previewKey && (
        <MisaReceiptPreviewModal
          rowKey={previewKey}
          onClose={() => setPreviewKey(null)}
          canPush={canPush}
          onPush={(row) => {
            setPreviewKey(null);
            handlePush(row, false);
          }}
        />
      )}

      {pickerCustomer && (
        <MisaAccountObjectPicker
          customer={pickerCustomer}
          onClose={() => setPickerCustomer(null)}
        />
      )}
    </div>
  );
}
