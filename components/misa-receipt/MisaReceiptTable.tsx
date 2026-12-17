"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Ban,
  Copy,
  Eye,
  Loader2,
  MinusCircle,
  MoreVertical,
  PenLine,
  RefreshCw,
  SearchCheck,
  ShieldOff,
  SlidersHorizontal,
  Square,
  Trash2,
  Undo2,
  UploadCloud,
  UserX,
  XCircle,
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
import { MisaReceiptDetailRow } from "./MisaReceiptDetailRow";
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
  // Dòng đang mở chi tiết + menu ⋮ đang mở (giống hóa đơn VAT).
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pickerCustomer, setPickerCustomer] = useState<ReceiptCustomer | null>(
    null
  );
  // Bấm "Dừng" khi đang đẩy hàng loạt → không gửi các lô kế tiếp.
  const bulkAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setOpenMenuKey(null);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const canPush = useCan("cashflows_misa", "push");
  const canDelete = useCan("cashflows_misa", "delete");

  const baseParams: ReceiptListParams = useMemo(
    () => ({
      from: filters.from || undefined,
      to: filters.to || undefined,
      source: filters.source || undefined,
      accountNumber: filters.accountNumbers.length
        ? filters.accountNumbers
        : undefined,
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

  // ── Biểu tượng cảnh báo + ghi chú ngắn dưới trạng thái ──
  const alertIcon = (row: ReceiptRow) => {
    const reasons = [
      ...row.blockReasons,
      ...(row.invalid ? ["Không còn hợp lệ, còn trên MISA"] : []),
      ...(row.sync.status === "FAILED" ? ["Thất bại"] : []),
      ...(row.changedAfterPush ? ["Đã thay đổi sau khi đẩy"] : []),
      ...row.warnings,
    ];
    if (reasons.length === 0) return null;
    const first = reasons[0];
    const [Icon, cls] = first.startsWith(DUPLICATE_PREFIX)
      ? [Copy, "text-orange-500"]
      : row.blockReasons.length > 0
        ? [Ban, "text-red-500"]
        : row.invalid || row.sync.status === "FAILED"
          ? [XCircle, "text-red-500"]
          : row.changedAfterPush
            ? [PenLine, "text-amber-600"]
            : [UserX, "text-orange-500"];
    return (
      <span title={reasons.join("\n")} className={`inline-flex ${cls}`}>
        <Icon className="w-4 h-4" aria-label={reasons.join(", ")} />
      </span>
    );
  };

  const statusNote = (row: ReceiptRow) => {
    const s = row.sync;
    const [text, cls] =
      s.status === "FAILED" && s.errorMessage
        ? [s.errorMessage, "text-red-700"]
        : row.blockReasons.length > 0
          ? [
              row.blockReasons[0],
              row.blockReasons[0].startsWith(DUPLICATE_PREFIX)
                ? "text-orange-700"
                : "text-red-700",
            ]
          : row.invalid
            ? ["Không còn hợp lệ, còn trên MISA", "text-red-700"]
            : row.changedAfterPush
              ? ["Đã thay đổi sau khi đẩy", "text-amber-700"]
              : s.status === "PENDING" && s.syncedAt
                ? [`Đã gửi ${formatDateTime(s.syncedAt)}`, "text-gray-500"]
                : s.status === "SKIP" && s.note
                  ? [s.note, "text-gray-500"]
                  : [null, ""];
    if (!text) return null;
    return (
      <div className={`text-xs mt-1 line-clamp-2 break-words ${cls}`} title={text}>
        {text}
      </div>
    );
  };

  const renderCustomers = (row: ReceiptRow) => {
    if (row.customers.length === 0)
      return <span className="text-gray-400">-</span>;
    const pick = (c: ReceiptCustomer) => (e: React.MouseEvent) => {
      e.stopPropagation();
      setPickerCustomer(c);
    };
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
            <div className="text-xs mt-0.5">
              {c.misa ? (
                <span className="text-brand-dark">
                  → {c.misa.accountObjectCode} · {c.misa.accountObjectName}
                  <span className="text-gray-500">
                    {" "}
                    · {MATCHED_BY_LABEL[c.misa.matchedBy] ?? c.misa.matchedBy}
                  </span>
                  {canPush && (
                    <>
                      {" · "}
                      <button
                        onClick={pick(c)}
                        className="text-brand hover:underline">
                        Đổi
                      </button>
                    </>
                  )}
                </span>
              ) : (
                <span className="text-orange-700">
                  → chưa ghép khách MISA
                  {canPush && (
                    <>
                      {" · "}
                      <button
                        onClick={pick(c)}
                        className="text-brand hover:underline">
                        Chọn khách MISA
                      </button>
                    </>
                  )}
                </span>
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
    if (items.length === 0)
      return <span className="text-gray-400 text-xs">Không có</span>;
    return <div className="flex flex-col items-start gap-1">{items}</div>;
  };

  // ── Thao tác 1 dòng: dùng chung cho menu ⋮ và dòng chi tiết ──
  type RowAction = {
    key: string;
    label: string;
    Icon: typeof Eye;
    iconClass: string;
    onClick: () => void;
    primary?: boolean;
    danger?: boolean;
  };
  const rowActions = (row: ReceiptRow): RowAction[] => {
    const status = row.sync.status;
    const list: RowAction[] = [];
    if (canPush && status === "NOT_PUSHED" && isPushable(row))
      list.push({ key: "push", label: "Đẩy Misa", Icon: UploadCloud, iconClass: "text-brand", onClick: () => handlePush(row, false), primary: true });
    if (canPush && canRepush(row))
      list.push({ key: "repush", label: "Đẩy lại", Icon: RefreshCw, iconClass: "text-amber-600", onClick: () => handlePush(row, true), primary: true });
    if (canPush && row.blockReasons.some((b) => b.startsWith(DUPLICATE_PREFIX)))
      list.push({ key: "unblock", label: "Bỏ chặn", Icon: ShieldOff, iconClass: "text-orange-600", onClick: () => handleUnblock(row) });
    if (canPush && (status === "NOT_PUSHED" || status === "FAILED"))
      list.push({ key: "manual", label: "Đánh dấu đã nhập tay", Icon: MinusCircle, iconClass: "text-gray-500", onClick: () => handleMarkManual(row) });
    if (canPush && status === "SKIP")
      list.push({ key: "unmanual", label: "Bỏ đánh dấu", Icon: Undo2, iconClass: "text-gray-500", onClick: () => handleUnmarkManual(row) });
    if (canDelete && row.sync.orgRefId && status !== "SKIP")
      list.push({ key: "delete", label: "Xoá trên Misa", Icon: Trash2, iconClass: "", onClick: () => handleDelete(row), danger: true });
    return list;
  };

  const toggleExpand = (key: string) =>
    setExpandedKey((prev) => (prev === key ? null : key));

  const COLS = 11;
  const thCls =
    "px-4 py-2.5 text-left font-medium text-gray-500 whitespace-nowrap text-xs uppercase tracking-wide";

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white m-4 md:ml-0 border rounded-xl min-w-0 min-h-[480px] md:min-h-0">
      {/* Thanh công cụ (giống Hóa đơn VAT) */}
      <div className="border-b px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            onClick={onToggleFilters}
            className="md:hidden p-1.5 border rounded-lg text-gray-600"
            aria-label="Bộ lọc">
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
            Sổ quỹ Misa
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm số chứng từ, phiếu thu, khách..."
            aria-label="Tìm kiếm"
            className="w-64 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
              className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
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

      {/* Chọn tất cả theo bộ lọc */}
      {(selectAllMatching || canSelectAllMatching) && (
        <div className="border-b px-4 py-2 text-sm bg-brand-soft text-gray-700 shrink-0 flex flex-wrap items-center gap-2">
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
      <div className="flex-1 overflow-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
        <table className="w-full min-w-[1100px] text-sm">
          <thead className="bg-gray-50 sticky top-0 z-20">
            <tr>
              <th className="px-4 py-2.5 text-left w-10 sticky left-0 bg-gray-50">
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
              <th className="w-8 px-2 py-2.5" />
              <th className={thCls}>Số chứng từ</th>
              <th className={thCls}>Ngày</th>
              <th className={thCls}>Nguồn</th>
              <th className={thCls}>Tài khoản</th>
              <th className={thCls}>Phiếu thu POS</th>
              <th className={`${thCls} min-w-[260px]`}>
                Khách POS → khách MISA
              </th>
              <th className={`${thCls} !text-right`}>Số tiền</th>
              <th className={`${thCls} min-w-[180px]`}>Trạng thái Misa</th>
              <th className="px-4 py-2.5 w-8" />
            </tr>
          </thead>
          <tbody>
            {summary && total > 0 && (
              <tr className="bg-gray-50/60 border-b">
                <td className="px-4 py-2.5 sticky left-0 bg-gray-50/60" />
                <td className="w-8 px-2 py-2.5" />
                <td colSpan={6} className="px-4 py-2.5 text-xs text-gray-500">
                  {formatNumber(total)} dòng · SePay{" "}
                  {formatNumber(summary.sepay)} / Nhập tay{" "}
                  {formatNumber(summary.cashFlow)}
                </td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap font-semibold text-gray-900">
                  {formatCurrency(summary.totalAmount)}
                </td>
                <td className="px-4 py-2.5" />
                <td className="px-4 py-2.5" />
              </tr>
            )}
            {isLoading ? (
              <tr>
                <td colSpan={COLS} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-2 text-gray-400">
                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-brand border-t-transparent" />
                    <span className="text-xs">Đang tải...</span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={COLS} className="py-20 text-center text-gray-400">
                  <div className="text-sm">Không có dòng nào</div>
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const pushable = isPushable(row);
                const expanded = expandedKey === row.key;
                const top = expanded ? "border-t-2 border-brand" : "";
                const actions = rowActions(row);
                return (
                  <Fragment key={row.key}>
                    <tr
                      onClick={() => toggleExpand(row.key)}
                      className={`cursor-pointer align-top transition-colors ${
                        expanded ? "bg-brand-soft" : "border-b hover:bg-gray-50"
                      }`}>
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className={`px-4 py-2.5 sticky left-0 z-10 ${
                          expanded
                            ? "bg-brand-soft border-t-2 border-l-2 border-brand"
                            : "bg-white"
                        }`}>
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
                      <td className={`w-8 px-2 py-2.5 text-center ${top}`}>
                        {alertIcon(row)}
                      </td>
                      <td
                        className={`px-4 py-2.5 font-semibold text-brand break-all max-w-[180px] ${top}`}
                        title={row.content ?? undefined}>
                        {row.refno}
                      </td>
                      <td className={`px-4 py-2.5 whitespace-nowrap ${top}`}>
                        {formatReceiptDate(row.date)}
                      </td>
                      <td className={`px-4 py-2.5 ${top}`}>
                        <ReceiptSourceChip source={row.sourceType} />
                      </td>
                      <td className={`px-4 py-2.5 whitespace-nowrap ${top}`}>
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
                      <td
                        className={`px-4 py-2.5 whitespace-nowrap ${top}`}
                        onClick={(e) => e.stopPropagation()}>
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
                      <td className={`px-4 py-2.5 ${top}`}>
                        {renderCustomers(row)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right whitespace-nowrap font-medium ${top}`}>
                        {formatCurrency(row.amount)}
                      </td>
                      <td className={`px-4 py-2.5 max-w-[240px] ${top}`}>
                        <ReceiptStatusBadge status={row.sync.status} />
                        {statusNote(row)}
                      </td>
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className={`px-4 py-2.5 ${
                          expanded ? "border-t-2 border-r-2 border-brand" : ""
                        }`}>
                        <div className="relative">
                          <button
                            onClick={() =>
                              setOpenMenuKey((prev) =>
                                prev === row.key ? null : row.key
                              )
                            }
                            aria-label="Thao tác"
                            className="p-1 rounded hover:bg-gray-100 text-gray-500">
                            {rowBusy(row.key) ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <MoreVertical className="w-4 h-4" />
                            )}
                          </button>
                          {openMenuKey === row.key && (
                            <div
                              ref={menuRef}
                              className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-30 w-48 overflow-hidden">
                              <button
                                onClick={() => {
                                  setOpenMenuKey(null);
                                  setExpandedKey(row.key);
                                }}
                                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2">
                                <Eye className="w-4 h-4 text-gray-500" />
                                Xem trước
                              </button>
                              {actions.map((a) => (
                                <button
                                  key={a.key}
                                  onClick={() => {
                                    setOpenMenuKey(null);
                                    a.onClick();
                                  }}
                                  disabled={rowBusy(row.key)}
                                  className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50 ${
                                    a.danger
                                      ? "border-t border-gray-100 text-red-600"
                                      : ""
                                  }`}>
                                  <a.Icon className={`w-4 h-4 ${a.iconClass}`} />
                                  {a.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expanded && (
                      <MisaReceiptDetailRow
                        rowKey={row.key}
                        colSpan={COLS}
                        customers={renderCustomers(row)}
                        issues={renderIssues(row)}
                        actions={actions.map((a) => (
                          <button
                            key={a.key}
                            onClick={a.onClick}
                            disabled={rowBusy(row.key)}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 disabled:opacity-50 ${
                              a.primary
                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                : a.danger
                                  ? "border border-red-200 text-red-600 hover:bg-red-50"
                                  : "border border-gray-300 text-gray-700 hover:bg-gray-50"
                            }`}>
                            <a.Icon
                              className={`w-4 h-4 ${a.primary ? "" : a.iconClass}`}
                            />
                            {a.label}
                          </button>
                        ))}
                      />
                    )}
                  </Fragment>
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

      {pickerCustomer && (
        <MisaAccountObjectPicker
          customer={pickerCustomer}
          onClose={() => setPickerCustomer(null)}
        />
      )}
    </div>
  );
}
