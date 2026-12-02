"use client";

import { useState, useEffect, Fragment, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import {
  useCashFlows,
  useExportCashFlows,
} from "@/lib/hooks/useCashflows";
import { useBranchStore } from "@/lib/store/branch";
import {
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Loader2,
} from "lucide-react";
import type {
  CashFlow,
  CashFlowQueryParams,
} from "@/lib/types/cashflow";
import { formatCurrency } from "@/lib/utils";
import { PermissionGate } from "../permissions/PermissionGate";
import { useCan } from "@/lib/hooks/useCan";
import { CodeLink } from "../shared/CodeLink";
import { ColumnToggle } from "../shared/ColumnToggle";
import {
  useColumnVisibility,
  type ColumnConfig,
} from "@/lib/hooks/useColumnVisibility";

const CashFlowDetailRow = dynamic(
  () =>
    import("./CashFlowDetailRow").then((module) => module.CashFlowDetailRow),
  { ssr: false }
);

const CreateCashFlowModal = dynamic(
  () =>
    import("./CreateCashFlowModal").then(
      (module) => module.CreateCashFlowModal
    ),
  { ssr: false }
);

interface CashFlowsTableProps {
  filters: CashFlowQueryParams;
}

const STATUS_COLOR: Record<number, string> = {
  0: "bg-green-100 text-green-700",
  2: "bg-red-100 text-red-700",
};

const METHOD_TEXT: Record<string, string> = {
  cash: "Tiền mặt",
  transfer: "Chuyển khoản",
};

// Format số CNY (làm tròn 2 chữ số thập phân, dấu phẩy phân cách hàng nghìn)
const formatCNY = (value: number) =>
  new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 2,
  }).format(value) + " CNY";

// Cell hiển thị 2-dòng cho cột tiền tệ khi NCC nước ngoài:
//   Dòng 1 (chính): X CNY
//   Dòng 2 (phụ):   (~Y VND)
// NCC nội địa → fallback formatCurrency bình thường (1 dòng).
function CashFlowAmountCell({ cf }: { cf: CashFlow }) {
  const isForeign = cf.partnerType === "S" && cf.currency === "CNY";
  if (!isForeign) {
    return (
      <span
        className={`font-medium ${
          cf.isReceipt ? "text-green-600" : "text-red-600"
        }`}>
        {cf.isReceipt ? "+" : "-"}
        {formatCurrency(Number(cf.amount))}
      </span>
    );
  }
  return (
    <div className="flex flex-col items-end leading-tight whitespace-nowrap">
      <span
        className={`text-sm font-semibold ${
          cf.isReceipt ? "text-green-600" : "text-red-600"
        }`}>
        {cf.foreignAmount != null
          ? formatCNY(Number(cf.foreignAmount))
          : formatCNY(Number(cf.amount) / (Number(cf.exchangeRate) || 1))}
      </span>
      <span className="text-xs text-gray-400">
        (~{formatCurrency(Math.abs(Number(cf.amount)))})
      </span>
    </div>
  );
}

const formatDateTime = (d?: string) =>
  d ? new Date(d).toLocaleString("vi-VN") : "-";

