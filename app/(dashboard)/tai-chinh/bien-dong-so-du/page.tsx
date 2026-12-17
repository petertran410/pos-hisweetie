"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useSepayTransactions } from "@/lib/hooks/useSepay";
import type { SepayTransactionsParams } from "@/lib/api/sepay";
import { useBankAccountsForPayment } from "@/lib/hooks/useBankAccounts";
import { useIsMobile } from "@/lib/hooks/useIsMobile";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import {
  FilterDivider,
  FilterSection,
  FinanceFilterSidebar,
} from "@/components/internal-finance/FinanceFilterSidebar";
import {
  TimeRangeFilter,
  type TimeRangeState,
} from "@/components/shared/TimeRangeFilter";
import {
  ALL_TIME,
  isTimeRangeActive,
  timeRangeDates,
} from "@/lib/internal-finance/time-range";
import {
  FilterMultiSelect,
  FilterNumberRange,
  FilterSearchableSelect,
} from "@/components/ui/filters";
import {
  SepayStatusBadge,
  SepayCustomerCell,
  SepayMatchActions,
} from "@/components/sepay/SepayMatchControls";
import {
  VpsgFundAction,
  VpsgFundStatus,
  isVpsgTransaction,
} from "@/components/sepay/VpsgFundAction";
import { useVpsgCashAccess, useVpsgCashRecords } from "@/lib/hooks/useVpsgCash";
import { CustomerLookup } from "@/components/sepay/CustomerLookup";
import { formatCurrency } from "@/lib/utils";
import { TablePagination } from "@/components/shared/TablePagination";
import { usePageSize } from "@/lib/hooks/usePageSize";
import {
  Loader2,
  X,
  Eye,
  EyeOff,
  Landmark,
  SlidersHorizontal,
} from "lucide-react";

// v2: thời gian lưu theo TimeRangeFilter (mốc "Hôm nay"… tính lại mỗi ngày),
// số tiền lưu dạng số. Bộ lọc lưu theo dạng cũ bỏ qua, về mặc định.
const STORAGE_KEY = "sepay-bien-dong-filters-v2";
const OLD_STORAGE_KEY = "sepay-bien-dong-filters";

const formatDateParts = (d?: string | null) => {
  if (!d) return { time: "-", date: "" };
  const dt = new Date(d);
  return {
    time: dt.toLocaleTimeString("vi-VN"),
    date: dt.toLocaleDateString("vi-VN"),
  };
};

const STATUS_OPTIONS: { label: string; value: string }[] = [
  { label: "Đang xử lý", value: "processing" },
  { label: "Đã xác nhận KH", value: "assigned" },
  { label: "Hoàn thành", value: "completed" },
];

interface Filters {
  search: string;
  /** Số tài khoản nhận đã chọn; rỗng = tất cả tài khoản. */
  accountNumbers: string[];
  time: TimeRangeState;
  status: "" | "processing" | "assigned" | "completed";
  amountMin?: number;
  amountMax?: number;
  showHidden: boolean;
}

const EMPTY_FILTERS: Filters = {
  search: "",
  accountNumbers: [],
  time: ALL_TIME,
  status: "",
  showHidden: false,
};

// Ô tìm kiếm và ô số tiền chờ người dùng ngừng gõ mới gửi lên API, cùng mốc
// 300 ms với các trang danh sách khác. Các bộ lọc chọn thì áp dụng ngay.
const TEXT_DEBOUNCE_MS = 300;

// Khởi tạo filter:
//   1. Ưu tiên query param ?search= / ?status= (vd điều hướng từ thông báo).
//   2. Kế đến localStorage (filter người dùng đã lưu lần trước).
//   3. Mặc định: trạng thái "Đang xử lý".
const getInitialFilters = (): Filters => {
  const defaults: Filters = { ...EMPTY_FILTERS, status: "processing" };
  if (typeof window === "undefined") return defaults;

  const params = new URLSearchParams(window.location.search);

  // Deep-link từ thông báo: ?search=<mã tham chiếu / nội dung CK> → tìm đúng
  // giao dịch, bỏ filter status để không che mất giao dịch đã xử lý.
  const search = params.get("search");
  if (search) {
    return { ...EMPTY_FILTERS, search };
  }

  const st = params.get("status");
  if (st === "processing" || st === "assigned" || st === "completed") {
    return { ...EMPTY_FILTERS, status: st };
  }

  try {
    localStorage.removeItem(OLD_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      // Bản lưu trước khi chọn được nhiều tài khoản có `accountNumber` (1 số).
      const { accountNumber: oldAccount, ...rest } = saved ?? {};
      const accountNumbers: string[] = Array.isArray(rest.accountNumbers)
        ? rest.accountNumbers
        : oldAccount
          ? [String(oldAccount)]
          : [];
      return {
        ...EMPTY_FILTERS,
        ...rest,
        accountNumbers,
        time: { ...ALL_TIME, ...(rest.time || {}) },
      };
    }
  } catch {
    // ignore
  }
  return defaults;
};

