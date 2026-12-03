"use client";

import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { useCashFlows } from "@/lib/hooks/useCashflows";
import { useBranches } from "@/lib/hooks/useBranches";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import { useBankAccountsForPayment } from "@/lib/hooks/useBankAccounts";
import { useBranchStore } from "@/lib/store/branch";
import { useCan } from "@/lib/hooks/useCan";
import {
  formatCurrency,
  formatNumber,
  getDateRangeFromPreset,
} from "@/lib/utils";
import type { CashFlow, CashFlowQueryParams } from "@/lib/types/cashflow";
import {
  Search,
  Plus,
  SlidersHorizontal,
  Calendar,
  X,
  Loader2,
} from "lucide-react";
import { CodeLink } from "../shared/CodeLink";
import { TablePagination } from "../shared/TablePagination";
import { PermissionGate } from "../permissions/PermissionGate";
import { FilterNumberRange } from "@/components/ui/filters";
import {
  MobileFilterSheet,
  FilterSection,
  ChipGroup,
  SearchableChecklist,
  DateRangeFilter,
  dateInputToIsoStart,
  dateInputToIsoEnd,
  isoToDateInput,
  readMobileFilters,
  writeMobileFilters,
  type ChipOption,
} from "../shared/MobileFilters";

// Giao diện điện thoại của Sổ quỹ — làm theo InvoicesMobileView (ô tìm + nút
// lọc, tab, thẻ phiếu, sheet lọc, sheet chi tiết toàn màn hình, nút tạo nổi).

const STORAGE_KEY = "cashflows-mobile-filters";

const CashFlowsMobileDetailSheet = dynamic(
  () =>
    import("./CashFlowsMobileDetailSheet").then(
      (m) => m.CashFlowsMobileDetailSheet
    ),
  { ssr: false }
);

const CreateCashFlowModal = dynamic(
  () => import("./CreateCashFlowModal").then((m) => m.CreateCashFlowModal),
  { ssr: false }
);

// Bộ lọc mobile = tham số API + vài key chỉ phục vụ UI (khôi phục lựa chọn ngày).
type MobileCashFlowFilters = CashFlowQueryParams & {
  _datePreset?: string;
  _dateMode?: "preset" | "custom";
  _fromDate?: string;
  _toDate?: string;
};

type PaymentBankAccount = {
  id: number;
  bankCode?: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
};

// ─── Constants ────────────────────────────────────────────────────────────────
const TYPE_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "receipt", label: "Phiếu thu" },
  { value: "payment", label: "Phiếu chi" },
] as const;
type TypeTab = (typeof TYPE_TABS)[number]["value"];

const STATUS_OPTIONS: ChipOption[] = [
  { value: "0", label: "Đã thanh toán", dot: "bg-green-500" },
  { value: "2", label: "Đã hủy", dot: "bg-red-400" },
];

const METHOD_OPTIONS: ChipOption[] = [
  { value: "cash", label: "Tiền mặt" },
  { value: "transfer", label: "Chuyển khoản" },
];

const METHOD_TEXT: Record<string, string> = {
  cash: "Tiền mặt",
  transfer: "Chuyển khoản",
};

const DATE_PRESETS = [
  { value: "today", label: "Hôm nay" },
  { value: "yesterday", label: "Hôm qua" },
  { value: "this_week", label: "Tuần này" },
  { value: "last_7_days", label: "7 ngày qua" },
  { value: "this_month", label: "Tháng này" },
  { value: "last_30_days", label: "30 ngày qua" },
];

// Key chỉ phục vụ UI — bỏ trước khi gọi API (DTO không nhận key lạ).
const toApiFilters = (f: MobileCashFlowFilters): CashFlowQueryParams => {
  const clean = { ...f };
  delete clean._datePreset;
  delete clean._dateMode;
  delete clean._fromDate;
  delete clean._toDate;
  return clean;
};

// Đếm số nhóm filter đang bật (để hiện badge). Mỗi nhóm tính 1.
const countActiveFilters = (f: MobileCashFlowFilters): number => {
  let n = 0;
  if (Array.isArray(f.branchIds)) n++;
  if (f.status !== undefined) n++;
  if (f.method?.length) n++;
  if (f.userIds?.length) n++;
  if (f.minAmount != null || f.maxAmount != null) n++;
  if (f.startDate || f.endDate) n++;
  return n;
};

