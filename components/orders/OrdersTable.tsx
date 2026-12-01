"use client";

import { useState, useEffect, Fragment, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import {
  useOrders,
  useOrdersTotals,
  useExportOrders,
} from "@/lib/hooks/useOrders";
import { useBranchStore } from "@/lib/store/branch";
import {
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Download,
  Loader2,
} from "lucide-react";
import type { Order } from "@/lib/types/order";
import type { CustomerSearchResult } from "@/lib/types/customer";
import { getDebtRuleTypeLabel } from "@/lib/api/debt-tracking";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PermissionGate } from "../permissions/PermissionGate";
import { CodeLink } from "../shared/CodeLink";
import { InvoiceAlertIcons } from "../invoices/InvoiceAlertIcons";
import { ColumnToggle } from "../shared/ColumnToggle";
import {
  EMPTY_ORDER_ADVANCED_SEARCH,
  OrdersAdvancedSearch,
} from "./OrdersAdvancedSearch";
import {
  useColumnVisibility,
  type ColumnConfig,
} from "@/lib/hooks/useColumnVisibility";

const OrderDetailRow = dynamic(
  () => import("./OrderDetailRow").then((m) => m.OrderDetailRow),
  {
    ssr: false,
    loading: () => (
      <tr>
        <td className="py-8 text-center text-gray-400 text-sm">
          Đang tải chi tiết...
        </td>
      </tr>
    ),
  }
);

interface OrdersTableProps {
  filters: any;
  onCreateClick: () => void;
  onEditClick: (order: Order) => void;
  /** Mã đơn cần tự mở rộng chi tiết khi vào trang qua deep-link (?Code=). */
  autoExpandCode?: string;
  onClearCode?: () => void;
}

const STATUS_COLOR: Record<number, string> = {
  1: "bg-yellow-100 text-yellow-700",
  2: "bg-blue-100 text-blue-700",
  3: "bg-green-100 text-green-700",
  4: "bg-red-100 text-red-700",
  5: "bg-teal-100 text-teal-700",
  6: "bg-teal-100 text-teal-600",
};

const STATUS_TEXT: Record<number, string> = {
  1: "Phiếu tạm",
  2: "Đang giao",
  3: "Hoàn thành",
  4: "Đã hủy",
  5: "Đã xác nhận",
  6: "Ra 1 phần HĐ",
};

