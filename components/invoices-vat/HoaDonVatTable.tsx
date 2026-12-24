"use client";

import { useState, useEffect, Fragment, useMemo, useRef } from "react";
import {
  useInvoicesVat,
  useInvoicesVatTotals,
  useExportInvoicesVat,
  useVatPushCandidates,
} from "@/lib/hooks/useInvoices";
import {
  useCreateVoucher,
  useRetryVouchers,
  useDeleteVoucher,
  useCreateVouchersBulk,
  useMisaCompanies,
  type MisaBulkPushSummary,
} from "@/lib/hooks/useMisa";
import {
  ChevronDown,
  SlidersHorizontal,
  Loader2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  UploadCloud,
  RefreshCw,
  Trash2,
  MoreVertical,
  CheckCircle2,
  XCircle,
  Clock,
  MinusCircle,
  Download,
  X,
  Square,
} from "lucide-react";
import type { InvoiceVat } from "@/lib/api/invoices";
import { HoaDonVatDetailRow } from "@/components/invoices-vat/HoaDonVatDetailRow";
import { InvoiceAlertIcons } from "@/components/invoices/InvoiceAlertIcons";
import type { InvoiceBuyerInfoValue } from "@/components/invoices-vat/InvoiceBuyerTaxInfo";
import type { MisaBuyerOverride } from "@/lib/api/misa";
import type { MisaCompanyId } from "@/lib/utils/misa-company";
import { MisaCompanyBadge } from "@/components/invoices-vat/MisaCompanyBadge";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { useCan } from "@/lib/hooks/useCan";
import { ColumnToggle } from "../shared/ColumnToggle";
import { TablePagination } from "../shared/TablePagination";
import { usePageSize } from "@/lib/hooks/usePageSize";
import {
  useColumnVisibility,
  type ColumnConfig,
} from "@/lib/hooks/useColumnVisibility";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { escapeHtml } from "@/lib/utils/html-safety";

interface HoaDonVatTableProps {
  filters: any;
  /** false = bộ lọc chưa sẵn sàng (sidebar chưa đẩy lần đầu) → chưa gọi API. */
  enabled?: boolean;
}

// ─── Trạng thái đồng bộ Misa ──────────────────────────────────────────────────
type MisaStatus = "PENDING" | "SYNCED" | "FAILED" | "SKIP";

const MISA_STATUS_META: Record<
  MisaStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  SYNCED: {
    label: "Đã đồng bộ",
    className: "bg-green-100 text-green-700",
    Icon: CheckCircle2,
  },
  FAILED: {
    label: "Thất bại",
    className: "bg-red-100 text-red-700",
    Icon: XCircle,
  },
  PENDING: {
    label: "Chờ xử lý",
    className: "bg-yellow-100 text-yellow-700",
    Icon: Clock,
  },
  SKIP: {
    label: "Bỏ qua",
    className: "bg-gray-100 text-gray-600",
    Icon: MinusCircle,
  },
};

const MISA_STATUS_OPTIONS: { value: MisaStatus; label: string }[] = [
  { value: "PENDING", label: "Chờ xử lý" },
  { value: "SYNCED", label: "Đã đồng bộ" },
  { value: "FAILED", label: "Thất bại" },
  { value: "SKIP", label: "Bỏ qua" },
];

// Catalog cột export chi tiết hóa đơn VAT — PHẢI khớp key với
// InvoicesService.getVatDetailColumns() ở backend.
const EXPORT_VAT_DETAIL_COLUMNS = [
  { key: "branchName", label: "Chi nhánh" },
  { key: "invoiceCode", label: "Mã hóa đơn" },
  { key: "purchaseDate", label: "Thời gian" },
  { key: "createdAt", label: "Thời gian tạo" },
  { key: "updatedAt", label: "Thời gian cập nhật" },
  { key: "orderCode", label: "Mã đặt hàng" },
  { key: "customerCode", label: "Mã khách hàng" },
  { key: "customerName", label: "Tên khách hàng" },
  { key: "customerPhone", label: "Điện thoại" },
  { key: "customerTaxCode", label: "Mã số thuế" },
  { key: "customerInvoiceAddress", label: "Địa chỉ xuất HĐ" },
  { key: "misaEmployeeCode", label: "Mã NV phụ trách" },
  { key: "misaEmployeeName", label: "Nhân viên phụ trách" },
  { key: "soldByName", label: "Người bán" },
  { key: "creatorName", label: "Người tạo" },
  { key: "description", label: "Ghi chú" },
  { key: "misaCompanyName", label: "Misa" },
  { key: "misaStatusValue", label: "Trạng thái Misa" },
  { key: "misaOrgRefId", label: "Mã chứng từ Misa" },
  { key: "misaSyncedAt", label: "Thời gian đồng bộ" },
  { key: "missingMisaCode", label: "Thiếu mã Misa" },
  { key: "misaErrorMessage", label: "Lỗi Misa" },
  { key: "grandTotal", label: "Tổng HĐ (gốc)" },
  { key: "invoicePreTax", label: "Tiền trước thuế (HĐ)" },
  { key: "invoiceVat", label: "Thuế VAT (HĐ)" },
  { key: "invoiceAfterTax", label: "Tiền sau thuế (HĐ)" },
  { key: "productCode", label: "Mã hàng" },
  { key: "productName", label: "Tên hàng" },
  { key: "misaCode", label: "Mã Misa hàng hóa" },
  { key: "misaUnit", label: "ĐVT Misa" },
  { key: "productNote", label: "Ghi chú hàng hóa" },
  { key: "quantity", label: "Số lượng" },
  { key: "vatRate", label: "Thuế suất (%)" },
  { key: "unitPriceAfterTax", label: "Đơn giá sau thuế" },
  { key: "unitPriceBeforeTax", label: "Đơn giá trước thuế" },
  { key: "linePreTax", label: "Thành tiền trước thuế" },
  { key: "lineVat", label: "Tiền thuế VAT" },
  { key: "lineAfterTax", label: "Thành tiền sau thuế" },
];

const formatDateTime = (d?: string) =>
  d ? new Date(d).toLocaleString("vi-VN") : "-";