const formatDateTime = (d?: string) =>
  d ? new Date(d).toLocaleString("vi-VN") : "-";

const formatCNY = (value: number) => `${formatNumber(value, "en-US")} CNY`;

const statusText = (cf: CashFlow) =>
  cf.status === 0
    ? cf.isReceipt
      ? "Đã thanh toán"
      : "Đã chi"
    : cf.status === 2
      ? "Đã hủy"
      : "Đang xử lý";

const statusDot = (status: number) =>
  status === 0 ? "bg-green-500" : status === 2 ? "bg-red-400" : "bg-gray-400";

// ─── CashFlowMobileCard ───────────────────────────────────────────────────────
function CashFlowMobileCard({
  cf,
  onClick,
}: {
  cf: CashFlow;
  onClick: () => void;
}) {
  const amount = Number(cf.amount);
  const isForeign = cf.partnerType === "S" && cf.currency === "CNY";
  const partnerCode =
    cf.partnerType === "C"
      ? cf.customer?.code
      : cf.partnerType === "S"
        ? cf.supplier?.code
        : null;
  const relatedCodes = (cf.relatedCodes ?? []).map((r) => r.code);

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl shadow-sm p-4 cursor-pointer active:scale-[0.98] transition-transform select-none border border-gray-100">
      {/* Row 1: mã phiếu + trạng thái */}
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-brand font-bold text-[15px]">
          <CodeLink entity="cashflow" code={cf.code} />
        </span>
        <div className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${statusDot(cf.status)}`}
          />
          <span className="text-sm text-gray-500 font-medium">
            {statusText(cf)}
          </span>
        </div>
      </div>

      {/* Row 2: người nộp/nhận */}
      <p className="font-semibold text-gray-900 text-sm leading-tight mb-1.5">
        {cf.partnerName || "Không xác định"}
        {partnerCode && (
          <span className="ml-1 text-xs font-normal text-gray-400">
            · {partnerCode}
          </span>
        )}
      </p>

      {/* Row 3: thời gian + phương thức */}
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-3.5">
        <Calendar className="w-3.5 h-3.5" />
        <span>{formatDateTime(cf.transDate)}</span>
        <span>·</span>
        <span>{METHOD_TEXT[cf.method] || cf.method || "-"}</span>
      </div>

      <div className="border-t border-dashed border-gray-200 mb-3.5" />

      {/* Row 4: loại thu/chi, mã liên quan | số tiền */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div>
            <p className="text-xs text-gray-400 leading-none mb-0.5">
              {cf.isReceipt ? "Loại thu" : "Loại chi"}
            </p>
            <p className="text-sm font-medium text-gray-700 leading-tight truncate">
              {cf.cashFlowGroupName || cf.cashFlowGroup?.name || "-"}
            </p>
          </div>
          {relatedCodes.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 leading-none mb-0.5">
                Mã phiếu liên quan
              </p>
              <p className="text-sm text-gray-700 leading-tight truncate">
                {relatedCodes.join(", ")}
              </p>
            </div>
          )}
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-xs text-gray-400 leading-none mb-0.5">
            {cf.isReceipt ? "Thu" : "Chi"}
          </p>
          <p
            className={`text-base font-bold leading-none ${
              cf.isReceipt ? "text-green-600" : "text-red-600"
            }`}>
            {cf.isReceipt ? "+" : "-"}
            {isForeign && cf.foreignAmount != null
              ? formatCNY(Number(cf.foreignAmount))
              : formatCurrency(amount)}
          </p>
          {isForeign && cf.foreignAmount != null && (
            <p className="text-xs text-gray-400 mt-1">
              ~{formatCurrency(Math.abs(amount))}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── CashFlowsMobileFilterSheet ───────────────────────────────────────────────
function CashFlowsMobileFilterSheet({
  filters,
  defaultBranchIds,
  onApply,
  onClose,
}: {
  filters: MobileCashFlowFilters;
  /** Chi nhánh khi người dùng chưa chọn gì: tick sẵn, bỏ tick hết = tất cả */
  defaultBranchIds: string[];
  onApply: (f: MobileCashFlowFilters) => void;
  onClose: () => void;
}) {
  const { data: branches } = useBranches();
  const { data: users } = useUsersForFilter();
  const { data: bankAccountsData } = useBankAccountsForPayment();
  const bankAccounts: PaymentBankAccount[] = Array.isArray(bankAccountsData)
    ? bankAccountsData
    : [];

  // ── Local state (mirror filters hiện tại) ──
  const [dateMode, setDateMode] = useState<"preset" | "custom">(
    filters._dateMode || "preset"
  );
  const [datePreset, setDatePreset] = useState<string>(
    filters._datePreset || "all_time"
  );
  const [fromDate, setFromDate] = useState<string>(
    filters._fromDate || isoToDateInput(filters.startDate)
  );
  const [toDate, setToDate] = useState<string>(
    filters._toDate || isoToDateInput(filters.endDate)
  );
  const [status, setStatus] = useState<string>(
    filters.status !== undefined ? String(filters.status) : ""
  );
  const [method, setMethod] = useState<string>(filters.method?.[0] ?? "");
  const [accountIds, setAccountIds] = useState<string[]>(
    (filters.accountIds ?? []).map(String)
  );
  const [branchIds, setBranchIds] = useState<string[]>(
    filters.branchIds?.map(String) ?? defaultBranchIds
  );
  const isDefaultBranch = branchIds.join() === defaultBranchIds.join();
  const [userIds, setUserIds] = useState<string[]>(
    (filters.userIds ?? []).map(String)
  );
  const [minAmount, setMinAmount] = useState<number | undefined>(
    filters.minAmount
  );
  const [maxAmount, setMaxAmount] = useState<number | undefined>(
    filters.maxAmount
  );
  const amountRangeInvalid =
    minAmount != null && maxAmount != null && minAmount > maxAmount;

  const handleApply = () => {
    const f: MobileCashFlowFilters = {};
    // Đúng chi nhánh ở header → không lưu, để đổi header thì danh sách đổi theo.
    if (!isDefaultBranch) f.branchIds = branchIds.map(Number);
    if (status) f.status = Number(status);
    if (method) {
      f.method = [method];
      if (method === "transfer" && accountIds.length > 0)
        f.accountIds = accountIds.map(Number);
    }
    if (userIds.length > 0) f.userIds = userIds.map(Number);
    if (minAmount != null) f.minAmount = minAmount;
    if (maxAmount != null) f.maxAmount = maxAmount;

    if (dateMode === "preset" && datePreset && datePreset !== "all_time") {
      const range = getDateRangeFromPreset(datePreset);
      f._datePreset = datePreset; // marker UI
      f.startDate = range.from.toISOString();
      f.endDate = range.to.toISOString();
    } else if (dateMode === "custom" && (fromDate || toDate)) {
      f._dateMode = "custom"; // marker UI
      f._fromDate = fromDate;
      f._toDate = toDate;
      if (fromDate) f.startDate = dateInputToIsoStart(fromDate);
      if (toDate) f.endDate = dateInputToIsoEnd(toDate);
    }

    onApply(f);
  };

  const handleReset = () => {
    setDateMode("preset");
    setDatePreset("all_time");
    setFromDate("");
    setToDate("");
    setStatus("");
    setMethod("");
    setAccountIds([]);
    setBranchIds(defaultBranchIds);
    setUserIds([]);
    setMinAmount(undefined);
    setMaxAmount(undefined);
  };

  const dateSummary =
    dateMode === "custom" && (fromDate || toDate)
      ? `${fromDate || "…"} → ${toDate || "…"}`
      : datePreset !== "all_time"
        ? DATE_PRESETS.find((p) => p.value === datePreset)?.label
        : undefined;
  const amountSummary =
    minAmount != null || maxAmount != null
      ? `${minAmount != null ? formatNumber(minAmount) : "…"} – ${
          maxAmount != null ? formatNumber(maxAmount) : "…"
        }`
      : undefined;

  const userOptions: ChipOption[] = (users ?? []).map((u) => ({
    value: String(u.id),
    label: u.name,
  }));
  const branchOptions: ChipOption[] = (branches ?? [])
    .filter((b) => b.isActive)
    .map((b) => ({ value: String(b.id), label: b.name }));

  const activeCount = [
    dateMode === "custom" ? !!(fromDate || toDate) : datePreset !== "all_time",
    !!status,
    minAmount != null || maxAmount != null,
    !!method,
    !isDefaultBranch,
    userIds.length > 0,
  ].filter(Boolean).length;

  return (
    <MobileFilterSheet
      title="Bộ lọc"
      activeCount={activeCount}
      onReset={handleReset}
      onApply={handleApply}
      onClose={onClose}>
      <FilterSection label="Thời gian" defaultOpen summary={dateSummary}>
        <DateRangeFilter
          presets={DATE_PRESETS}
          mode={dateMode}
          preset={datePreset}
          fromDate={fromDate}
          toDate={toDate}
          onChange={(next) => {
            setDateMode(next.mode);
            setDatePreset(next.preset);
            setFromDate(next.fromDate);
            setToDate(next.toDate);
          }}
        />
      </FilterSection>

      <FilterSection
        label="Trạng thái"
        summary={STATUS_OPTIONS.find((o) => o.value === status)?.label}>
        <ChipGroup
          options={STATUS_OPTIONS}
          values={status ? [status] : []}
          multiple={false}
          onChange={(v) => setStatus(v[0] || "")}
        />
      </FilterSection>

      <FilterSection label="Số tiền" summary={amountSummary}>
        <FilterNumberRange
          from={minAmount}
          to={maxAmount}
          onChange={(from, to) => {
            setMinAmount(from);
            setMaxAmount(to);
          }}
          thousandSeparator
          stacked
          debounceMs={0}
        />
        {amountRangeInvalid && (
          <p className="mt-1 text-xs text-red-600">
            Số tiền &quot;Từ&quot; đang lớn hơn &quot;Đến&quot;.
          </p>
        )}
      </FilterSection>

      <FilterSection
        label="Phương thức"
        summary={METHOD_OPTIONS.find((o) => o.value === method)?.label}>
        <div className="space-y-3">
          <ChipGroup
            options={METHOD_OPTIONS}
            values={method ? [method] : []}
            multiple={false}
            onChange={(v) => {
              setMethod(v[0] || "");
              setAccountIds([]);
            }}
          />
          {method === "transfer" && (
            <SearchableChecklist
              options={bankAccounts.map((a) => ({
                value: String(a.id),
                label: `${a.bankCode || a.bankName || ""} · ${a.accountNumber || ""}`,
              }))}
              values={accountIds}
              searchPlaceholder="Tìm tài khoản..."
              emptyText="Không có tài khoản"
              onChange={setAccountIds}
            />
          )}
        </div>
      </FilterSection>

      <FilterSection
        label="Chi nhánh"
        summary={
          branchIds.length > 0
            ? `${branchIds.length} đã chọn`
            : "Tất cả chi nhánh"
        }>
        <SearchableChecklist
          options={branchOptions}
          values={branchIds}
          searchPlaceholder="Tìm chi nhánh..."
          emptyText="Không có chi nhánh"
          onChange={setBranchIds}
        />
      </FilterSection>

      <FilterSection
        label="Người tạo"
        summary={userIds.length > 0 ? `${userIds.length} đã chọn` : undefined}>
        <SearchableChecklist
          options={userOptions}
          values={userIds}
          searchPlaceholder="Tìm người tạo..."
          emptyText="Không có nhân viên"
          onChange={setUserIds}
        />
      </FilterSection>
    </MobileFilterSheet>
  );
}

// ─── CashFlowsMobileView (main export) ───────────────────────────────────────
interface CashFlowsMobileViewProps {
  /** Bộ lọc của page — chỉ dùng `code` khi mở bằng link ?Code=. */
  filters: CashFlowQueryParams;
  onFiltersChange?: (f: CashFlowQueryParams) => void;
  onClearCode?: () => void;
}

export function CashFlowsMobileView({
  filters,
  onFiltersChange,
  onClearCode,
}: CashFlowsMobileViewProps) {
  // Filter riêng của mobile (khôi phục từ localStorage) là nguồn sự thật cho query.
  const [localFilters, setLocalFilters] = useState<MobileCashFlowFilters>(
    () => readMobileFilters(STORAGE_KEY) ?? {}
  );
  // Mở bằng link ?Code=: chỉ tìm theo mã, bỏ qua bộ lọc đã lưu và chi nhánh, vì
  // phiếu có thể thuộc chi nhánh khác. Tìm / lọc lại thì về như thường.
  const [isCodeLink, setIsCodeLink] = useState(() => !!filters.code?.length);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeTab, setActiveTab] = useState<TypeTab>("all");
  const [page, setPage] = useState(1);
  const [selectedCashFlowId, setSelectedCashFlowId] = useState<number | null>(
    null
  );
  const [showFilter, setShowFilter] = useState(false);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [createModal, setCreateModal] = useState<{
    type: "cash" | "bank";
    isReceipt: boolean;
  } | null>(null);
  const limit = 20;
  const canViewBalance = useCan("cash_flows", "view_balance");

  // Lưu lại filter mỗi khi đổi
  useEffect(() => {
    writeMobileFilters(STORAGE_KEY, localFilters);
  }, [localFilters]);

  // Debounce ô tìm 300ms; đổi từ khóa thì về trang 1
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const updateSearch = (value: string) => {
    setSearch(value);
    if (!value) setDebouncedSearch("");
    if (isCodeLink) {
      setIsCodeLink(false);
      onClearCode?.();
    }
  };

  const applyFilters = (f: MobileCashFlowFilters) => {
    setIsCodeLink(false);
    setLocalFilters(f);
    setPage(1);
    onFiltersChange?.(toApiFilters(f));
  };

  // Chưa chọn chi nhánh trong bộ lọc thì theo header (giống sidebar desktop);
  // [] = tất cả chi nhánh.
  const { selectedBranch } = useBranchStore();
  const defaultBranchIds = useMemo(
    () => (selectedBranch ? [String(selectedBranch.id)] : []),
    [selectedBranch]
  );

  const paging = {
    pageSize: limit,
    currentItem: (page - 1) * limit,
    includeSummary: canViewBalance,
    includeRelatedCodes: true,
  };
  const apiFilters = toApiFilters(localFilters);
  const listParams: CashFlowQueryParams = isCodeLink
    ? { code: filters.code, ...paging }
    : {
        ...apiFilters,
        branchIds: apiFilters.branchIds ?? defaultBranchIds.map(Number),
        ...(activeTab === "receipt"
          ? { isReceipt: true }
          : activeTab === "payment"
            ? { isReceipt: false }
            : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...paging,
      };

  const { data, isLoading } = useCashFlows(listParams);
  const cashFlows = data?.data ?? [];
  const total = data?.total ?? 0;
  const summary = data?.summary;
  const activeFilterCount = isCodeLink ? 0 : countActiveFilters(localFilters);

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* ─── Header: search + filter icon ─── */}
      <div className="bg-white px-4 pt-4 pb-0 shadow-sm flex-shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => updateSearch(e.target.value)}
              placeholder="Tìm mã phiếu, người nộp/nhận..."
              className="w-full pl-9 pr-8 py-2.5 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:bg-white transition-all"
            />
            {search && (
              <button
                onClick={() => updateSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-gray-200 text-gray-400">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            onClick={() => setShowFilter(true)}
            className={`relative p-2.5 rounded-xl transition-colors flex-shrink-0 ${
              activeFilterCount > 0
                ? "bg-brand hover:bg-brand-dark"
                : "bg-gray-100 hover:bg-gray-200"
            }`}>
            <SlidersHorizontal
              className={`w-5 h-5 ${activeFilterCount > 0 ? "text-white" : "text-gray-600"}`}
            />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[10px] text-white font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Tab loại phiếu */}
        <div className="flex gap-1 overflow-x-auto pb-0 scrollbar-hide -mx-4 px-4">
          {TYPE_TABS.map((tab) => {
            const isActive = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => {
                  setActiveTab(tab.value);
                  setPage(1);
                }}
                className={`flex-shrink-0 px-3 py-2.5 text-xs font-medium rounded-t-xl border-b-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? "border-brand text-brand bg-brand-soft"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}>
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── List ─── */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 pb-24">
        {/* Tồn đầu kỳ / tổng thu / tổng chi / tồn cuối kỳ của toàn bộ tập đã lọc */}
        {canViewBalance && summary && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <p className="text-xs text-gray-400 leading-none mb-1">
                Tồn đầu kỳ
              </p>
              <p className="text-sm font-semibold text-gray-900 tabular-nums">
                {formatCurrency(Number(summary.openingBalance || 0))}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400 leading-none mb-1">
                Tồn cuối kỳ
              </p>
              <p className="text-sm font-bold text-brand tabular-nums">
                {formatCurrency(
                  Number(summary.openingBalance || 0) +
                    Number(summary.totalReceipt || 0) -
                    Number(summary.totalPayment || 0)
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400 leading-none mb-1">
                Tổng thu
              </p>
              <p className="text-sm font-semibold text-green-600 tabular-nums">
                +{formatCurrency(Number(summary.totalReceipt || 0))}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400 leading-none mb-1">
                Tổng chi
              </p>
              <p className="text-sm font-semibold text-red-600 tabular-nums">
                -{formatCurrency(Number(summary.totalPayment || 0))}
              </p>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-brand" />
            <span className="text-sm text-gray-400">Đang tải...</span>
          </div>
        ) : cashFlows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <span className="text-gray-400 text-sm">
              Không có phiếu thu/chi nào
            </span>
          </div>
        ) : (
          <>
            {cashFlows.map((cf) => (
              <CashFlowMobileCard
                key={cf.id}
                cf={cf}
                onClick={() => setSelectedCashFlowId(cf.id)}
              />
            ))}

            <TablePagination
              page={page}
              total={total}
              limit={limit}
              unit="phiếu"
              onPageChange={setPage}
              framed={false}
              hideOnSinglePage
            />
          </>
        )}
      </div>

      {/* ─── FAB: tạo phiếu thu / chi ─── */}
      <PermissionGate resource="cash_flows" action="create">
        <button
          onClick={() => setShowCreateMenu(true)}
          aria-label="Tạo phiếu"
          className="fixed bottom-6 right-6 w-14 h-14 bg-brand rounded-full shadow-xl flex items-center justify-center hover:bg-brand-dark active:scale-95 transition-all z-40">
          <Plus className="w-7 h-7 text-white" />
        </button>
      </PermissionGate>

      {/* ─── Chọn loại phiếu cần tạo ─── */}
      {showCreateMenu && (
        <div className="fixed inset-0 z-[60] flex items-end">
          <div
            className="absolute inset-0 bg-black/40 animate-in fade-in duration-200"
            onClick={() => setShowCreateMenu(false)}
          />
          <div className="relative w-full bg-white rounded-t-3xl pb-6 animate-in slide-in-from-bottom duration-200">
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-gray-200 rounded-full" />
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100">
              <h3 className="font-semibold text-gray-900">Tạo phiếu</h3>
              <button
                onClick={() => setShowCreateMenu(false)}
                className="p-2 rounded-full hover:bg-gray-100 transition-colors text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-2 gap-2">
              {(
                [
                  { label: "Thu tiền mặt", type: "cash", isReceipt: true },
                  { label: "Thu chuyển khoản", type: "bank", isReceipt: true },
                  { label: "Chi tiền mặt", type: "cash", isReceipt: false },
                  { label: "Chi chuyển khoản", type: "bank", isReceipt: false },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => {
                    setShowCreateMenu(false);
                    setCreateModal({
                      type: opt.type,
                      isReceipt: opt.isReceipt,
                    });
                  }}
                  className={`py-3 rounded-xl text-sm font-semibold border active:scale-[0.98] transition-all ${
                    opt.isReceipt
                      ? "border-green-200 bg-green-50 text-green-700"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {createModal && (
        <CreateCashFlowModal
          isOpen
          onClose={() => setCreateModal(null)}
          type={createModal.type}
          isReceipt={createModal.isReceipt}
        />
      )}

      {/* ─── Detail (toàn màn hình) ─── */}
      {selectedCashFlowId !== null && (
        <CashFlowsMobileDetailSheet
          cashFlowId={selectedCashFlowId}
          onClose={() => setSelectedCashFlowId(null)}
        />
      )}

      {/* ─── Filter bottom sheet ─── */}
      {showFilter && (
        <CashFlowsMobileFilterSheet
          filters={localFilters}
          defaultBranchIds={defaultBranchIds}
          onApply={(f) => {
            applyFilters(f);
            setShowFilter(false);
          }}
          onClose={() => setShowFilter(false)}
        />
      )}
    </div>
  );
}