const DEFAULT_COLUMNS: ColumnConfig<Order>[] = [
  {
    key: "code",
    label: "Mã đặt hàng",
    visible: true,
    width: "140px",
    render: (o) => <CodeLink entity="order" code={o.code} />,
  },
  {
    key: "invoiceCode",
    label: "Mã hóa đơn",
    visible: true,
    width: "160px",
    render: (o) =>
      o.invoices && o.invoices.length > 0
        ? o.invoices.map((inv, idx) => (
            <Fragment key={inv.code ?? idx}>
              {idx > 0 && <span className="text-gray-400"> | </span>}
              <CodeLink entity="invoice" code={inv.code} />
            </Fragment>
          ))
        : "-",
  },
  {
    key: "orderDate",
    label: "Thời gian mua hàng",
    visible: true,
    width: "160px",
    render: (o) => formatDate(o.orderDate),
  },
  {
    key: "createTime",
    label: "Thời gian tạo",
    visible: true,
    width: "160px",
    render: (o) => formatDate(o.createdAt),
  },
  {
    key: "updateDate",
    label: "Thời gian cập nhật",
    visible: false,
    width: "160px",
    render: (o) => formatDate(o.updatedAt),
  },
  {
    key: "customer",
    label: "Khách hàng",
    visible: true,
    width: "180px",
    render: (o) => o.customer?.name || "Khách vãng lai",
  },
  {
    key: "phone",
    label: "Điện thoại",
    visible: false,
    width: "140px",
    render: (o) => o.customer?.contactNumber || o.customer?.phone || "-",
  },
  {
    key: "address",
    label: "Địa chỉ",
    visible: false,
    width: "200px",
    render: (o) => o.delivery?.address || "-",
  },
  {
    key: "area",
    label: "Khu vực",
    visible: false,
    width: "160px",
    render: (o) => o.delivery?.locationName || "-",
  },
  {
    key: "ward",
    label: "Phường/Xã",
    visible: false,
    width: "160px",
    render: (o) => o.delivery?.wardName || "-",
  },
  // {
  //   key: "deliveryPartner",
  //   label: "Đối tác giao hàng",
  //   visible: false,
  //   width: "180px",
  //   render: (o) => o.delivery?.partnerDelivery?.name || "-",
  // },
  {
    key: "receiver",
    label: "Người nhận",
    visible: false,
    width: "160px",
    render: (o) => o.delivery?.receiver || "-",
  },
  {
    key: "creator",
    label: "Người tạo",
    visible: false,
    width: "140px",
    render: (o) => o.soldBy?.name || o.creator?.name || "-",
  },
  // {
  //   key: "salesChannel",
  //   label: "Kênh bán",
  //   visible: false,
  //   width: "140px",
  //   render: (o) => o.saleChannel?.name || "Khác",
  // },
  {
    key: "notes",
    label: "Ghi chú",
    visible: false,
    width: "200px",
    render: (o) => o.description || "-",
  },
  {
    key: "totalAmount",
    label: "Tổng tiền hàng",
    visible: false,
    width: "140px",
    render: (o) => formatCurrency(Number(o.totalAmount)),
  },
  {
    key: "shippingFee",
    label: "Phí ship",
    visible: false,
    width: "120px",
    render: (o) => formatCurrency(Number(o.shippingFee || 0)),
  },
  {
    key: "discount",
    label: "Giảm giá",
    visible: false,
    render: (o) => formatCurrency(Number(o.discount)),
  },
  {
    key: "discountRatio",
    label: "% Giảm giá",
    visible: false,
    width: "120px",
    render: (o) => <span>{Number(o.discountRatio)}%</span>,
  },
  {
    key: "grandTotal",
    label: "Tổng sau giảm",
    visible: false,
    width: "140px",
    render: (o) => formatCurrency(Number(o.grandTotal)),
  },
  {
    key: "customerDebt",
    label: "Khách cần trả",
    visible: true,
    width: "140px",
    render: (o) => formatCurrency(Number(o.grandTotal)),
  },
  {
    key: "customerPaid",
    label: "Đã thu",
    visible: true,
    width: "120px",
    render: (o) => (
      <span className="text-green-700 font-medium">
        {formatCurrency(Number(o.paidAmount))}
      </span>
    ),
  },
  {
    key: "customerOwes",
    label: "Còn nợ",
    visible: true,
    width: "120px",
    render: (o) => {
      const debt = Number(o.debtAmount);
      return debt > 0 ? (
        <span className="text-orange-600 font-medium">
          {formatCurrency(debt)}
        </span>
      ) : (
        <span className="text-gray-400">{formatCurrency(debt)}</span>
      );
    },
  },
  {
    key: "debtRuleType",
    label: "Loại công nợ",
    visible: true,
    width: "210px",
    render: (o) => getDebtRuleTypeLabel(o.customer?.debtPolicy),
  },
  // {
  //   key: "waitingDays",
  //   label: "Số ngày chờ",
  //   visible: false,
  //   width: "110px",
  //   render: (o) => {
  //     if (!o.orderDate) return "-";
  //     const diff = Math.ceil(
  //       Math.abs(Date.now() - new Date(o.orderDate).getTime()) / 86400000
  //     );
  //     return (
  //       <span className={diff > 7 ? "text-red-600 font-medium" : ""}>
  //         {diff} ngày
  //       </span>
  //     );
  //   },
  // },
  {
    key: "status",
    label: "Trạng thái",
    visible: true,
    width: "140px",
    render: (o) => (
      <span
        className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[o.status] || "bg-gray-100 text-gray-700"}`}>
        {STATUS_TEXT[o.status] || o.status}
      </span>
    ),
  },
];

export function OrdersTable({
  filters,
  onCreateClick,
  autoExpandCode,
  onClearCode,
}: OrdersTableProps) {
  const { selectedBranch } = useBranchStore();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [didAutoExpand, setDidAutoExpand] = useState(false);
  const [search, setSearch] = useState(() => filters?.search ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [advancedSearch, setAdvancedSearch] = useState(
    EMPTY_ORDER_ADVANCED_SEARCH
  );
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerSearchResult | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [activeStatusTab, setActiveStatusTab] = useState("all");
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>(null);

  const SORTABLE_COLUMNS = new Set([
    "orderDate",
    "createTime",
    "updateDate",
    "customerDebt",
    "customerPaid",
    "customerOwes",
    "totalAmount",
    "grandTotal",
    "status",
  ]);

  const COLUMN_ORDER_BY: Record<string, string> = {
    orderDate: "orderDate",
    createTime: "createdAt",
    updateDate: "updatedAt",
    customerDebt: "grandTotal",
    customerPaid: "paidAmount",
    customerOwes: "debtAmount",
    totalAmount: "totalAmount",
    grandTotal: "grandTotal",
    status: "status",
  };

  const handleSort = (colKey: string) => {
    if (!SORTABLE_COLUMNS.has(colKey)) return;
    if (sortBy !== colKey) {
      setSortBy(colKey);
      setSortDir("desc");
    } else if (sortDir === "desc") {
      setSortDir("asc");
    } else {
      setSortBy(null);
      setSortDir(null);
    }
    setPage(1);
  };

  // Debounce search 300ms → giảm API calls
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset về trang 1 khi filter/search/tab thay đổi
  useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    filters,
    activeStatusTab,
    advancedSearch,
    selectedCustomer,
  ]);

  // Tab status override sidebar status filter (tab takes priority)
  const effectiveFilters = useMemo(() => {
    // Mở bằng link ?Code= (filters.search): chỉ tìm theo mã, bỏ qua bộ lọc sidebar
    // và chi nhánh, vì đơn có thể thuộc chi nhánh khác.
    const isCodeLink = !!filters.search;
    const f = { ...(isCodeLink ? {} : filters) };
    delete f.search;
    if (activeStatusTab !== "all") f.status = activeStatusTab;
    // Tìm kiếm nâng cao: gộp ở đây để danh sách, dòng tổng và file xuất luôn khớp.
    for (const [key, value] of Object.entries(advancedSearch)) {
      if (value) f[key] = value;
    }
    if (selectedCustomer) f.customerId = selectedCustomer.id;
    // Sidebar đã báo chi nhánh (kể cả [] = tất cả) thì theo sidebar; chưa báo
    // thì tạm theo chi nhánh ở header để không tải thừa đơn của mọi chi nhánh.
    if (!isCodeLink && !f.branchIds) f.branchId = selectedBranch?.id;
    return f;
  }, [
    filters,
    activeStatusTab,
    advancedSearch,
    selectedCustomer,
    selectedBranch?.id,
  ]);

  const { columns, visibleColumns, toggleColumn } = useColumnVisibility<Order>(
    "orderTableColumns",
    DEFAULT_COLUMNS
  );

  const { data, isLoading } = useOrders({
    page,
    limit,
    search: debouncedSearch,
    ...effectiveFilters,
    ...(sortBy && sortDir
      ? {
          orderBy: COLUMN_ORDER_BY[sortBy],
          orderDirection: sortDir,
        }
      : {
          orderBy: effectiveFilters.orderBy ?? "orderDate",
          orderDirection: effectiveFilters.orderDirection ?? "desc",
        }),
  });

  // Tổng các cột tiền của TOÀN BỘ đơn match filter — không phụ thuộc page/limit/sort.
  const { data: totals } = useOrdersTotals({
    search: debouncedSearch,
    ...effectiveFilters,
  });

  const {
    exportToFile,
    exportDetailToFile,
    isExportingOverview,
    isExportingDetail,
  } = useExportOrders();
  const isExporting = isExportingOverview || isExportingDetail;
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showExportMenu) return;
    const handler = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showExportMenu]);

  const buildExportFilters = (): Record<string, any> => ({
    search: debouncedSearch || undefined,
    ...effectiveFilters,
  });

  const orders = data?.data || [];
  const total = (data as any)?.total ?? 0;
  const totalPages = Math.ceil(total / limit) || 1;

  // Tự mở rộng chi tiết đơn khớp autoExpandCode (deep-link ?Code=), chỉ 1 lần.
  useEffect(() => {
    if (didAutoExpand || !autoExpandCode || orders.length === 0) return;
    const match = orders.find((o: any) => o.code === autoExpandCode);
    if (match) {
      setExpandedOrderId(match.id);
      setDidAutoExpand(true);
    }
  }, [autoExpandCode, orders, didAutoExpand]);

  const toggleSelectAll = () =>
    setSelectedIds(
      selectedIds.length === orders.length ? [] : orders.map((o) => o.id)
    );

  const toggleSelect = (id: number) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );

  const toggleExpand = (id: number) =>
    setExpandedOrderId((prev) => (prev === id ? null : id));

  // Đồng bộ tab với sidebar filter khi sidebar đổi status
  useEffect(() => {
    if (filters.status && filters.status !== activeStatusTab) {
      setActiveStatusTab(filters.status);
    } else if (!filters.status) {
      setActiveStatusTab("all");
    }
  }, [filters.status]);

  const colSpan = visibleColumns.length + 3; // checkbox + cảnh báo + chevron

  // Map cột → giá trị tổng tương ứng. Chỉ những cột có ý nghĩa cộng tổng
  // mới render số; các cột còn lại để trống (cell vẫn tồn tại để giữ layout).
  const renderTotalCell = (key: string): React.ReactNode => {
    if (!totals) return null;
    switch (key) {
      case "totalAmount":
        return (
          <span className="font-semibold text-gray-900">
            {formatCurrency(totals.totalAmount)}
          </span>
        );
      case "shippingFee":
        return (
          <span className="font-semibold text-gray-900">
            {formatCurrency(Number(totals.shippingFee || 0))}
          </span>
        );
      case "grandTotal":
        return (
          <span className="font-semibold text-gray-900">
            {formatCurrency(totals.grandTotal)}
          </span>
        );
      case "customerDebt":
        return (
          <span className="font-semibold text-gray-900">
            {formatCurrency(totals.customerDebt)}
          </span>
        );
      case "customerPaid":
        return (
          <span className="font-semibold text-green-700">
            {formatCurrency(totals.paidAmount)}
          </span>
        );
      case "customerOwes":
        return (
          <span
            className={`font-semibold ${totals.debtAmount > 0 ? "text-orange-600" : "text-gray-400"}`}>
            {formatCurrency(totals.debtAmount)}
          </span>
        );
      default:
        return null;
    }
  };

  // Có ít nhất 1 cột tiền đang hiển thị thì mới render row tổng.
  const TOTAL_KEYS = new Set([
    "totalAmount",
    "shippingFee",
    "grandTotal",
    "customerDebt",
    "customerPaid",
    "customerOwes",
  ]);
  const hasTotalRow = visibleColumns.some((c) => TOTAL_KEYS.has(c.key));

  return (
    <PermissionGate resource="orders" action="view">
      <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
        {/* ── Toolbar ── */}
        <div className="border-b px-4 py-2.5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
              Đặt hàng
            </h2>
            <OrdersAdvancedSearch
              value={advancedSearch}
              onApply={setAdvancedSearch}
              selectedCustomer={selectedCustomer}
              onSelectCustomer={setSelectedCustomer}>
              <input
                type="text"
                placeholder="Tìm mã đơn, khách hàng..."
                value={search}
                onChange={(e) => {
                  if (filters?.search) onClearCode?.();
                  if (!e.target.value) setDebouncedSearch("");
                  setSearch(e.target.value);
                }}
                className="w-64 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </OrdersAdvancedSearch>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PermissionGate resource="orders" action="create">
              <button
                onClick={onCreateClick}
                className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium flex items-center gap-1.5">
                <Plus className="w-4 h-4" />
                Tạo đơn
              </button>
            </PermissionGate>
            <PermissionGate resource="orders" action="export">
              <div ref={exportMenuRef} className="relative">
                <button
                  onClick={() => setShowExportMenu((o) => !o)}
                  disabled={isExporting}
                  className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 text-gray-600 disabled:opacity-50">
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {isExporting ? "Đang xuất..." : "Xuất file"}
                  <ChevronDown className="w-4 h-4" />
                </button>
                {showExportMenu && (
                  <div className="absolute right-0 top-full mt-1 z-30 w-44 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
                    <button
                      onClick={() => {
                        setShowExportMenu(false);
                        exportToFile(buildExportFilters());
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-brand-soft transition-colors">
                      Xuất tổng quan
                    </button>
                    <button
                      onClick={() => {
                        setShowExportMenu(false);
                        exportDetailToFile(buildExportFilters());
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-brand-soft transition-colors border-t border-gray-100">
                      Xuất chi tiết
                    </button>
                  </div>
                )}
              </div>
            </PermissionGate>
            <ColumnToggle columns={columns} onToggle={toggleColumn} />
          </div>
        </div>

        {/* ── Table ── */}
        <div className="flex-1 overflow-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-2.5 text-left w-10 sticky left-0 bg-gray-50">
                  <input
                    type="checkbox"
                    checked={
                      selectedIds.length === orders.length && orders.length > 0
                    }
                    onChange={toggleSelectAll}
                    className="cursor-pointer"
                  />
                </th>
                {/* Cột ngầm cảnh báo lệch giá — luôn giữ chỗ để không thụt mã đơn */}
                <th className="w-8 px-2 py-2.5" />
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-2.5 text-left font-medium text-gray-500 whitespace-nowrap text-xs uppercase tracking-wide ${
                      SORTABLE_COLUMNS.has(col.key)
                        ? "cursor-pointer select-none hover:bg-gray-100"
                        : ""
                    }`}
                    style={{ width: col.width, minWidth: col.width }}
                    onClick={() => handleSort(col.key)}>
                    <span className="flex items-center gap-1">
                      {col.label}
                      {SORTABLE_COLUMNS.has(col.key) && (
                        <span className="inline-flex text-gray-400">
                          {sortBy === col.key && sortDir === "desc" ? (
                            <ArrowDown className="w-3 h-3 text-brand" />
                          ) : sortBy === col.key && sortDir === "asc" ? (
                            <ArrowUp className="w-3 h-3 text-brand" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-40" />
                          )}
                        </span>
                      )}
                    </span>
                  </th>
                ))}
                <th className="px-4 py-2.5 w-8" />
              </tr>
            </thead>
            <tbody>
              {hasTotalRow && (
                <tr className="bg-gray-50/60 border-b">
                  <td className="px-4 py-2.5 sticky left-0 bg-gray-50/60" />
                  <td />
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className="px-4 py-2.5 whitespace-nowrap"
                      style={{
                        width: col.width,
                        minWidth: col.width,
                        maxWidth: col.width,
                      }}>
                      {renderTotalCell(col.key)}
                    </td>
                  ))}
                  <td className="px-4 py-2.5" />
                </tr>
              )}
              {isLoading ? (
                <tr>
                  <td colSpan={colSpan} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <div className="animate-spin rounded-full h-6 w-6 border-2 border-brand border-t-transparent" />
                      <span className="text-xs">Đang tải...</span>
                    </div>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td
                    colSpan={colSpan}
                    className="py-20 text-center text-gray-400">
                    <div className="text-sm">Không có đơn đặt hàng nào</div>
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <Fragment key={order.id}>
                    <tr
                      className={`cursor-pointer transition-colors ${
                        expandedOrderId === order.id
                          ? "bg-brand-soft"
                          : "border-b hover:bg-gray-50"
                      }`}
                      onClick={() => toggleExpand(order.id)}>
                      <td
                        className={`px-4 py-2.5 sticky left-0 z-10 ${
                          expandedOrderId === order.id
                            ? "bg-brand-soft border-t-2 border-l-2 border-brand"
                            : "bg-white"
                        }`}
                        onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(order.id)}
                          onChange={() => toggleSelect(order.id)}
                          className="cursor-pointer"
                        />
                      </td>
                      {/* Cột ngầm "Cảnh báo đơn hàng": lệch giá bảng giá 2/3, phí ship, hàng lạnh */}
                      <td
                        className={`w-8 px-2 py-2.5 text-center ${
                          expandedOrderId === order.id ? "border-t-2 border-brand" : ""
                        }`}>
                        <InvoiceAlertIcons invoice={order} documentLabel="đơn đặt hàng" />
                      </td>
                      {visibleColumns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-2.5 ${
                            expandedOrderId === order.id
                              ? "border-t-2 border-brand"
                              : ""
                          }`}
                          style={{
                            width: col.width,
                            minWidth: col.width,
                            maxWidth: col.width,
                            wordWrap: "break-word",
                            whiteSpace: "normal",
                          }}>
                          {col.render(order)}
                        </td>
                      ))}
                      <td
                        className={`px-4 py-2.5 ${
                          expandedOrderId === order.id
                            ? "border-t-2 border-r-2 border-brand"
                            : ""
                        }`}>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-400 transition-transform ${
                            expandedOrderId === order.id ? "rotate-180" : ""
                          }`}
                        />
                      </td>
                    </tr>
                    {expandedOrderId === order.id && (
                      <OrderDetailRow orderId={order.id} colSpan={colSpan} />
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination ── */}
        <div className="border-t px-4 py-2.5 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Hiển thị</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand bg-white">
              {[10, 15, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span className="text-xs text-gray-500">/ trang</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(1)}
              disabled={page === 1}
              className="p-1 border rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="p-1 border rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Hiển thị tối đa 5 trang, căn giữa quanh trang hiện tại */}
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const p = Math.min(
                Math.max(page - 2 + i, i + 1),
                totalPages - (Math.min(5, totalPages) - 1 - i)
              );
              return (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-7 h-7 text-xs rounded border font-medium transition-colors ${
                    p === page
                      ? "bg-brand text-white border-brand"
                      : "hover:bg-gray-50 text-gray-600 border-gray-200"
                  }`}>
                  {p}
                </button>
              );
            })}

            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages}
              className="p-1 border rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage(totalPages)}
              disabled={page >= totalPages}
              className="p-1 border rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>

          <span className="text-xs text-gray-400">
            Trang {page}/{totalPages}
            {total > 0 ? ` · ${total.toLocaleString("vi-VN")} đơn` : ""}
          </span>
        </div>
      </div>
    </PermissionGate>
  );
}