const DEFAULT_COLUMNS: ColumnConfig<CashFlow>[] = [
  {
    key: "code",
    label: "Mã phiếu",
    visible: true,
    width: "160px",
    render: (cf) => <CodeLink entity="cashflow" code={cf.code} />,
  },
  {
    key: "relatedCodes",
    label: "Mã phiếu liên quan",
    visible: true,
    width: "160px",
    // Mỗi mã một dòng; cùng nguồn với tab "Mã phiếu liên quan" của dòng chi tiết.
    render: (cf) =>
      cf.relatedCodes?.length ? (
        <div className="flex flex-col gap-0.5">
          {cf.relatedCodes.map((r) => (
            <CodeLink
              key={`${r.entity}-${r.code}`}
              entity={r.entity}
              code={r.code}
            />
          ))}
        </div>
      ) : (
        "-"
      ),
  },
  {
    key: "transDate",
    label: "Thời gian",
    visible: true,
    width: "160px",
    render: (cf) => formatDateTime(cf.transDate),
  },
  {
    key: "type",
    label: "Loại phiếu",
    visible: true,
    width: "120px",
    render: (cf) => (
      <span
        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
          cf.isReceipt
            ? "bg-green-100 text-green-700"
            : "bg-red-100 text-red-700"
        }`}>
        {cf.isReceipt ? "Phiếu thu" : "Phiếu chi"}
      </span>
    ),
  },
  {
    key: "amount",
    label: "Số tiền",
    visible: true,
    width: "150px",
    render: (cf) => <CashFlowAmountCell cf={cf} />,
  },
  {
    key: "method",
    label: "Phương thức",
    visible: true,
    width: "130px",
    render: (cf) => METHOD_TEXT[cf.method] || cf.method || "-",
  },
  {
    key: "sepayReferenceCode",
    label: "Mã tham chiếu",
    visible: true,
    width: "150px",
    render: (cf) => cf.sepayReferenceCode || "-",
  },
  {
    key: "partnerName",
    label: "Người nộp/nhận",
    visible: true,
    width: "180px",
    render: (cf) => cf.partnerName || "-",
  },
  {
    key: "partnerCode",
    label: "Mã KH/NCC",
    visible: true,
    width: "150px",
    render: (cf) => {
      if (cf.partnerType === "C" && cf.customer?.code) {
        return <CodeLink entity="customer" code={cf.customer.code} withIcon />;
      }
      if (cf.partnerType === "S" && cf.supplier?.code) {
        return <CodeLink entity="supplier" code={cf.supplier.code} withIcon />;
      }
      return "-";
    },
  },
  {
    key: "cashFlowGroup",
    label: "Loại thu/chi",
    visible: true,
    width: "150px",
    render: (cf) => cf.cashFlowGroupName || cf.cashFlowGroup?.name || "-",
  },
  {
    key: "branch",
    label: "Chi nhánh",
    visible: false,
    width: "150px",
    render: (cf) => cf.branchName || cf.branch?.name || "-",
  },
  {
    key: "creator",
    label: "Người tạo",
    visible: false,
    width: "140px",
    render: (cf) => cf.creatorName || cf.creator?.name || "-",
  },
  {
    key: "createdAt",
    label: "Ngày tạo",
    visible: false,
    width: "160px",
    render: (cf) => formatDateTime(cf.createdAt),
  },
  {
    key: "description",
    label: "Ghi chú",
    visible: false,
    width: "200px",
    render: (cf) => cf.description || "-",
  },
  {
    key: "account",
    label: "Tài khoản NH",
    visible: false,
    width: "180px",
    render: (cf) =>
      cf.account ? `${cf.account.bankName} - ${cf.account.accountNumber}` : "-",
  },
  {
    key: "status",
    label: "Trạng thái",
    visible: true,
    width: "140px",
    render: (cf) => (
      <span
        className={`inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-medium ${
          STATUS_COLOR[cf.status] || "bg-gray-100 text-gray-700"
        }`}>
        {cf.status === 0
          ? cf.isReceipt
            ? "Đã thanh toán"
            : "Đã chi"
          : cf.status === 2
            ? "Đã hủy"
            : "Đang xử lý"}
      </span>
    ),
  },
];

export function CashFlowsTable({
  filters,
}: CashFlowsTableProps) {
  const { selectedBranch } = useBranchStore();
  const selectedBranchId = selectedBranch?.id;
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [expandedCashFlowId, setExpandedCashFlowId] = useState<number | null>(
    null
  );
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Create modal state
  const [createModalType, setCreateModalType] = useState<
    "cash" | "bank" | "ewallet" | null
  >(null);
  const [createModalIsReceipt, setCreateModalIsReceipt] = useState(true);
  const [showReceiptDropdown, setShowReceiptDropdown] = useState(false);
  const [showPaymentDropdown, setShowPaymentDropdown] = useState(false);
  const receiptDropdownRef = useRef<HTMLDivElement>(null);
  const paymentDropdownRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const { exportOverview, isExportingOverview } = useExportCashFlows();
  const canViewBalance = useCan("cash_flows", "view_balance");

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset page khi filter/search/tab đổi
  useEffect(() => {
    const timer = window.setTimeout(() => setPage(1), 0);
    return () => window.clearTimeout(timer);
  }, [debouncedSearch, filters]);

  const effectiveFilters = filters;

  const { columns, visibleColumns, toggleColumn } = useColumnVisibility(
    "cashFlowTableColumns",
    DEFAULT_COLUMNS
  );

  // Bộ filter dùng chung cho cả list, summary và opening-balance — KHÔNG kèm
  // phân trang, để tổng thu/chi tính trên TOÀN BỘ tập đã lọc (không bị giới hạn
  // theo số phiếu của 1 trang).
  const summaryFilters = useMemo(
    () => ({
      // Mở theo mã phiếu thì không lọc chi nhánh. Sidebar đã báo chi nhánh (kể
      // cả [] = tất cả) thì theo sidebar; chưa báo thì tạm theo header.
      ...(effectiveFilters.code || effectiveFilters.branchIds
        ? {}
        : { branchIds: selectedBranchId ? [selectedBranchId] : undefined }),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...effectiveFilters,
    }),
    [effectiveFilters, selectedBranchId, debouncedSearch]
  );

  const listParams = useMemo<CashFlowQueryParams>(
    () => ({
      pageSize: limit,
      currentItem: (page - 1) * limit,
      includeSummary: canViewBalance,
      includeRelatedCodes: true,
      ...summaryFilters,
    }),
    [canViewBalance, limit, page, summaryFilters]
  );

  const { data, isLoading, isFetching } = useCashFlows(listParams);

  // Đóng dropdown khi click ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        receiptDropdownRef.current &&
        !receiptDropdownRef.current.contains(e.target as Node)
      ) {
        setShowReceiptDropdown(false);
      }
      if (
        paymentDropdownRef.current &&
        !paymentDropdownRef.current.contains(e.target as Node)
      ) {
        setShowPaymentDropdown(false);
      }
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setShowExportDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const cashFlows = useMemo(() => data?.data ?? [], [data?.data]);
  const total = data?.total ?? 0;
  const totalPages = useMemo(
    () => Math.ceil(total / limit) || 1,
    [total, limit]
  );

  const handleExportOverview = async () => {
    setShowExportDropdown(false);
    // Cùng bộ lọc với danh sách (gồm cả ô tìm) để file khớp những gì đang thấy.
    await exportOverview(summaryFilters);
  };

  const openingBalance = data?.summary?.openingBalance ?? 0;
  const totalReceipt = data?.summary?.totalReceipt ?? 0;
  const totalPayment = data?.summary?.totalPayment ?? 0;

  const closingBalance = useMemo(
    () => Number(openingBalance) + Number(totalReceipt) - Number(totalPayment),
    [openingBalance, totalReceipt, totalPayment]
  );

  useEffect(() => {
    const visibleIds = new Set(cashFlows.map((cashFlow) => cashFlow.id));
    const timer = window.setTimeout(() => {
      setSelectedIds((current) => {
        const next = current.filter((id) => visibleIds.has(id));
        return next.length === current.length ? current : next;
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [cashFlows]);

  const toggleSelectAll = () =>
    setSelectedIds(
      selectedIds.length === cashFlows.length ? [] : cashFlows.map((c) => c.id)
    );

  const toggleSelect = (id: number) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );

  const toggleExpand = (id: number) =>
    setExpandedCashFlowId((prev) => (prev === id ? null : id));

  const colSpan = visibleColumns.length + 2; // checkbox + chevron

  const openCreateModal = (
    type: "cash" | "bank" | "ewallet",
    isReceipt: boolean
  ) => {
    setCreateModalType(type);
    setCreateModalIsReceipt(isReceipt);
    setShowReceiptDropdown(false);
    setShowPaymentDropdown(false);
  };

  return (
    <PermissionGate resource="cash_flows" action="view">
      <div className="dt-panel !rounded-xl flex-1 flex flex-col overflow-hidden mt-4 mr-4 mb-4 min-w-0">
        {/* Toolbar */}
        <div
          className="border-b px-4 py-2.5 flex items-center justify-between gap-4 shrink-0"
          style={{ borderColor: "var(--dt-border)" }}>
          <div className="flex items-center gap-3 min-w-0">
            <h2
              className="text-base font-semibold whitespace-nowrap"
              style={{ color: "var(--dt-text)" }}>
              Sổ quỹ
            </h2>
            <input
              type="text"
              placeholder="Tìm mã phiếu, mã tham chiếu, người nộp..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="dt-input !rounded-lg w-64"
            />
            {isFetching && !isLoading && (
              <Loader2
                className="w-4 h-4 animate-spin shrink-0"
                style={{ color: "var(--dt-primary)" }}
                aria-label="Đang cập nhật danh sách"
              />
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PermissionGate resource="cash_flows" action="create">
              {/* Nút Phiếu thu */}
              <div ref={receiptDropdownRef} className="relative">
                <button
                  onClick={() => {
                    setShowReceiptDropdown((v) => !v);
                    setShowPaymentDropdown(false);
                  }}
                  className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium flex items-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  Phiếu thu
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${showReceiptDropdown ? "rotate-180" : ""}`}
                  />
                </button>
                {showReceiptDropdown && (
                  <div
                    className="absolute left-0 top-full mt-1 bg-white border rounded-xl shadow-lg z-20 w-44 overflow-hidden"
                    style={{ borderColor: "var(--dt-border)" }}>
                    <div className="py-1">
                      <button
                        onClick={() => openCreateModal("cash", true)}
                        className="dt-menu-item w-full text-left px-3 py-2 text-sm">
                        Thu tiền mặt
                      </button>
                      <button
                        onClick={() => openCreateModal("bank", true)}
                        className="dt-menu-item w-full text-left px-3 py-2 text-sm border-t"
                        style={{ borderColor: "var(--dt-border)" }}>
                        Thu chuyển khoản
                      </button>
                      {/* <button
                        onClick={() => openCreateModal("ewallet", true)}
                        className="dt-menu-item w-full text-left px-3 py-2 text-sm border-t"
                        style={{ borderColor: "var(--dt-border)" }}>
                        Thu ví điện tử
                      </button> */}
                    </div>
                  </div>
                )}
              </div>

              {/* Nút Phiếu chi */}
              <div ref={paymentDropdownRef} className="relative">
                <button
                  onClick={() => {
                    setShowPaymentDropdown((v) => !v);
                    setShowReceiptDropdown(false);
                  }}
                  className="px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium flex items-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  Phiếu chi
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${showPaymentDropdown ? "rotate-180" : ""}`}
                  />
                </button>
                {showPaymentDropdown && (
                  <div
                    className="absolute left-0 top-full mt-1 bg-white border rounded-xl shadow-lg z-20 w-44 overflow-hidden"
                    style={{ borderColor: "var(--dt-border)" }}>
                    <div className="py-1">
                      <button
                        onClick={() => openCreateModal("cash", false)}
                        className="dt-menu-item w-full text-left px-3 py-2 text-sm">
                        Chi tiền mặt
                      </button>
                      <button
                        onClick={() => openCreateModal("bank", false)}
                        className="dt-menu-item w-full text-left px-3 py-2 text-sm border-t"
                        style={{ borderColor: "var(--dt-border)" }}>
                        Chi chuyển khoản
                      </button>
                      {/* <button
                        onClick={() => openCreateModal("ewallet", false)}
                        className="dt-menu-item w-full text-left px-3 py-2 text-sm border-t"
                        style={{ borderColor: "var(--dt-border)" }}>
                        Chi ví điện tử
                      </button> */}
                    </div>
                  </div>
                )}
              </div>
            </PermissionGate>
            <div ref={exportRef} className="relative">
              <button
                onClick={() => setShowExportDropdown((p) => !p)}
                disabled={isExportingOverview}
                className="px-3 py-1.5 border rounded-lg text-sm font-medium flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                style={{
                  borderColor: "var(--dt-border)",
                  color: "var(--dt-text-secondary)",
                }}>
                {isExportingOverview ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Xuất file
              </button>
              {showExportDropdown && (
                <div
                  className="absolute right-0 top-full mt-1 bg-white border rounded-xl shadow-lg z-20 w-44 overflow-hidden"
                  style={{ borderColor: "var(--dt-border)" }}>
                  <button
                    onClick={handleExportOverview}
                    className="dt-menu-item w-full text-left px-3 py-2 text-sm">
                    Tổng quan
                  </button>
                </div>
              )}
            </div>
            <ColumnToggle columns={columns} onToggle={toggleColumn} />
          </div>
        </div>

        {canViewBalance && (
          <div
            className="px-4 py-2 border-b flex items-center gap-6 text-sm shrink-0"
            style={{
              background: "var(--dt-cyan-bg)",
              borderColor: "var(--dt-border)",
            }}>
            <div className="flex items-center gap-2">
              <span style={{ color: "var(--dt-text-muted)" }}>Tồn đầu kỳ:</span>
              <span
                className="font-semibold dt-mono"
                style={{ color: "var(--dt-text)" }}>
                {formatCurrency(Number(openingBalance || 0))}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span style={{ color: "var(--dt-text-muted)" }}>Tổng thu:</span>
              <span className="font-semibold dt-mono text-green-600">
                +{formatCurrency(totalReceipt)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span style={{ color: "var(--dt-text-muted)" }}>Tổng chi:</span>
              <span className="font-semibold dt-mono text-red-600">
                -{formatCurrency(totalPayment)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span style={{ color: "var(--dt-text-muted)" }}>
                Tồn cuối kỳ:
              </span>
              <span
                className="font-semibold dt-mono"
                style={{ color: "var(--dt-primary)" }}>
                {formatCurrency(closingBalance)}
              </span>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead
              className="sticky top-0 z-10"
              style={{ background: "var(--dt-bg-soft)" }}>
              <tr>
                <th
                  className="px-4 py-2.5 text-left w-10 sticky left-0"
                  style={{ background: "var(--dt-bg-soft)" }}>
                  <input
                    type="checkbox"
                    checked={
                      cashFlows.length > 0 &&
                      selectedIds.length === cashFlows.length
                    }
                    onChange={toggleSelectAll}
                    className="cursor-pointer"
                  />
                </th>
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    className="px-4 py-2.5 text-left font-medium whitespace-nowrap text-xs uppercase tracking-wide"
                    style={{
                      width: col.width,
                      minWidth: col.width,
                      color: "var(--dt-text-muted)",
                    }}>
                    {col.label}
                  </th>
                ))}
                <th className="px-4 py-2.5 w-8" />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={colSpan} className="py-16 text-center">
                    <div
                      className="flex flex-col items-center gap-2"
                      style={{ color: "var(--dt-text-muted)" }}>
                      <div
                        className="animate-spin rounded-full h-6 w-6 border-2 border-t-transparent"
                        style={{
                          borderColor: "var(--dt-primary)",
                          borderTopColor: "transparent",
                        }}
                      />
                      <span className="text-xs">Đang tải...</span>
                    </div>
                  </td>
                </tr>
              ) : cashFlows.length === 0 ? (
                <tr>
                  <td
                    colSpan={colSpan}
                    className="py-20 text-center"
                    style={{ color: "var(--dt-text-muted)" }}>
                    <div className="text-sm">Không có phiếu thu/chi nào</div>
                  </td>
                </tr>
              ) : (
                cashFlows.map((cf) => (
                  <Fragment key={cf.id}>
                    <tr
                      className="border-b cursor-pointer transition-colors dt-row"
                      data-expanded={expandedCashFlowId === cf.id}
                      style={{ borderColor: "var(--dt-border)" }}
                      onClick={() => toggleExpand(cf.id)}>
                      <td
                        className="px-4 py-2.5 sticky left-0 z-10 dt-row-sticky"
                        data-expanded={expandedCashFlowId === cf.id}
                        onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(cf.id)}
                          onChange={() => toggleSelect(cf.id)}
                          className="cursor-pointer"
                        />
                      </td>
                      {visibleColumns.map((col) => (
                        <td
                          key={col.key}
                          className="px-4 py-2.5"
                          style={{
                            width: col.width,
                            minWidth: col.width,
                            maxWidth: col.width,
                            wordWrap: "break-word",
                            whiteSpace: "normal",
                          }}>
                          {col.render(cf)}
                        </td>
                      ))}
                      <td className="px-4 py-2.5">
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            expandedCashFlowId === cf.id ? "rotate-180" : ""
                          }`}
                          style={{ color: "var(--dt-text-muted)" }}
                        />
                      </td>
                    </tr>
                    {expandedCashFlowId === cf.id && (
                      <CashFlowDetailRow cashFlowId={cf.id} colSpan={colSpan} />
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination — giống InvoicesTable */}
        <div
          className="border-t px-4 py-2 flex items-center justify-between text-sm shrink-0"
          style={{ borderColor: "var(--dt-border)" }}>
          <div
            className="flex items-center gap-2"
            style={{ color: "var(--dt-text-secondary)" }}>
            <span>Hiển thị</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="dt-select dt-select-sm !rounded-lg">
              {[15, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span>{total > 0 ? ` • ${total.toLocaleString()} phiếu` : ""}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(1)}
              disabled={page <= 1}
              className="dt-icon-btn p-1 rounded disabled:opacity-40">
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="dt-icon-btn p-1 rounded disabled:opacity-40">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span
              className="text-sm px-2 dt-mono"
              style={{ color: "var(--dt-text-secondary)" }}>
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="dt-icon-btn p-1 rounded disabled:opacity-40">
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage(totalPages)}
              disabled={page >= totalPages}
              className="dt-icon-btn p-1 rounded disabled:opacity-40">
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Create Modal */}
        {createModalType && (
          <CreateCashFlowModal
            isOpen={true}
            onClose={() => setCreateModalType(null)}
            type={createModalType}
            isReceipt={createModalIsReceipt}
          />
        )}
      </div>
    </PermissionGate>
  );
}