function MisaStatusBadge({ status }: { status?: MisaStatus }) {
  const meta = MISA_STATUS_META[status ?? "SKIP"];
  const { Icon } = meta;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${meta.className}`}>
      <Icon className="w-3 h-3" />
      {meta.label}
    </span>
  );
}

const DEFAULT_COLUMNS: ColumnConfig<InvoiceVat>[] = [
  {
    key: "code",
    label: "Mã hóa đơn",
    visible: true,
    width: "140px",
    render: (inv) => (
      <span className="font-medium text-brand">{inv.code}</span>
    ),
  },
  {
    key: "purchaseDate",
    label: "Thời gian mua hàng",
    visible: true,
    width: "160px",
    render: (inv) => formatDateTime(inv.purchaseDate),
  },
  {
    key: "createTime",
    label: "Thời gian tạo",
    visible: false,
    width: "160px",
    render: (inv) => formatDateTime(inv.createdAt),
  },
  {
    key: "updateTime",
    label: "Thời gian cập nhật",
    visible: false,
    width: "160px",
    render: (inv) => formatDateTime(inv.updatedAt),
  },
  {
    key: "customerCode",
    label: "Mã KH",
    visible: true,
    width: "120px",
    render: (inv) => inv.customer?.code || "-",
  },
  {
    key: "customer",
    label: "Khách hàng",
    visible: true,
    width: "180px",
    render: (inv) => inv.customer?.name || "-",
  },
  {
    key: "misaEmployee",
    label: "Nhân viên phụ trách",
    visible: true,
    width: "180px",
    render: (inv) =>
      inv.customer?.misaEmployeeName ||
      inv.customer?.misaEmployeeCode ||
      "-",
  },
  {
    key: "taxCode",
    label: "Mã số thuế",
    visible: false,
    width: "140px",
    render: (inv) =>
      inv.customer?.taxCode || inv.customer?.identificationNumber || "-",
  },
  {
    key: "branch",
    label: "Chi nhánh",
    visible: false,
    width: "160px",
    render: (inv) => inv.branch?.name || "-",
  },
  {
    key: "seller",
    label: "Người bán",
    visible: false,
    width: "140px",
    render: (inv) => inv.soldBy?.name || inv.creator?.name || "-",
  },
  {
    key: "preTax",
    label: "Tiền trước thuế",
    visible: true,
    width: "150px",
    render: (inv) => formatCurrency(Number(inv.vat?.totalPreTax || 0)),
  },
  {
    key: "vat",
    label: "Thuế VAT",
    visible: true,
    width: "140px",
    render: (inv) => (
      <span className="text-brand-dark">
        {formatCurrency(Number(inv.vat?.totalVat || 0))}
      </span>
    ),
  },
  {
    key: "afterTax",
    label: "Tiền sau thuế",
    visible: true,
    width: "150px",
    render: (inv) => (
      <span className="font-medium text-gray-900">
        {formatCurrency(Number(inv.vat?.totalAfterTax || 0))}
      </span>
    ),
  },
  {
    key: "grandTotal",
    label: "Tổng hóa đơn (gốc)",
    visible: false,
    width: "150px",
    render: (inv) => formatCurrency(Number(inv.grandTotal)),
  },
  {
    key: "misaCompany",
    label: "Misa",
    visible: true,
    width: "120px",
    render: (inv) => <MisaCompanyBadge invoice={inv} />,
  },
  {
    key: "misaStatus",
    label: "Trạng thái Misa",
    visible: true,
    width: "150px",
    render: (inv) => <MisaStatusBadge status={inv.misaSyncStatus} />,
  },
  {
    key: "misaOrgRefId",
    label: "Mã chứng từ",
    visible: true,
    width: "200px",
    render: (inv) =>
      inv.misaOrgRefId ? (
        <span className="font-mono text-xs text-gray-600">
          {inv.misaOrgRefId}
        </span>
      ) : (
        "-"
      ),
  },
  {
    key: "misaSyncedAt",
    label: "Thời gian đồng bộ",
    visible: false,
    width: "160px",
    render: (inv) => formatDateTime(inv.misaSyncedAt || undefined),
  },
  {
    key: "misaError",
    label: "Lỗi Misa",
    visible: false,
    width: "240px",
    render: (inv) =>
      inv.misaErrorMessage ? (
        <span className="text-red-600 text-xs" title={inv.misaErrorMessage}>
          {inv.misaErrorMessage}
        </span>
      ) : (
        "-"
      ),
  },
  {
    key: "missingMisaCode",
    label: "Thiếu mã Misa",
    visible: false,
    width: "130px",
    render: (inv) =>
      inv.missingMisaCode ? (
        <span className="text-orange-600 text-xs font-medium">Có</span>
      ) : (
        <span className="text-gray-400 text-xs">Không</span>
      ),
  },
];

export function HoaDonVatTable({
  filters,
  enabled = true,
}: HoaDonVatTableProps) {
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<number | null>(
    null
  );
  const [search, setSearch] = useState<string>(() => filters?.search ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  // Mở bằng link ?Code=: chỉ tìm theo mã, bỏ qua bộ lọc sidebar và chi nhánh, vì
  // hóa đơn có thể thuộc chi nhánh khác. Người dùng tự gõ tìm thì lọc như thường.
  const [isCodeLink, setIsCodeLink] = useState(() => !!filters?.search);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = usePageSize("hoaDonVatPageSize");
  const [activeStatusTab, setActiveStatusTab] = useState("all");
  const [misaStatusFilter, setMisaStatusFilter] = useState<MisaStatus[]>([]);
  // Chỉ có 1 Misa thì cột, bộ lọc và cột xuất "Misa" đều ẩn.
  const { data: misaCompanies = [] } = useMisaCompanies();
  const hasTwoMisa = misaCompanies.length > 1;
  const [misaCompanyFilter, setMisaCompanyFilter] =
    useState<MisaCompanyId | null>(null);
  const misaFilterCount = misaStatusFilter.length + (misaCompanyFilter ? 1 : 0);
  const [showMisaFilter, setShowMisaFilter] = useState(false);
  const misaFilterRef = useRef<HTMLDivElement>(null);
  const [openActionId, setOpenActionId] = useState<number | null>(null);
  const actionRef = useRef<HTMLDivElement>(null);

  const [showAdvancedSearch, setShowAdvancedSearch] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const advancedRef = useRef<HTMLDivElement>(null);
  const [advancedSearch, setAdvancedSearch] = useState({
    invoiceCodeSearch: "",
    productSearch: "",
    customerSearch: "",
    deliveryCodeSearch: "",
    orderCodeSearch: "",
    descriptionSearch: "",
    productNoteSearch: "",
  });
  const [tempAdvanced, setTempAdvanced] = useState({
    invoiceCodeSearch: "",
    productSearch: "",
    customerSearch: "",
    deliveryCodeSearch: "",
    orderCodeSearch: "",
    descriptionSearch: "",
    productNoteSearch: "",
  });
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>(null);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  // Chọn TẤT CẢ hóa đơn match bộ lọc (không chỉ trang đang xem): lưu "khóa" của
  // bộ lọc lúc bấm chọn. Bộ lọc đổi → khóa lệch → tự hết chọn (không cần
  // effect). Đổi trang/sort không đổi khóa nên vẫn giữ. Lúc đẩy Misa sẽ lấy
  // danh sách mã từ backend theo đúng bộ lọc hiện tại.
  const [selectAllFilterKey, setSelectAllFilterKey] = useState<string | null>(
    null
  );
  // Bấm "Dừng" khi đang đẩy hàng loạt → không gửi các lô kế tiếp.
  const bulkAbortRef = useRef<AbortController | null>(null);

  // Thông tin xuất hóa đơn nhập tay theo từng hóa đơn (key = invoice.id).
  // Chỉ khi cả 3 ô (MST, tên người mua, địa chỉ) đều có dữ liệu thì mới gửi
  // override khi đẩy Misa; ngược lại backend dùng thông tin từ database.
  // Lưu vào localStorage để không mất khi F5 / chuyển trang (không lưu DB).
  // Mỗi mục có thời hạn BUYER_INFO_TTL_MS — quá hạn sẽ tự bị dọn khi mở trang.
  const BUYER_INFO_STORAGE_KEY = "hoaDonVatBuyerInfo";
  const BUYER_INFO_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày kể từ lần sửa cuối

  const [buyerInfoMap, setBuyerInfoMap] = useState<
    Record<number, { value: InvoiceBuyerInfoValue; savedAt: number }>
  >(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(BUYER_INFO_STORAGE_KEY);
      if (!saved) return {};
      const parsed = JSON.parse(saved) as Record<
        number,
        { value: InvoiceBuyerInfoValue; savedAt: number }
      >;
      const now = Date.now();
      const fresh: Record<
        number,
        { value: InvoiceBuyerInfoValue; savedAt: number }
      > = {};
      for (const [id, entry] of Object.entries(parsed)) {
        if (
          entry &&
          typeof entry.savedAt === "number" &&
          now - entry.savedAt < BUYER_INFO_TTL_MS
        ) {
          fresh[Number(id)] = entry;
        }
      }
      return fresh;
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(
        BUYER_INFO_STORAGE_KEY,
        JSON.stringify(buyerInfoMap)
      );
    } catch {
      // localStorage đầy hoặc bị chặn — bỏ qua, vẫn dùng được trong phiên.
    }
  }, [buyerInfoMap]);

  const getBuyerInfo = (inv: InvoiceVat): InvoiceBuyerInfoValue =>
    buyerInfoMap[inv.id]?.value ?? {
      taxCode:
        inv.customer?.taxCode || inv.customer?.identificationNumber || "",
      buyerName: inv.customer?.invoiceBuyerName || "",
      buyerAddress: inv.customer?.invoiceAddress || "",
    };

  const setBuyerInfo = (id: number, next: InvoiceBuyerInfoValue) =>
    setBuyerInfoMap((prev) => ({
      ...prev,
      [id]: { value: next, savedAt: Date.now() },
    }));

  /** Trả về override nếu cả 3 ô đều có dữ liệu, ngược lại undefined. */
  const buildBuyerOverride = (
    info: InvoiceBuyerInfoValue
  ): MisaBuyerOverride | undefined => {
    const taxCode = (info.taxCode || "").trim();
    const buyerName = (info.buyerName || "").trim();
    const buyerAddress = (info.buyerAddress || "").trim();
    if (taxCode && buyerName && buyerAddress) {
      return { taxCode, buyerName, buyerAddress };
    }
    return undefined;
  };

  const createVoucher = useCreateVoucher();
  const retryVouchers = useRetryVouchers();
  const deleteVoucher = useDeleteVoucher();
  const createVouchersBulk = useCreateVouchersBulk();
  const pushCandidates = useVatPushCandidates();

  const {
    exportOverview,
    exportDetail,
    isExportingOverview,
    isExportingDetail,
  } = useExportInvoicesVat();
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [showExportDetailModal, setShowExportDetailModal] = useState(false);
  const exportColumns = EXPORT_VAT_DETAIL_COLUMNS.filter(
    (c) => hasTwoMisa || c.key !== "misaCompanyName"
  );
  const [pickedExportCols, setExportDetailCols] = useState<string[]>(
    EXPORT_VAT_DETAIL_COLUMNS.map((c) => c.key)
  );
  const exportDetailCols = pickedExportCols.filter((key) =>
    exportColumns.some((c) => c.key === key)
  );
  const exportRef = useRef<HTMLDivElement>(null);

  const canPushMisa = useCan("vat_invoices", "push");
  const canDeleteMisa = useCan("vat_invoices", "delete");
  const canRowAction = canPushMisa || canDeleteMisa;

  const SORTABLE_COLUMNS = new Set([
    "purchaseDate",
    "createTime",
    "updateTime",
    "grandTotal",
  ]);

  // Map column key -> orderBy param gửi lên backend
  const COLUMN_ORDER_BY: Record<string, string> = {
    purchaseDate: "purchaseDate",
    createTime: "createdAt",
    updateTime: "updatedAt",
    grandTotal: "grandTotal",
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

  const advancedFilterCount = useMemo(() => {
    return Object.values(advancedSearch).filter(Boolean).length;
  }, [advancedSearch]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!showAdvancedSearch) return;
    const h = (e: MouseEvent) => {
      if (
        advancedRef.current &&
        !advancedRef.current.contains(e.target as Node)
      ) {
        setShowAdvancedSearch(false);
      }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showAdvancedSearch]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (
        misaFilterRef.current &&
        !misaFilterRef.current.contains(e.target as Node)
      ) {
        setShowMisaFilter(false);
      }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (actionRef.current && !actionRef.current.contains(e.target as Node))
        setOpenActionId(null);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node))
        setShowExportDropdown(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // Reset page khi filter/search/tab đổi
  useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    filters,
    activeStatusTab,
    advancedSearch,
    misaStatusFilter,
    misaCompanyFilter,
  ]);

  const effectiveFilters = useMemo(() => {
    const f = { ...(isCodeLink ? {} : filters) };
    // Từ khóa nằm ở ô tìm; để lại thì mã trên link đè lên chữ người dùng đang gõ.
    delete f.search;
    if (activeStatusTab !== "all" && (!f.statusIds || f.statusIds.length <= 1))
      f.statusIds = [Number(activeStatusTab)];
    if (misaStatusFilter.length > 0) f.misaSyncStatus = misaStatusFilter;
    if (misaCompanyFilter) f.misaCompany = misaCompanyFilter;
    return f;
  }, [
    filters,
    isCodeLink,
    activeStatusTab,
    misaStatusFilter,
    misaCompanyFilter,
  ]);

  useEffect(() => {
    // Đang mở bằng link mã thì không theo tab trạng thái của sidebar.
    const ids = isCodeLink ? undefined : filters.statusIds;
    if (ids && ids.length === 1) {
      if (String(ids[0]) !== activeStatusTab)
        setActiveStatusTab(String(ids[0]));
    } else {
      if (activeStatusTab !== "all") setActiveStatusTab("all");
    }
  }, [filters.statusIds, isCodeLink]);

  const {
    columns: allColumns,
    visibleColumns: allVisibleColumns,
    toggleColumn,
  } = useColumnVisibility("hoaDonVatTableColumns", DEFAULT_COLUMNS);
  const isUsableColumn = (c: { key: string }) =>
    hasTwoMisa || c.key !== "misaCompany";
  const columns = allColumns.filter(isUsableColumn);
  const visibleColumns = allVisibleColumns.filter(isUsableColumn);

  const queryParams = useMemo(
    () => ({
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
            orderBy: effectiveFilters.orderBy ?? "createdAt",
            orderDirection: effectiveFilters.orderDirection ?? "desc",
          }),
      ...(advancedSearch.invoiceCodeSearch && {
        invoiceCodeSearch: advancedSearch.invoiceCodeSearch,
      }),
      ...(advancedSearch.productSearch && {
        productSearch: advancedSearch.productSearch,
      }),
      ...(advancedSearch.customerSearch && {
        customerSearch: advancedSearch.customerSearch,
      }),
      ...(advancedSearch.deliveryCodeSearch && {
        deliveryCodeSearch: advancedSearch.deliveryCodeSearch,
      }),
      ...(advancedSearch.orderCodeSearch && {
        orderCodeSearch: advancedSearch.orderCodeSearch,
      }),
      ...(advancedSearch.descriptionSearch && {
        descriptionSearch: advancedSearch.descriptionSearch,
      }),
      ...(advancedSearch.productNoteSearch && {
        productNoteSearch: advancedSearch.productNoteSearch,
      }),
    }),
    [page, limit, debouncedSearch, effectiveFilters, sortBy, sortDir, advancedSearch]
  );

  const { data, isLoading: isListLoading } = useInvoicesVat(queryParams, {
    enabled,
  });
  // React Query v5: query đang tắt thì isLoading = false → vẫn hiện "Đang tải..."
  // trong lúc chờ bộ lọc, tránh nháy "Không có dữ liệu".
  const isLoading = isListLoading || !enabled;

  // Tổng các cột VAT của TOÀN BỘ hóa đơn match filter — không phụ thuộc page/limit/sort.
  const totalsParams = useMemo(() => {
    const { page: _p, limit: _l, orderBy: _o, orderDirection: _d, ...rest } =
      queryParams as any;
    return rest;
  }, [queryParams]);
  const { data: totals } = useInvoicesVatTotals(totalsParams, { enabled });

  // totalsParams = toàn bộ bộ lọc (search, sidebar, tab, Misa, nâng cao), không
  // gồm trang/sort → dùng làm khóa cho chế độ chọn tất cả theo bộ lọc.
  const filterKey = useMemo(() => JSON.stringify(totalsParams), [totalsParams]);
  const selectAllMatching = selectAllFilterKey === filterKey;

  const invoices = data?.data || [];
  const total = data?.total ?? 0;

  const toggleExpand = (id: number) =>
    setExpandedInvoiceId((prev) => (prev === id ? null : id));

  const toggleSelect = (id: number) => {
    if (selectAllMatching) {
      // Bỏ 1 dòng khi đang chọn theo bộ lọc → quay về chọn cả trang trừ dòng đó.
      setSelectAllFilterKey(null);
      setSelectedIds(invoices.map((inv) => inv.id).filter((i) => i !== id));
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const allOnPageSelected =
    invoices.length > 0 && invoices.every((inv) => selectedIds.includes(inv.id));

  const toggleSelectAll = () => {
    if (selectAllMatching) {
      setSelectAllFilterKey(null);
      setSelectedIds([]);
      return;
    }
    setSelectedIds((prev) => {
      if (invoices.every((inv) => prev.includes(inv.id)) && invoices.length > 0) {
        const pageIds = new Set(invoices.map((i) => i.id));
        return prev.filter((id) => !pageIds.has(id));
      }
      const merged = new Set(prev);
      invoices.forEach((inv) => merged.add(inv.id));
      return Array.from(merged);
    });
  };

  const clearSelection = () => {
    setSelectAllFilterKey(null);
    setSelectedIds([]);
  };

  // Số hóa đơn đang chọn (theo bộ lọc thì là tổng match filter).
  const selectedCount = selectAllMatching ? total : selectedIds.length;
  // Dải "Chọn tất cả theo bộ lọc" chỉ có ý nghĩa khi còn hóa đơn ở trang khác.
  const canSelectAllMatching =
    canPushMisa && allOnPageSelected && total > invoices.length;

  // Bỏ chọn các id không còn trong trang hiện tại khi đổi filter/trang/sort
  useEffect(() => {
    setSelectedIds([]);
  }, [
    debouncedSearch,
    filters,
    activeStatusTab,
    misaStatusFilter,
    misaCompanyFilter,
    advancedSearch,
    page,
    sortBy,
    sortDir,
  ]);


  const toggleMisaStatus = (value: MisaStatus) =>
    setMisaStatusFilter((prev) =>
      prev.includes(value)
        ? prev.filter((v) => v !== value)
        : [...prev, value]
    );

  const handlePush = async (invoice: InvoiceVat, force = false) => {
    setOpenActionId(null);
    const result = await Swal.fire({
      title: force ? "Đẩy lại hóa đơn lên Misa?" : "Đẩy hóa đơn lên Misa?",
      text: force
        ? `Hóa đơn ${invoice.code} đã đồng bộ trước đó. Đẩy lại sẽ tạo/ghi đè chứng từ trên Misa với cùng mã chứng từ.`
        : `Tạo chứng từ bán hàng Misa cho hóa đơn ${invoice.code}.`,
      icon: force ? "warning" : "question",
      showCancelButton: true,
      confirmButtonText: force ? "Đẩy lại Misa" : "Đẩy Misa",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      createVoucher.mutate({
        invoiceCode: invoice.code,
        buyerOverride: buildBuyerOverride(getBuyerInfo(invoice)),
        force,
      });
    }
  };

  const handleDelete = async (invoice: InvoiceVat) => {
    setOpenActionId(null);
    const result = await Swal.fire({
      title: "Xóa chứng từ Misa?",
      text: `Xóa đề nghị sinh chứng từ Misa của hóa đơn ${invoice.code}.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Xóa chứng từ",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#dc2626",
    });
    if (result.isConfirmed) {
      deleteVoucher.mutate(invoice.code);
    }
  };

  const handleRetry = async () => {
    const result = await Swal.fire({
      title: "Retry các hóa đơn FAILED?",
      text: "Thử đẩy lại các hóa đơn đồng bộ Misa bị thất bại.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Retry",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      retryVouchers.mutate();
    }
  };

  const startBulkPush = (
    invoiceCodes: string[],
    buyerOverrides: Record<string, MisaBuyerOverride>
  ) => {
    const controller = new AbortController();
    bulkAbortRef.current = controller;
    createVouchersBulk.mutate(
      { invoiceCodes, buyerOverrides, signal: controller.signal },
      {
        onSuccess: (summary) => {
          clearSelection();
          showBulkPushIssues(summary);
        },
        onSettled: () => {
          if (bulkAbortRef.current === controller) bulkAbortRef.current = null;
        },
      }
    );
  };

  const handleBulkPush = async () => {
    if (selectAllMatching) {
      await handleBulkPushAllMatching();
      return;
    }
    if (selectedIds.length === 0) return;
    const selectedInvoices = invoices.filter((inv) =>
      selectedIds.includes(inv.id)
    );
    const selectedCodes = selectedInvoices.map((inv) => inv.code);

    // Gom override theo mã hóa đơn (chỉ những hóa đơn nhập đủ 3 ô).
    const buyerOverrides: Record<string, MisaBuyerOverride> = {};
    for (const inv of selectedInvoices) {
      const override = buildBuyerOverride(getBuyerInfo(inv));
      if (override) buyerOverrides[inv.code] = override;
    }

    const result = await Swal.fire({
      title: `Đẩy ${selectedCodes.length} hóa đơn lên Misa?`,
      text: "Hệ thống sẽ tạo chứng từ bán hàng Misa cho các hóa đơn đã chọn. Quá trình xử lý tuần tự, có thể mất chút thời gian.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đẩy hàng loạt",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      startBulkPush(selectedCodes, buyerOverrides);
    }
  };

  // Đẩy toàn bộ hóa đơn match bộ lọc: lấy danh sách mã từ backend (đã bỏ hóa
  // đơn đã đồng bộ / đã hủy), cùng bộ lọc + thứ tự với bảng, bỏ phân trang.
  const handleBulkPushAllMatching = async () => {
    const candidateParams = {
      ...totalsParams,
      orderBy: queryParams.orderBy,
      orderDirection: queryParams.orderDirection,
    };
    let candidates;
    try {
      candidates = await pushCandidates.mutateAsync(candidateParams);
    } catch {
      return; // toast lỗi đã hiện trong hook
    }

    const skippedParts: string[] = [];
    if (candidates.skippedSynced > 0)
      skippedParts.push(`${formatNumber(candidates.skippedSynced)} đã đồng bộ`);
    if (candidates.skippedCancelled > 0)
      skippedParts.push(`${formatNumber(candidates.skippedCancelled)} đã hủy`);
    const skippedText =
      skippedParts.length > 0 ? `Bỏ qua ${skippedParts.join(", ")}. ` : "";

    if (candidates.invoices.length === 0) {
      toast.info(
        `Không có hóa đơn nào cần đẩy Misa trong ${formatNumber(candidates.total)} hóa đơn theo bộ lọc (đã đồng bộ hoặc đã hủy)`
      );
      return;
    }

    // Override người mua: hóa đơn đang hiện trên trang dùng giống đẩy thường;
    // hóa đơn ở trang khác chỉ dùng thông tin đã nhập tay (lưu localStorage).
    const pageInvoiceById = new Map(invoices.map((inv) => [inv.id, inv]));
    const buyerOverrides: Record<string, MisaBuyerOverride> = {};
    for (const { id, code } of candidates.invoices) {
      const pageInvoice = pageInvoiceById.get(id);
      const info = pageInvoice
        ? getBuyerInfo(pageInvoice)
        : buyerInfoMap[id]?.value;
      const override = info ? buildBuyerOverride(info) : undefined;
      if (override) buyerOverrides[code] = override;
    }

    const count = candidates.invoices.length;
    const result = await Swal.fire({
      title: `Đẩy ${formatNumber(count)} hóa đơn lên Misa?`,
      text: `Toàn bộ hóa đơn theo bộ lọc đang chọn. ${skippedText}Hệ thống xử lý tuần tự, giữ trang này mở đến khi xong. Có thể bấm "Dừng" để ngừng giữa chừng.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đẩy hàng loạt",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      startBulkPush(
        candidates.invoices.map((inv) => inv.code),
        buyerOverrides
      );
    }
  };

  // Liệt kê rõ từng hóa đơn chưa gửi được (kèm lý do) sau khi đẩy hàng loạt.
  const showBulkPushIssues = (summary: MisaBulkPushSummary) => {
    const failed = summary.results.filter((r) => !r.success);
    if (
      failed.length === 0 &&
      summary.unknownCodes.length === 0 &&
      summary.notSentCodes.length === 0
    ) {
      return;
    }

    // Đẩy theo bộ lọc có thể còn hàng trăm mã chưa gửi → chỉ liệt kê 100 mã đầu.
    const MAX_ROWS = 100;
    const section = (title: string, rows: string[]) =>
      rows.length === 0
        ? ""
        : `<p class="font-semibold text-gray-800 mt-3 mb-1">${escapeHtml(title)}</p>
           <ul class="space-y-1">${rows.slice(0, MAX_ROWS).join("")}${
             rows.length > MAX_ROWS
               ? `<li class="text-gray-500">… và ${escapeHtml(formatNumber(rows.length - MAX_ROWS))} hóa đơn khác</li>`
               : ""
           }</ul>`;
    const codeRow = (code: string, reason?: string) =>
      `<li><span class="font-medium">${escapeHtml(code)}</span>${
        reason
          ? `<span class="text-gray-500">: ${escapeHtml(reason)}</span>`
          : ""
      }</li>`;

    Swal.fire({
      title: "Có hóa đơn chưa gửi được lên Misa",
      html: `<div class="text-left text-sm max-h-80 overflow-y-auto">
        ${section(
          `Lỗi (${failed.length}) - có thể đẩy lại`,
          failed.map((r) => codeRow(r.invoiceCode, r.message))
        )}
        ${section(
          `Chưa rõ kết quả (${summary.unknownCodes.length}) - kiểm tra cột trạng thái sau ít phút`,
          summary.unknownCodes.map((code) =>
            codeRow(
              code,
              summary.unknownReasons[code] || summary.stopError || undefined
            )
          )
        )}
        ${section(
          summary.stoppedByUser
            ? `Chưa gửi do đã dừng (${summary.notSentCodes.length})`
            : `Chưa gửi (${summary.notSentCodes.length})`,
          summary.notSentCodes.map((code) => codeRow(code))
        )}
      </div>`,
      icon: "warning",
      confirmButtonText: "Đóng",
      confirmButtonColor: "#2563eb",
    });
  };

  // Filter dùng cho export: bám theo bộ lọc hiện tại (search + filter sidebar +
  // tab trạng thái + trạng thái Misa + tìm kiếm nâng cao), bỏ phân trang.
  const buildExportFilters = () => ({
    ...effectiveFilters,
    search: debouncedSearch,
    ...(advancedSearch.invoiceCodeSearch && {
      invoiceCodeSearch: advancedSearch.invoiceCodeSearch,
    }),
    ...(advancedSearch.productSearch && {
      productSearch: advancedSearch.productSearch,
    }),
    ...(advancedSearch.customerSearch && {
      customerSearch: advancedSearch.customerSearch,
    }),
    ...(advancedSearch.deliveryCodeSearch && {
      deliveryCodeSearch: advancedSearch.deliveryCodeSearch,
    }),
    ...(advancedSearch.orderCodeSearch && {
      orderCodeSearch: advancedSearch.orderCodeSearch,
    }),
    ...(advancedSearch.descriptionSearch && {
      descriptionSearch: advancedSearch.descriptionSearch,
    }),
    ...(advancedSearch.productNoteSearch && {
      productNoteSearch: advancedSearch.productNoteSearch,
    }),
  });

  const handleExportOverview = async () => {
    setShowExportDropdown(false);
    await exportOverview(buildExportFilters());
  };

  const handleExportDetailConfirm = async () => {
    setShowExportDetailModal(false);
    await exportDetail(buildExportFilters(), exportDetailCols);
  };

  const toggleExportCol = (key: string) =>
    setExportDetailCols((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );

  const toggleAllExportCols = () =>
    setExportDetailCols(
      exportDetailCols.length === exportColumns.length
        ? []
        : exportColumns.map((c) => c.key)
    );

  // checkbox + cột icon cảnh báo + cột thao tác
  const colSpan = visibleColumns.length + 3;

  const renderTotalCell = (key: string): React.ReactNode => {
    if (!totals) return null;
    switch (key) {
      case "preTax":
        return (
          <span className="font-semibold text-gray-900">
            {formatCurrency(totals.totalPreTax)}
          </span>
        );
      case "vat":
        return (
          <span className="font-semibold text-brand-dark">
            {formatCurrency(totals.totalVat)}
          </span>
        );
      case "afterTax":
        return (
          <span className="font-semibold text-gray-900">
            {formatCurrency(totals.totalAfterTax)}
          </span>
        );
      default:
        return null;
    }
  };

  const TOTAL_KEYS = new Set(["preTax", "vat", "afterTax"]);
  const hasTotalRow = visibleColumns.some((c) => TOTAL_KEYS.has(c.key));

  return (
    <PermissionGate resource="invoices" action="view">
      <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
        {/* Toolbar */}
        <div className="border-b px-4 py-2.5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
              Hóa đơn VAT
            </h2>
            <div ref={advancedRef} className="relative">
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  placeholder="Tìm mã hóa đơn, khách hàng..."
                  value={search}
                  onChange={(e) => {
                    setIsCodeLink(false);
                    setSearch(e.target.value);
                  }}
                  className="w-64 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
                />
                <button
                  onClick={() => {
                    if (!showAdvancedSearch) {
                      setTempAdvanced({ ...advancedSearch });
                    }
                    setShowAdvancedSearch((p) => !p);
                  }}
                  className={`relative p-1.5 border rounded-lg transition-colors ${
                    advancedFilterCount > 0
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-gray-300 text-gray-500 hover:bg-gray-50"
                  }`}
                  title="Tìm kiếm nâng cao">
                  <SlidersHorizontal className="w-4 h-4" />
                  {advancedFilterCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                      {advancedFilterCount}
                    </span>
                  )}
                </button>
              </div>

              {/* ── Advanced Search Dropdown ── */}
              {showAdvancedSearch && (
                <div className="absolute top-full left-0 mt-2 z-50 bg-white border border-gray-200 rounded-xl shadow-lg w-[420px] p-4">
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      placeholder="Theo mã hóa đơn"
                      value={tempAdvanced.invoiceCodeSearch}
                      onChange={(e) =>
                        setTempAdvanced((p) => ({
                          ...p,
                          invoiceCodeSearch: e.target.value,
                        }))
                      }
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                    <input
                      type="text"
                      placeholder="Theo mã, tên hàng"
                      value={tempAdvanced.productSearch}
                      onChange={(e) =>
                        setTempAdvanced((p) => ({
                          ...p,
                          productSearch: e.target.value,
                        }))
                      }
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                    <input
                      type="text"
                      placeholder="Theo mã, tên, số điện thoại khách hàng"
                      value={tempAdvanced.customerSearch}
                      onChange={(e) =>
                        setTempAdvanced((p) => ({
                          ...p,
                          customerSearch: e.target.value,
                        }))
                      }
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
                    />

                    {/* ── Expanded filters ── */}
                    {isExpanded && (
                      <>
                        <input
                          type="text"
                          placeholder="Theo mã đặt hàng"
                          value={tempAdvanced.orderCodeSearch}
                          onChange={(e) =>
                            setTempAdvanced((p) => ({
                              ...p,
                              orderCodeSearch: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
                        />
                        <input
                          type="text"
                          placeholder="Theo ghi chú"
                          value={tempAdvanced.descriptionSearch}
                          onChange={(e) =>
                            setTempAdvanced((p) => ({
                              ...p,
                              descriptionSearch: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
                        />
                        <input
                          type="text"
                          placeholder="Theo ghi chú hàng hóa"
                          value={tempAdvanced.productNoteSearch}
                          onChange={(e) =>
                            setTempAdvanced((p) => ({
                              ...p,
                              productNoteSearch: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
                        />
                      </>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-gray-100">
                    <button
                      onClick={() => setIsExpanded((p) => !p)}
                      className="px-4 py-1.5 border rounded-lg text-sm text-gray-600 hover:bg-gray-50">
                      {isExpanded ? "Thu gọn" : "Mở rộng"}
                    </button>
                    <button
                      onClick={() => {
                        setAdvancedSearch({ ...tempAdvanced });
                        setShowAdvancedSearch(false);
                        setPage(1);
                      }}
                      className="px-4 py-1.5 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark">
                      Tìm kiếm
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Misa status filter */}
            <div ref={misaFilterRef} className="relative">
              <button
                onClick={() => setShowMisaFilter((p) => !p)}
                className={`px-3 py-1.5 border rounded-lg text-sm flex items-center gap-1.5 transition-colors ${
                  misaFilterCount > 0
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-gray-300 text-gray-600 hover:bg-gray-50"
                }`}>
                {hasTwoMisa ? "Lọc Misa" : "Trạng thái Misa"}
                {misaFilterCount > 0 && (
                  <span className="bg-brand text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                    {misaFilterCount}
                  </span>
                )}
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showMisaFilter ? "rotate-180" : ""}`}
                />
              </button>
              {showMisaFilter && (
                <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 w-48 p-2">
                  {hasTwoMisa && (
                    <>
                      <p className="px-2 pt-1 text-xs font-medium text-gray-500">
                        Misa
                      </p>
                      {misaCompanies.map((company) => (
                        <label
                          key={company.id}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={misaCompanyFilter === company.id}
                            onChange={() =>
                              setMisaCompanyFilter((prev) =>
                                prev === company.id ? null : company.id
                              )
                            }
                            className="accent-brand"
                          />
                          <span className="text-sm text-gray-700">
                            {company.name}
                          </span>
                        </label>
                      ))}
                      <p className="px-2 pt-2 mt-1 border-t border-gray-100 text-xs font-medium text-gray-500">
                        Trạng thái
                      </p>
                    </>
                  )}
                  {MISA_STATUS_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={misaStatusFilter.includes(opt.value)}
                        onChange={() => toggleMisaStatus(opt.value)}
                        className="accent-brand"
                      />
                      <span className="text-sm text-gray-700">{opt.label}</span>
                    </label>
                  ))}
                  {misaFilterCount > 0 && (
                    <button
                      onClick={() => {
                        setMisaStatusFilter([]);
                        setMisaCompanyFilter(null);
                      }}
                      className="w-full mt-1 text-xs text-brand hover:text-brand-dark py-1">
                      Bỏ chọn tất cả
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PermissionGate resource="vat_invoices" action="push">
              <button
                onClick={handleBulkPush}
                disabled={
                  selectedCount === 0 ||
                  createVouchersBulk.isPending ||
                  pushCandidates.isPending
                }
                className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
                {createVouchersBulk.isPending || pushCandidates.isPending ? (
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

            {createVouchersBulk.isPending && (
              <button
                onClick={() => bulkAbortRef.current?.abort()}
                title="Ngừng gửi các hóa đơn còn lại (lô đang gửi vẫn chạy cho xong)"
                className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5">
                <Square className="w-4 h-4" />
                Dừng
              </button>
            )}

            <PermissionGate resource="vat_invoices" action="push">
              <button
                onClick={handleRetry}
                disabled={retryVouchers.isPending}
                className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50">
                {retryVouchers.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                Retry FAILED
              </button>
            </PermissionGate>

            <PermissionGate resource="vat_invoices" action="export">
              <div ref={exportRef} className="relative">
                <button
                  onClick={() => setShowExportDropdown((p) => !p)}
                  disabled={isExportingOverview || isExportingDetail}
                  className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50">
                  {isExportingOverview || isExportingDetail ? (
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
                    <button
                      onClick={() => {
                        setShowExportDropdown(false);
                        setShowExportDetailModal(true);
                      }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-t border-gray-100">
                      Chi tiết (chọn cột)
                    </button>
                  </div>
                )}
              </div>
            </PermissionGate>

            <ColumnToggle columns={columns} onToggle={toggleColumn} />
          </div>
        </div>

        {/* Chọn tất cả hóa đơn theo bộ lọc (không chỉ trang đang xem) */}
        {(selectAllMatching || canSelectAllMatching) && (
          <div className="border-b px-4 py-2 text-sm bg-brand-soft text-gray-700 shrink-0 flex items-center gap-2">
            {selectAllMatching ? (
              <>
                <span>
                  Đã chọn tất cả{" "}
                  <span className="font-semibold">{formatNumber(total)}</span>{" "}
                  hóa đơn theo bộ lọc.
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
                    {formatNumber(invoices.length)}
                  </span>{" "}
                  hóa đơn trên trang này.
                </span>
                <button
                  onClick={() => setSelectAllFilterKey(filterKey)}
                  className="text-brand font-medium hover:underline">
                  Chọn tất cả {formatNumber(total)} hóa đơn theo bộ lọc
                </button>
              </>
            )}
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
                    checked={selectAllMatching || allOnPageSelected}
                    onChange={toggleSelectAll}
                    className="cursor-pointer accent-brand"
                  />
                </th>
                {/* Cột ngầm "Cảnh báo hóa đơn" — luôn giữ chỗ để không thụt mã hóa đơn */}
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
                  <td className="w-8 px-2 py-2.5" />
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
              ) : invoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={colSpan}
                    className="py-20 text-center text-gray-400">
                    <div className="text-sm">Không có hóa đơn nào</div>
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <Fragment key={invoice.id}>
                    <tr
                      className={`cursor-pointer transition-colors ${
                        expandedInvoiceId === invoice.id
                          ? "bg-brand-soft"
                          : "border-b hover:bg-gray-50"
                      }`}
                      onClick={() => toggleExpand(invoice.id)}>
                      <td
                        className={`px-4 py-2.5 sticky left-0 z-10 ${
                          expandedInvoiceId === invoice.id
                            ? "bg-brand-soft border-t-2 border-l-2 border-brand"
                            : "bg-white"
                        }`}
                        onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={
                            selectAllMatching ||
                            selectedIds.includes(invoice.id)
                          }
                          onChange={() => toggleSelect(invoice.id)}
                    className="cursor-pointer accent-brand"
                        />
                      </td>
                      {/* Cột ngầm "Cảnh báo hóa đơn": lệch giá, lệch SL, hủy còn giao hàng, phí ship, hàng lạnh */}
                      <td
                        className={`w-8 px-2 py-2.5 text-center ${
                          expandedInvoiceId === invoice.id
                            ? "border-t-2 border-brand"
                            : ""
                        }`}>
                        <InvoiceAlertIcons invoice={invoice} />
                      </td>
                      {visibleColumns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-2.5 ${
                            expandedInvoiceId === invoice.id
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
                          {col.render(invoice)}
                        </td>
                      ))}
                      <td
                        className={`px-4 py-2.5 ${
                          expandedInvoiceId === invoice.id
                            ? "border-t-2 border-r-2 border-brand"
                            : ""
                        }`}
                        onClick={(e) => e.stopPropagation()}>
                        {canRowAction && (
                          <div className="relative">
                            <button
                              onClick={() =>
                                setOpenActionId((prev) =>
                                  prev === invoice.id ? null : invoice.id
                                )
                              }
                              className="p-1 rounded hover:bg-gray-100 text-gray-500">
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {openActionId === invoice.id && (
                              <div
                                ref={actionRef}
                                className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-30 w-44 overflow-hidden">
                                <PermissionGate
                                  resource="vat_invoices"
                                  action="push">
                                  {invoice.misaSyncStatus === "SYNCED" ? (
                                    <button
                                      onClick={() => handlePush(invoice, true)}
                                      disabled={createVoucher.isPending}
                                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50">
                                      <RefreshCw className="w-4 h-4 text-amber-600" />
                                      Đẩy lại Misa
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => handlePush(invoice)}
                                      disabled={createVoucher.isPending}
                                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50">
                                      <UploadCloud className="w-4 h-4 text-brand" />
                                      Đẩy Misa
                                    </button>
                                  )}
                                </PermissionGate>
                                <PermissionGate
                                  resource="vat_invoices"
                                  action="delete">
                                  <button
                                    onClick={() => handleDelete(invoice)}
                                    disabled={deleteVoucher.isPending}
                                    className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 border-t border-gray-50 text-red-600 disabled:opacity-50">
                                    <Trash2 className="w-4 h-4" />
                                    Xóa chứng từ
                                  </button>
                                </PermissionGate>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                    {expandedInvoiceId === invoice.id && (
                      <HoaDonVatDetailRow
                        invoiceId={invoice.id}
                        colSpan={colSpan}
                        buyerInfo={getBuyerInfo(invoice)}
                        onBuyerInfoChange={(next) =>
                          setBuyerInfo(invoice.id, next)
                        }
                      />
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={page}
          total={total}
          limit={limit}
          unit="hóa đơn"
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />
      </div>

      {/* ── Modal chọn cột export chi tiết ── */}
      {showExportDetailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b">
              <h3 className="text-base font-semibold text-gray-900">
                Chọn cột xuất file chi tiết
              </h3>
              <button
                onClick={() => setShowExportDetailModal(false)}
                className="p-1 rounded hover:bg-gray-100 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-3 border-b flex items-center justify-between">
              <button
                onClick={toggleAllExportCols}
                className="text-sm text-brand hover:text-brand-dark font-medium">
                {exportDetailCols.length === exportColumns.length
                  ? "Bỏ chọn tất cả"
                  : "Chọn tất cả"}
              </button>
              <span className="text-xs text-gray-500">
                ({exportDetailCols.length}/{exportColumns.length} cột)
              </span>
            </div>

            <div className="flex-1 overflow-auto px-5 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {exportColumns.map((col) => (
                <label
                  key={col.key}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportDetailCols.includes(col.key)}
                    onChange={() => toggleExportCol(col.key)}
                    className="accent-brand"
                  />
                  <span className="text-sm text-gray-700">{col.label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2 px-5 py-3 border-t">
              <button
                onClick={() => setShowExportDetailModal(false)}
                className="px-4 py-1.5 border rounded-lg text-sm text-gray-600 hover:bg-gray-50">
                Hủy
              </button>
              <button
                onClick={handleExportDetailConfirm}
                disabled={exportDetailCols.length === 0 || isExportingDetail}
                className="px-4 py-1.5 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark flex items-center gap-1.5 disabled:opacity-50">
                {isExportingDetail && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                Xuất {exportDetailCols.length} cột
              </button>
            </div>
          </div>
        </div>
      )}
    </PermissionGate>
  );
}
