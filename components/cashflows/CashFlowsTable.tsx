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
  Download,
  Loader2,
} from "lucide-react";
import type {
  CashFlow,
  CashFlowQueryParams,
} from "@/lib/types/cashflow";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { PermissionGate } from "../permissions/PermissionGate";
import { useCan } from "@/lib/hooks/useCan";
import { CodeLink } from "../shared/CodeLink";
import { ColumnToggle } from "../shared/ColumnToggle";
import { TablePagination } from "../shared/TablePagination";
import { usePageSize } from "@/lib/hooks/usePageSize";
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
const formatCNY = (value: number) => `${formatNumber(value, "en-US")} CNY`;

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

// Thông tin xuất hóa đơn của người nộp/nhận — cùng trường với thẻ "Thông tin
// xuất hóa đơn" của khách (CustomerInfoPanel) và của NCC (SupplierForm).
// Chỉ hiện trường có dữ liệu; đối tượng khác (nhân viên, khác) → "-".
function InvoiceInfoCell({ cf }: { cf: CashFlow }) {
  let name: string | null | undefined;
  let details: { label: string; value?: string | null }[] = [];

  if (cf.partnerType === "C" && cf.customer) {
    const c = cf.customer;
    const isOrg = Number(c.type) === 1;
    name = isOrg ? c.organization : c.invoiceBuyerName;
    details = isOrg
      ? [
          { label: "Người mua", value: c.invoiceBuyerName },
          { label: "MST", value: c.taxCode },
          { label: "Địa chỉ", value: c.invoiceAddress },
          { label: "Email", value: c.invoiceEmail },
        ]
      : [
          { label: "MST", value: c.taxCode },
          { label: "CCCD", value: c.invoiceCccdCmnd },
          { label: "Địa chỉ", value: c.invoiceAddress },
          { label: "Email", value: c.invoiceEmail },
        ];
  } else if (cf.partnerType === "S" && cf.supplier) {
    name = cf.supplier.organization;
    details = [{ label: "MST", value: cf.supplier.taxCode }];
  }

  const title = name?.trim();
  const shown = details.filter((d) => d.value?.trim());
  if (!title && shown.length === 0) return <>-</>;

  return (
    <div className="flex flex-col gap-0.5 leading-snug">
      {title && <span className="font-medium">{title}</span>}
      {shown.map((d) => (
        <span key={d.label} className="text-xs text-gray-500">
          {d.label}: {d.value}
        </span>
      ))}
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
    key: "invoiceInfo",
    label: "Thông tin xuất hóa đơn",
    visible: true,
    width: "260px",
    render: (cf) => <InvoiceInfoCell cf={cf} />,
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
  const [limit, setLimit] = usePageSize("cashFlowsPageSize");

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
      <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
        {/* Toolbar — bố cục và class theo InvoicesTable */}
        <div className="border-b px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
              Sổ quỹ
            </h2>
            <input
              type="text"
              placeholder="Tìm mã phiếu, người nộp/nhận, thông tin xuất HĐ..."
              title="Tìm theo mã phiếu, mã tham chiếu, người nộp/nhận, thông tin xuất hóa đơn (tên công ty, người mua, MST, CCCD, địa chỉ, email)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-96 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
            />
            {isFetching && !isLoading && (
              <Loader2
                className="w-4 h-4 animate-spin shrink-0 text-brand"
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
                  <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 w-44 overflow-hidden">
                    <button
                      onClick={() => openCreateModal("cash", true)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50">
                      Thu tiền mặt
                    </button>
                    <button
                      onClick={() => openCreateModal("bank", true)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-t border-gray-50">
                      Thu chuyển khoản
                    </button>
                    {/* <button
                      onClick={() => openCreateModal("ewallet", true)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-t border-gray-50">
                      Thu ví điện tử
                    </button> */}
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
                  <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 w-44 overflow-hidden">
                    <button
                      onClick={() => openCreateModal("cash", false)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50">
                      Chi tiền mặt
                    </button>
                    <button
                      onClick={() => openCreateModal("bank", false)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-t border-gray-50">
                      Chi chuyển khoản
                    </button>
                    {/* <button
                      onClick={() => openCreateModal("ewallet", false)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-t border-gray-50">
                      Chi ví điện tử
                    </button> */}
                  </div>
                )}
              </div>
            </PermissionGate>

            <div ref={exportRef} className="relative">
              <button
                onClick={() => setShowExportDropdown((p) => !p)}
                disabled={isExportingOverview}
                className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50">
                {isExportingOverview ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Xuất file
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showExportDropdown ? "rotate-180" : ""}`}
                />
              </button>
              {showExportDropdown && (
                <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 w-44 overflow-hidden">
                  <button
                    onClick={handleExportOverview}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50">
                    Tổng quan
                  </button>
                </div>
              )}
            </div>
            <ColumnToggle columns={columns} onToggle={toggleColumn} />
          </div>
        </div>

        {/* Tồn đầu kỳ / tổng thu / tổng chi / tồn cuối kỳ của toàn bộ tập đã lọc */}
        {canViewBalance && (
          <div className="border-b px-4 py-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm shrink-0 bg-gray-50/60">
            <div className="flex items-center gap-2">
              <span className="text-gray-500">Tồn đầu kỳ:</span>
              <span className="font-semibold text-gray-900 tabular-nums">
                {formatCurrency(Number(openingBalance || 0))}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-500">Tổng thu:</span>
              <span className="font-semibold text-green-600 tabular-nums">
                +{formatCurrency(totalReceipt)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-500">Tổng chi:</span>
              <span className="font-semibold text-red-600 tabular-nums">
                -{formatCurrency(totalPayment)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-500">Tồn cuối kỳ:</span>
              <span className="font-semibold text-brand tabular-nums">
                {formatCurrency(closingBalance)}
              </span>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="flex-1 overflow-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-2.5 text-left w-10 sticky left-0 bg-gray-50">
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
                    className="px-4 py-2.5 text-left font-medium text-gray-500 whitespace-nowrap text-xs uppercase tracking-wide"
                    style={{ width: col.width, minWidth: col.width }}>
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
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <div className="animate-spin rounded-full h-6 w-6 border-2 border-brand border-t-transparent" />
                      <span className="text-xs">Đang tải...</span>
                    </div>
                  </td>
                </tr>
              ) : cashFlows.length === 0 ? (
                <tr>
                  <td
                    colSpan={colSpan}
                    className="py-20 text-center text-gray-400">
                    <div className="text-sm">Không có phiếu thu/chi nào</div>
                  </td>
                </tr>
              ) : (
                cashFlows.map((cf) => {
                  const isExpanded = expandedCashFlowId === cf.id;
                  return (
                    <Fragment key={cf.id}>
                      <tr
                        className={`cursor-pointer transition-colors ${
                          isExpanded
                            ? "bg-brand-soft"
                            : "border-b hover:bg-gray-50"
                        }`}
                        onClick={() => toggleExpand(cf.id)}>
                        <td
                          className={`px-4 py-2.5 sticky left-0 z-10 ${
                            isExpanded
                              ? "bg-brand-soft border-t-2 border-l-2 border-brand"
                              : "bg-white"
                          }`}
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
                            className={`px-4 py-2.5 ${
                              isExpanded ? "border-t-2 border-brand" : ""
                            }`}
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
                        <td
                          className={`px-4 py-2.5 ${
                            isExpanded
                              ? "border-t-2 border-r-2 border-brand"
                              : ""
                          }`}>
                          <ChevronDown
                            className={`w-4 h-4 text-gray-400 transition-transform ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </td>
                      </tr>
                      {isExpanded && (
                        <CashFlowDetailRow
                          cashFlowId={cf.id}
                          colSpan={colSpan}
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
          unit="phiếu"
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />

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