export default function BienDongSoDuPage() {
  const searchParams = useSearchParams();
  const isMobile = useIsMobile(768);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = usePageSize("bankTransactionsPageSize");
  // Giá trị đang hiện trên các ô lọc: đổi là lọc luôn, không cần bấm nút.
  const [filters, setFilters] = useState<Filters>(getInitialFilters);
  // Ô tìm kiếm sau debounce: giá trị thật gửi lên API.
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  // Lưu filter vào localStorage để lần sau khôi phục.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
    } catch {
      // ignore
    }
  }, [filters]);

  // Debounce ô tìm: gõ liên tục chỉ gửi 1 request sau khi ngừng gõ.
  useEffect(() => {
    const t = setTimeout(
      () => setDebouncedSearch(filters.search),
      TEXT_DEBOUNCE_MS
    );
    return () => clearTimeout(t);
  }, [filters.search]);

  // Deep-link reactive: khi đang ở sẵn trang này và bấm 1 thông báo khác,
  // URL ?search= đổi → cập nhật filter để nhảy tới đúng giao dịch.
  // Dùng pattern "điều chỉnh state khi giá trị ngoài đổi" của React (so sánh
  // với giá trị trước, set ngay trong render) thay vì useEffect.
  const searchParam = searchParams.get("search");
  const [prevSearchParam, setPrevSearchParam] = useState<string | null>(null);
  if (searchParam && searchParam !== prevSearchParam) {
    setPrevSearchParam(searchParam);
    setFilters({ ...EMPTY_FILTERS, search: searchParam });
    setDebouncedSearch(searchParam); // link có sẵn từ khóa → tìm ngay
  }

  // Danh sách tài khoản ngân hàng cho dropdown filter
  const { data: bankAccountsData } = useBankAccountsForPayment();
  // Tài khoản quỹ tiền mặt VPSG chỉ hiện với người có quyền quỹ VPSG.
  const { data: vpsgAccess } = useVpsgCashAccess();
  const bankAccounts: Array<{
    id: number;
    accountNumber: string;
    bankCode?: string;
    bankName?: string;
    vpsgCashFund?: boolean;
  }> = (Array.isArray(bankAccountsData) ? bankAccountsData : []).filter(
    (account: { vpsgCashFund?: boolean }) =>
      !account.vpsgCashFund || vpsgAccess?.canView
  );
  const accountOptions = bankAccounts.map((b) => ({
    value: b.accountNumber,
    label: (b.bankCode || b.bankName || "TK") + " - " + b.accountNumber,
  }));

  // Ô tìm vừa bị xóa trắng thì bỏ lọc ngay, không chờ debounce.
  const search = filters.search.trim() ? debouncedSearch.trim() : "";
  // "Từ" > "Đến": báo dưới ô và tạm bỏ lọc số tiền (giống Sổ quỹ).
  const amountInvalid =
    filters.amountMin != null &&
    filters.amountMax != null &&
    filters.amountMin > filters.amountMax;
  const { fromDate, toDate } = timeRangeDates(filters.time);

  const queryFilters: Omit<SepayTransactionsParams, "page" | "limit"> = {
    search: search || undefined,
    accountNumber: filters.accountNumbers.length
      ? filters.accountNumbers
      : undefined,
    dateFrom: fromDate,
    dateTo: toDate,
    status: filters.status || undefined,
    amountMin:
      amountInvalid || filters.amountMin == null
        ? undefined
        : String(filters.amountMin),
    amountMax:
      amountInvalid || filters.amountMax == null
        ? undefined
        : String(filters.amountMax),
    hidden: filters.showHidden ? "true" : undefined,
  };

  // Bộ lọc gửi lên API đổi → về trang 1. Điều chỉnh state ngay trong render
  // (như khối ?search= ở trên) thay vì thêm useEffect.
  const filterKey = JSON.stringify(queryFilters);
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const { data, isLoading, isFetching } = useSepayTransactions({
    page,
    limit,
    ...queryFilters,
  });

  const transactions = data?.data ?? [];
  const total = data?.total ?? 0;
  // Tài khoản quỹ tiền mặt VPSG: không phải tiền khách, hàng có nút ghi quỹ
  // riêng thay cho luồng khách hàng (chỉ người có quyền quỹ VPSG thấy).
  const vpsgAccounts = vpsgAccess?.accountNumbers ?? [];
  const vpsgIds = transactions
    .filter((tx) => isVpsgTransaction(tx, vpsgAccounts))
    .map((tx) => tx.id);
  const { data: vpsgRecords } = useVpsgCashRecords(
    vpsgIds,
    Boolean(vpsgAccess?.canView)
  );
  const vpsgRecordOf = (id: number) =>
    vpsgRecords?.find((record) => record.transactionId === id);

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((p) => ({ ...p, [key]: value }));

  // Số bộ lọc đang bật trong sidebar (ô tìm có nút xóa riêng).
  const activeCount = [
    isTimeRangeActive(filters.time),
    filters.status,
    filters.accountNumbers.length > 0,
    filters.amountMin != null || filters.amountMax != null,
  ].filter(Boolean).length;

  const clearSidebarFilters = () =>
    setFilters((p) => ({
      ...p,
      time: ALL_TIME,
      status: "",
      accountNumbers: [],
      amountMin: undefined,
      amountMax: undefined,
    }));

  const clearSearch = () => {
    setFilter("search", "");
    setDebouncedSearch("");
  };

  return (
    <PagePermissionGuard resource="sepay" action="view">
      <div
        className={`flex h-full min-h-0 overflow-hidden border-t ${
          isMobile ? "flex-col" : ""
        }`}
        style={{ borderColor: "var(--dt-border)" }}>
        <FinanceFilterSidebar
          activeCount={activeCount}
          onClear={clearSidebarFilters}
          mobileOpen={showFilters}
          onMobileClose={isMobile ? () => setShowFilters(false) : undefined}>
          <TimeRangeFilter
            label="Thời gian"
            value={filters.time}
            onChange={(time) => setFilter("time", time)}
          />
          <FilterDivider />
          <FilterSection label="Trạng thái">
            <FilterSearchableSelect
              options={STATUS_OPTIONS}
              value={filters.status}
              onChange={(v) => setFilter("status", v as Filters["status"])}
              placeholder="Tất cả"
              searchable={false}
            />
          </FilterSection>
          <FilterSection label="Tài khoản nhận tiền">
            <FilterMultiSelect
              options={accountOptions}
              values={filters.accountNumbers}
              onChange={(values) => setFilter("accountNumbers", values)}
              placeholder="Tất cả tài khoản"
              searchPlaceholder="Tìm ngân hàng / số TK..."
              multiLabel={(n) => `${n} tài khoản`}
            />
          </FilterSection>
          <FilterDivider />
          <FilterSection label="Số tiền">
            <FilterNumberRange
              from={filters.amountMin}
              to={filters.amountMax}
              onChange={(from, to) =>
                setFilters((p) => ({ ...p, amountMin: from, amountMax: to }))
              }
              thousandSeparator
              stacked
              debounceMs={TEXT_DEBOUNCE_MS}
            />
            {amountInvalid && (
              <p className="mt-1 text-xs text-red-600">
                Số tiền &quot;Từ&quot; đang lớn hơn &quot;Đến&quot;.
              </p>
            )}
          </FilterSection>
        </FinanceFilterSidebar>

        <div
          className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-white ${
            isMobile ? "m-2" : "mb-4 mr-4 mt-4"
          }`}>
          {/* Thanh công cụ: tiêu đề + ô tìm | xem đã ẩn + tra cứu khách */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              {isMobile && (
                <button
                  type="button"
                  title="Bộ lọc"
                  onClick={() => setShowFilters(true)}
                  className={`relative shrink-0 rounded-lg border p-2 ${
                    activeCount > 0
                      ? "border-brand bg-brand-soft text-brand"
                      : "text-gray-600 hover:bg-gray-50"
                  }`}>
                  <SlidersHorizontal className="h-4 w-4" />
                  {activeCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                      {activeCount}
                    </span>
                  )}
                </button>
              )}
              <div className="flex items-center gap-2">
                <Landmark className="h-5 w-5 shrink-0 text-brand" />
                <h2 className="whitespace-nowrap text-base font-semibold text-gray-900">
                  Biến động số dư
                </h2>
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilter("search", e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && setDebouncedSearch(filters.search)
                  }
                  placeholder="Tìm nội dung CK, mã tham chiếu, khách hàng..."
                  title="Tìm theo nội dung chuyển khoản, mã tham chiếu, hoặc tên / mã / SĐT khách hàng đã gắn vào giao dịch"
                  className="w-72 rounded-lg border py-1.5 pl-3 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-brand lg:w-96"
                />
                {filters.search && (
                  <button
                    type="button"
                    title="Xóa tìm kiếm"
                    onClick={clearSearch}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {isFetching && !isLoading && (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-brand"
                  aria-label="Đang cập nhật danh sách"
                />
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {/* Xem giao dịch đã ẩn: áp dụng ngay như các bộ lọc khác */}
              <button
                type="button"
                onClick={() => setFilter("showHidden", !filters.showHidden)}
                title={
                  filters.showHidden
                    ? "Đang xem giao dịch đã ẩn — bấm để quay lại"
                    : "Xem các giao dịch đã ẩn"
                }
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-sm transition-colors ${
                  filters.showHidden
                    ? "border-brand bg-brand-soft text-brand"
                    : "text-gray-700 hover:bg-gray-50"
                }`}>
                {filters.showHidden ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4" />
                )}
                {filters.showHidden ? "Đang xem đã ẩn" : "Giao dịch đã ẩn"}
              </button>
              <CustomerLookup />
            </div>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 border-b z-10 bg-[var(--dt-bg-soft)]">
                <tr>
                  <th className="px-3 py-2.5 text-left font-medium text-[var(--dt-text-muted)] whitespace-nowrap">
                    Thời gian
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-[var(--dt-text-muted)] whitespace-nowrap">
                    Ngân hàng
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-[var(--dt-text-muted)] whitespace-nowrap">
                    Số tài khoản
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-[var(--dt-text-muted)] whitespace-nowrap">
                    Số tiền
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-[var(--dt-text-muted)] min-w-[160px] max-w-[280px]">
                    Nội dung
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-[var(--dt-text-muted)] whitespace-nowrap">
                    Mã tham chiếu
                  </th>
                  <th className="px-3 py-2.5 text-left font-medium text-[var(--dt-text-muted)] whitespace-nowrap min-w-[160px]">
                    Khách hàng
                  </th>
                  <th className="pl-2 pr-1 py-2.5 text-left font-medium text-[var(--dt-text-muted)] whitespace-nowrap">
                    Trạng thái
                  </th>
                  <th className="pl-1 pr-3 py-2.5 text-right font-medium text-[var(--dt-text-muted)] whitespace-nowrap">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-gray-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                      Đang tải...
                    </td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-gray-400">
                      Không có giao dịch nào
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => {
                    const amountIn = Number(tx.amountIn);
                    const vpsg =
                      vpsgAccess && isVpsgTransaction(tx, vpsgAccounts)
                        ? vpsgAccess
                        : null;
                    return (
                      <tr
                        key={tx.id}
                        className="border-b dt-row transition-colors hover:bg-brand-soft hover:shadow-[inset_3px_0_0_0_var(--dt-primary)] cursor-pointer">
                        <td className="px-3 py-2.5 leading-tight">
                          <div>{formatDateParts(tx.transactionDate).time}</div>
                          <div className="text-xs text-gray-500">
                            {formatDateParts(tx.transactionDate).date}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {tx.bankBrandName || "-"}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap dt-mono">
                          {tx.accountNumber || "-"}
                        </td>
                        <td className="px-3 py-2.5 text-left font-medium text-green-600 whitespace-nowrap dt-mono">
                          +{formatCurrency(amountIn)}
                        </td>
                        <td className="px-3 py-2.5 min-w-[160px] max-w-[280px] break-words whitespace-normal align-middle">
                          {tx.transactionContent || "-"}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {tx.referenceNumber || "-"}
                        </td>
                        <td className="px-3 py-2.5 min-w-[160px] max-w-[220px] break-words whitespace-normal align-middle">
                          {vpsg ? (
                            <span className="text-xs text-gray-500">
                              Quỹ tiền mặt VPSG
                            </span>
                          ) : (
                            <SepayCustomerCell tx={tx} />
                          )}
                        </td>
                        <td className="pl-2 pr-1 py-2.5 whitespace-nowrap align-middle">
                          {vpsg ? (
                            <VpsgFundStatus record={vpsgRecordOf(tx.id)} />
                          ) : (
                            <SepayStatusBadge status={tx.match?.status} />
                          )}
                        </td>
                        <td className="pl-1 pr-3 py-2.5 whitespace-nowrap align-middle">
                          {vpsg ? (
                            <VpsgFundAction
                              tx={tx}
                              record={vpsgRecordOf(tx.id)}
                              access={vpsg}
                            />
                          ) : (
                            <SepayMatchActions
                              tx={tx}
                              isHidden={filters.showHidden}
                            />
                          )}
                        </td>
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
            unit="giao dịch"
            onPageChange={setPage}
            onLimitChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
            loading={isFetching}
          />
        </div>
      </div>
    </PagePermissionGuard>
  );
}
