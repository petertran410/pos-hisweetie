"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import {
  useReturnOrders,
  useExportReturnOrders,
} from "@/lib/hooks/useReturnOrders";
import { useBranchStore } from "@/lib/store/branch";
import { Plus, Download, ChevronDown, Loader2 } from "lucide-react";
import type { ReturnOrder } from "@/lib/types/return-order";
import { PermissionGate } from "../permissions/PermissionGate";
import { useCan } from "@/lib/hooks/useCan";
import { CodeLink } from "../shared/CodeLink";
import { ColumnToggle } from "../shared/ColumnToggle";
import {
  useColumnVisibility,
  type ColumnConfig,
} from "@/lib/hooks/useColumnVisibility";

interface ReturnOrdersTableProps {
  filters: any;
  onCreateClick: () => void;
  onViewClick: (item: ReturnOrder) => void;
  initialSearch?: string;
}

const formatMoney = (value: number) => {
  return new Intl.NumberFormat("en-US").format(value);
};

const formatDateTime = (dateString: string) => {
  if (!dateString) return "-";
  const date = new Date(dateString);
  return date.toLocaleString("vi-VN");
};

const getStatusColor = (status: number) => {
  switch (status) {
    case 1:
      return "bg-blue-100 text-blue-700";
    case 2:
      return "bg-yellow-100 text-yellow-700";
    case 3:
      return "bg-orange-100 text-orange-700";
    case 4:
      return "bg-green-100 text-green-700";
    case 5:
      return "bg-red-100 text-red-700";
    case 6:
      return "bg-purple-100 text-purple-700";
    case 7:
      return "bg-orange-100 text-orange-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
};

const getStatusText = (status: number) => {
  switch (status) {
    case 1:
      return "Yêu cầu trả hàng";
    case 2:
      return "Nhập hàng trả";
    case 3:
      return "Yêu cầu hoàn tiền";
    case 4:
      return "Hoàn thành";
    case 5:
      return "Đã hủy";
    case 6:
      return "Đang nhập hàng (tạm)";
    case 7:
      return "Phiếu tạm (Sale)";
    default:
      return "Không xác định";
  }
};

const DEFAULT_COLUMNS: ColumnConfig<ReturnOrder>[] = [
  {
    key: "code",
    label: "Mã cấn trừ nợ",
    visible: true,
    render: (item) => <CodeLink entity="return-order" code={item.code} />,
  },
  {
    key: "invoiceCode",
    label: "Mã hóa đơn",
    visible: true,
    render: (item) => {
      if (item.invoice?.code)
        return <CodeLink entity="invoice" code={item.invoice.code} />;
      const codes = [
        ...new Set(
          (item.details || []).map((d: any) => d.invoiceCode).filter(Boolean)
        ),
      ] as string[];
      if (codes.length === 0) return "-";
      return codes.map((c, idx) => (
        <span key={c}>
          {idx > 0 && <span className="text-gray-400">, </span>}
          <CodeLink entity="invoice" code={c} />
        </span>
      ));
    },
  },
  {
    key: "invoiceSeller",
    label: "Người bán (HĐ)",
    visible: true,
    render: (item) => item.invoice?.soldBy?.name || "-",
  },
  {
    key: "creator",
    label: "Người tạo phiếu",
    visible: true,
    render: (item) => item.creator?.name || item.createdByName || "-",
  },
  {
    key: "invoiceDate",
    label: "Thời gian bán (HĐ)",
    visible: true,
    render: (item) =>
      item.invoice?.purchaseDate
        ? formatDateTime(item.invoice.purchaseDate)
        : "-",
  },
  {
    key: "createdAt",
    label: "Thời gian tạo",
    visible: true,
    render: (item) => formatDateTime(item.createdAt),
  },
  {
    key: "customerCode",
    label: "Mã KH",
    visible: true,
    render: (item) =>
      item.customer?.code ? (
        <CodeLink entity="customer" code={item.customer.code} />
      ) : (
        "-"
      ),
  },
  {
    key: "customerName",
    label: "Tên khách hàng",
    visible: true,
    render: (item) => item.customer?.name || "-",
  },
  {
    key: "branch",
    label: "Chi nhánh nhận",
    visible: true,
    render: (item) => item.branch?.name || "-",
  },
  {
    key: "receivedBy",
    label: "Người nhận trả",
    visible: false,
    render: (item) => item.confirmedByName || "-",
  },
  {
    key: "note",
    label: "Ghi chú",
    visible: false,
    render: (item) => item.note || "-",
  },
  {
    key: "invoiceTotalAmount",
    label: "Tổng tiền HĐ",
    visible: true,
    render: (item) =>
      item.invoice?.grandTotal
        ? formatMoney(Number(item.invoice.grandTotal))
        : "-",
  },
  {
    key: "totalReturnAmount",
    label: "Tiền cần trả KH",
    visible: true,
    render: (item) =>
      formatMoney(Number(item.refundAmount || item.totalReturnAmount)),
  },
  {
    key: "refundedAmount",
    label: "Đã trả cho KH",
    visible: true,
    render: (item) => formatMoney(Number(item.refundedAmount)),
  },
  {
    key: "status",
    label: "Trạng thái",
    visible: true,
    render: (item) => (
      <span
        className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(item.status)}`}>
        {getStatusText(item.status)}
      </span>
    ),
  },
];

export function ReturnOrdersTable({
  filters,
  onCreateClick,
  onViewClick,
  initialSearch,
}: ReturnOrdersTableProps) {
  const { selectedBranch } = useBranchStore();
  const [search, setSearch] = useState(initialSearch ?? "");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const canViewTotalPrices = useCan("return_orders_total_prices", "view");

  const { columns, toggleColumn } = useColumnVisibility(
    "returnOrderTableColumns",
    DEFAULT_COLUMNS
  );

  const TOTAL_PRICE_KEYS = [
    "invoiceTotalAmount",
    "totalReturnAmount",
    "refundedAmount",
  ];

  const displayColumns = useMemo(
    () =>
      canViewTotalPrices
        ? columns
        : columns.filter((c) => !TOTAL_PRICE_KEYS.includes(c.key)),
    [columns, canViewTotalPrices]
  );

  const { exportToFile, exportDetailToFile, isExporting } =
    useExportReturnOrders();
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

  // Sidebar đã báo chi nhánh (kể cả [] = tất cả) thì theo sidebar; chưa báo thì
  // tạm theo header. Mở bằng link ?Code= (filters.search) thì không lọc chi
  // nhánh, vì phiếu có thể thuộc chi nhánh khác.
  const branchId =
    filters.branchIds || filters.search ? undefined : selectedBranch?.id;

  // Bộ lọc xuất file khớp với danh sách đang hiển thị (bỏ phân trang).
  const buildExportFilters = () => ({
    search,
    branchId,
    ...filters,
    refundType: "returns_only",
  });

  const { data, isLoading } = useReturnOrders({
    page,
    limit,
    search,
    branchId,
    ...filters,
    refundType: "returns_only", // ẩn CTN (manual_offset) khỏi trang trả hàng
  });

  const returnOrders = data?.data || [];
  const total = data?.total || 0;
  const visibleColumns = useMemo(
    () => displayColumns.filter((c) => c.visible),
    [displayColumns]
  );

  const totalPages = Math.ceil(total / limit);

  return (
    <PermissionGate resource="return_orders" action="view">
      <div className="flex-1 flex flex-col overflow-y-auto bg-white w-[60%] mt-4 mr-4 mb-4 border rounded-xl">
        <div className="flex items-center justify-between p-4 border-b bg-white">
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Tìm theo mã trả hàng, mã HĐ, tên KH..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border rounded-lg text-sm w-80"
            />
          </div>
          <div className="flex items-center gap-2">
            <ColumnToggle columns={displayColumns} onToggle={toggleColumn} />
            <PermissionGate resource="return_orders" action="export">
              <div ref={exportMenuRef} className="relative">
                <button
                  onClick={() => setShowExportMenu((o) => !o)}
                  disabled={isExporting}
                  className="px-3 py-2 border rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 text-gray-600 disabled:opacity-50">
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
            <button
              onClick={onCreateClick}
              className="flex items-center gap-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm">
              <Plus className="w-4 h-4" />
              Tạo phiếu trả hàng
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    className="px-4 py-3 text-left font-medium text-gray-600 whitespace-nowrap">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={visibleColumns.length}
                    className="text-center py-8 text-gray-500">
                    Đang tải...
                  </td>
                </tr>
              ) : returnOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleColumns.length}
                    className="text-center py-8 text-gray-500">
                    Không có phiếu trả hàng
                  </td>
                </tr>
              ) : (
                returnOrders.map((item: ReturnOrder) => (
                  <tr
                    key={item.id}
                    className="border-b hover:bg-brand-soft cursor-pointer"
                    onClick={() => onViewClick(item)}>
                    {visibleColumns.map((col) => (
                      <td key={col.key} className="px-4 py-3 whitespace-nowrap">
                        {col.render(item)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t bg-white">
          <div className="text-sm text-gray-600">
            Tổng: {total} phiếu trả hàng
          </div>
          <div className="flex items-center gap-2">
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 border rounded text-sm">
              <option value={15}>15</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-3 py-1 border rounded text-sm disabled:opacity-50">
              Trước
            </button>
            <span className="text-sm">
              {page} / {totalPages || 1}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1 border rounded text-sm disabled:opacity-50">
              Sau
            </button>
          </div>
        </div>
      </div>
    </PermissionGate>
  );
}
