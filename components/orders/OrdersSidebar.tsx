// components/orders/OrdersSidebar.tsx
"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useBranches } from "@/lib/hooks/useBranches";
import { useCustomerGroups } from "@/lib/hooks/useCustomerGroups";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import { useSaleChannels } from "@/lib/hooks/useSaleChannels";
import {
  ChevronDown,
  X,
  Check,
  AlertTriangle,
  Truck,
  Snowflake,
} from "lucide-react";
import { useBankAccountsForPayment } from "@/lib/hooks/useBankAccounts";
import { useBranchStore } from "@/lib/store/branch";
import { FilterMultiSelect } from "@/components/ui/filters";
import {
  TimeRangeFilter,
  rangeToIso,
  type TimeRangeState,
} from "@/components/shared/TimeRangeFilter";

interface OrdersSidebarProps {
  filters: any;
  onFiltersChange: (filters: any) => void;
}

const STATUS_OPTIONS = [
  {
    value: "pending",
    label: "Phiếu tạm",
    color: "bg-yellow-100 text-yellow-700",
    dot: "bg-yellow-400",
  },
  {
    value: "confirmed",
    label: "Đã xác nhận",
    color: "bg-teal-100 text-teal-700",
    dot: "bg-teal-500",
  },
  {
    value: "partially_invoiced",
    label: "Ra 1 phần HĐ",
    color: "bg-teal-100 text-teal-600",
    dot: "bg-teal-300",
  },
  {
    value: "completed",
    label: "Hoàn thành",
    color: "bg-green-100 text-green-700",
    dot: "bg-green-500",
  },
  {
    value: "cancelled",
    label: "Đã hủy",
    color: "bg-red-100 text-red-700",
    dot: "bg-red-400",
  },
];

const PAYMENT_STATUS_OPTIONS = [
  {
    value: "unpaid",
    label: "Chưa thanh toán",
    color: "bg-gray-100 text-gray-600",
    dot: "bg-gray-400",
  },
  {
    value: "partial",
    label: "Thanh toán 1 phần",
    color: "bg-orange-100 text-orange-700",
    dot: "bg-orange-400",
  },
  {
    value: "paid",
    label: "Đã thanh toán",
    color: "bg-green-100 text-green-700",
    dot: "bg-green-500",
  },
];

const DEFAULT_TIME_RANGE: TimeRangeState = {
  dateMode: "preset",
  selectedPreset: "all_time",
  fromDate: "",
  toDate: "",
};

const isTimeRangeActive = (range: TimeRangeState) =>
  range.selectedPreset !== "all_time" || range.dateMode === "custom";

// ── Reusable custom dropdown ──────────────────────────────────────────────────
interface DropdownOption {
  value: string;
  label: string;
  color: string;
  dot: string;
}

function StatusDropdown({
  options,
  value,
  placeholder,
  onChange,
}: {
  options: DropdownOption[];
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className="relative">
      {/* Đổi <button> → <div> để tránh nested button (X clear button bên trong) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => e.key === "Enter" && setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 border rounded-lg px-2 py-1 text-sm cursor-pointer transition-colors select-none ${
          open
            ? "border-brand ring-2 ring-brand-soft"
            : "hover:border-gray-400"
        } bg-white`}>
        <div className="flex items-center gap-2 min-w-0">
          {selected ? (
            <>
              <span
                className={`w-2 h-2 rounded-full flex-shrink-0 ${selected.dot}`}
              />
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full truncate ${selected.color}`}>
                {selected.label}
              </span>
            </>
          ) : (
            <span className="text-gray-400 text-sm">{placeholder}</span>
          )}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {selected && (
            // Đây là button thật duy nhất — không còn lồng trong button nữa
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="text-gray-300 hover:text-gray-500 p-0.5 rounded">
              <X className="w-3 h-3" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </div>
      </div>

      {open && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
          {options.map((opt, idx) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(value === opt.value ? "" : opt.value);
                setOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm text-left transition-colors ${
                value === opt.value ? "bg-brand-soft" : "hover:bg-gray-50"
              } ${idx > 0 ? "border-t border-gray-50" : ""}`}>
              <span
                className={`w-2 h-2 rounded-full flex-shrink-0 ${opt.dot}`}
              />
              <span
                className={`flex-1 text-xs font-medium px-2 py-0.5 rounded-full ${opt.color}`}>
                {opt.label}
              </span>
              {value === opt.value && (
                <Check className="w-3.5 h-3.5 text-brand flex-shrink-0" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MultiStatusDropdown({
  options,
  values,
  placeholder,
  onChange,
}: {
  options: DropdownOption[];
  values: string[];
  placeholder: string;
  onChange: (v: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectedOptions = options.filter((o) => values.includes(o.value));

  return (
    <div ref={ref} className="relative">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => e.key === "Enter" && setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 border rounded-lg px-2 py-1 text-sm cursor-pointer transition-colors select-none ${
          open
            ? "border-brand ring-2 ring-brand-soft"
            : "hover:border-gray-400"
        } bg-white`}>
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          {selectedOptions.length > 0 ? (
            selectedOptions.map((s) => (
              <span
                key={s.value}
                className={`text-xs font-medium px-2 py-0.5 rounded-full truncate ${s.color}`}>
                {s.label}
              </span>
            ))
          ) : (
            <span className="text-gray-400 text-sm">{placeholder}</span>
          )}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {selectedOptions.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange([]);
              }}
              className="text-gray-300 hover:text-gray-500 p-0.5 rounded">
              <X className="w-3 h-3" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </div>
      </div>

      {open && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
          {options.map((opt, idx) => {
            const isSelected = values.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(
                    isSelected
                      ? values.filter((v) => v !== opt.value)
                      : [...values, opt.value]
                  );
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm text-left transition-colors ${
                  isSelected ? "bg-brand-soft" : "hover:bg-gray-50"
                } ${idx > 0 ? "border-t border-gray-50" : ""}`}>
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${opt.dot}`}
                />
                <span
                  className={`flex-1 text-xs font-medium px-2 py-0.5 rounded-full ${opt.color}`}>
                  {opt.label}
                </span>
                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-brand flex-shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface SimpleOption {
  value: string;
  label: string;
}

function SimpleDropdown({
  options,
  value,
  placeholder,
  onChange,
}: {
  options: SimpleOption[];
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className="relative">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => e.key === "Enter" && setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 border rounded-lg px-2 py-1 text-sm cursor-pointer transition-colors select-none ${
          open
            ? "border-brand ring-2 ring-brand-soft"
            : "hover:border-gray-400"
        } bg-white`}>
        <span className={selected ? "text-gray-800 truncate" : "text-gray-400"}>
          {selected ? selected.label : placeholder}
        </span>
        <div className="flex items-center gap-1 flex-shrink-0">
          {selected && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="text-gray-300 hover:text-gray-500 p-0.5 rounded">
              <X className="w-3 h-3" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </div>
      </div>

      {open && options.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden max-h-52 overflow-y-auto">
          {options.map((opt, idx) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value === value ? "" : opt.value);
                setOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm text-left transition-colors ${
                opt.value === value
                  ? "bg-brand-soft text-brand-dark font-medium"
                  : "hover:bg-gray-50 text-gray-700"
              } ${idx > 0 ? "border-t border-gray-50" : ""}`}>
              {opt.label}
              {opt.value === value && (
                <Check className="w-3.5 h-3.5 text-brand flex-shrink-0" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main ────────────────────────────────────────────────────────────────────
export function OrdersSidebar({ onFiltersChange }: OrdersSidebarProps) {
  const { data: branches } = useBranches();
  const activeBranches = useMemo(
    () => (branches ?? []).filter((b: any) => b.isActive),
    [branches]
  );
  const branchOptions = useMemo(
    () => activeBranches.map((b: any) => ({ value: String(b.id), label: b.name })),
    [activeBranches]
  );
  const { data: users } = useUsersForFilter();
  const { data: customerGroups } = useCustomerGroups();
  const { data: saleChannels } = useSaleChannels();
  const { data: bankAccounts } = useBankAccountsForPayment();
  const { selectedBranch } = useBranchStore();

  // Restore filter state từ localStorage
  const STORAGE_KEY = "orders-sidebar-filters";
  const getSavedFilters = () => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const saved = useRef(getSavedFilters());

  const [paymentMethod, setPaymentMethod] = useState<"" | "cash" | "transfer">(
    saved.current?.paymentMethod || ""
  );
  const [selectedBankAccountIds, setSelectedBankAccountIds] = useState<
    number[]
  >(saved.current?.selectedBankAccountIds || []);
  const [selectedBranchIds, setSelectedBranchIds] = useState<number[]>(() => {
    const savedIds = saved.current?.selectedBranchIds;
    if (Array.isArray(savedIds)) {
      // Giữ nguyên filter nhiều chi nhánh (>=2) user đã chủ động chọn.
      if (savedIds.length >= 2) return savedIds;
      // Giữ nguyên lựa chọn "Tất cả chi nhánh" (mảng rỗng) user đã chủ động chọn.
      if (savedIds.length === 0) return [];
    }
    // Còn lại (1 chi nhánh hoặc chưa có gì): bám theo chi nhánh đang chọn ở
    // DashboardHeader. Quan trọng vì khi đổi chi nhánh ở header, guard
    // unmount→mount lại sidebar, nên không thể dựa vào localStorage cũ.
    if (selectedBranch) return [selectedBranch.id];
    return Array.isArray(savedIds) ? savedIds : [];
  });
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>(
    saved.current?.selectedStatuses || []
  );
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState(
    saved.current?.selectedPaymentStatus || ""
  );
  // Thời gian mua hàng (orderDate)
  const [orderRange, setOrderRange] = useState<TimeRangeState>(() => ({
    ...DEFAULT_TIME_RANGE,
    ...saved.current?.orderRange,
  }));
  // Thời gian tạo (createdAt). Khôi phục từ key mới `createdRange`, fallback sang
  // các key cũ (dateMode/selectedPreset/fromDate/toDate) đã lưu trước đây.
  const [createdRange, setCreatedRange] = useState<TimeRangeState>(() => ({
    dateMode:
      saved.current?.createdRange?.dateMode ??
      saved.current?.dateMode ??
      "preset",
    selectedPreset:
      saved.current?.createdRange?.selectedPreset ??
      saved.current?.selectedPreset ??
      "all_time",
    fromDate:
      saved.current?.createdRange?.fromDate ?? saved.current?.fromDate ?? "",
    toDate: saved.current?.createdRange?.toDate ?? saved.current?.toDate ?? "",
  }));
  const [customerGroupIds, setCustomerGroupIds] = useState<string[]>(
    saved.current?.customerGroupIds || []
  );
  const [creatorIds, setCreatorIds] = useState<string[]>(
    saved.current?.creatorIds || []
  );
  const [soldByIds, setSoldByIds] = useState<string[]>(
    saved.current?.soldByIds || []
  );
  const [saleChannelId, setSaleChannelId] = useState(
    saved.current?.saleChannelId || ""
  );
  // Nhóm "Cảnh báo đơn hàng": chọn nhiều ô → đơn thỏa ít nhất 1 ô (OR, backend)
  const [priceWarning, setPriceWarning] = useState<boolean>(
    () => saved.current?.priceWarning ?? false
  );
  const [hasShippingFee, setHasShippingFee] = useState<boolean>(
    () => saved.current?.hasShippingFee ?? false
  );
  const [hasColdItems, setHasColdItems] = useState<boolean>(
    () => saved.current?.hasColdItems ?? false
  );
  const [showWarningFilters, setShowWarningFilters] = useState(false);
  const warningFiltersRef = useRef<HTMLDivElement>(null);

  // Persist filter state vào localStorage khi thay đổi
  useEffect(() => {
    const state = {
      selectedBranchIds,
      selectedStatuses,
      selectedPaymentStatus,
      orderRange,
      createdRange,
      customerGroupIds,
      creatorIds,
      soldByIds,
      saleChannelId,
      paymentMethod,
      selectedBankAccountIds,
      priceWarning,
      hasShippingFee,
      hasColdItems,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [
    selectedBranchIds,
    selectedStatuses,
    selectedPaymentStatus,
    orderRange,
    createdRange,
    customerGroupIds,
    creatorIds,
    soldByIds,
    saleChannelId,
    paymentMethod,
    selectedBankAccountIds,
    priceWarning,
    hasShippingFee,
    hasColdItems,
  ]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (selectedBranchIds.length > 0) n++;
    if (selectedStatuses.length > 0) n++;
    if (selectedPaymentStatus) n++;
    if (isTimeRangeActive(orderRange)) n++;
    if (isTimeRangeActive(createdRange)) n++;
    if (customerGroupIds.length > 0) n++;
    if (creatorIds.length > 0) n++;
    if (soldByIds.length > 0) n++;
    if (saleChannelId) n++;
    if (paymentMethod) n++;
    if (priceWarning) n++;
    if (hasShippingFee) n++;
    if (hasColdItems) n++;
    return n;
  }, [
    selectedBranchIds,
    selectedStatuses,
    selectedPaymentStatus,
    orderRange,
    createdRange,
    customerGroupIds,
    creatorIds,
    soldByIds,
    saleChannelId,
    paymentMethod,
    priceWarning,
    hasShippingFee,
    hasColdItems,
  ]);

  const warningFilterCount =
    (priceWarning ? 1 : 0) + (hasShippingFee ? 1 : 0) + (hasColdItems ? 1 : 0);

  useEffect(() => {
    if (!showWarningFilters) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        warningFiltersRef.current &&
        !warningFiltersRef.current.contains(event.target as Node)
      ) {
        setShowWarningFilters(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showWarningFilters]);

  // Debounce 300ms qua cleanup pattern
  useEffect(() => {
    const timer = setTimeout(() => {
      const f: any = {};
      // Luôn gửi, kể cả rỗng: [] nghĩa là "Tất cả chi nhánh", khác với chưa có
      // (sidebar chưa báo bộ lọc) thì bảng tạm lọc theo chi nhánh ở header.
      f.branchIds = selectedBranchIds;
      if (selectedStatuses.length > 0) f.statuses = selectedStatuses;
      if (selectedPaymentStatus) f.paymentStatus = selectedPaymentStatus;
      if (creatorIds.length > 0) f.createdByIds = creatorIds.map(Number);
      if (soldByIds.length > 0) f.soldByIds = soldByIds.map(Number);
      if (saleChannelId) f.saleChannelId = parseInt(saleChannelId);
      // Thời gian mua hàng → orderDate
      const orderIso = rangeToIso(orderRange);
      if (orderIso) {
        f.fromDate = orderIso.from;
        f.toDate = orderIso.to;
      }
      // Thời gian tạo → createdAt
      const createdIso = rangeToIso(createdRange);
      if (createdIso) {
        f.fromCreatedDate = createdIso.from;
        f.toCreatedDate = createdIso.to;
      }
      if (customerGroupIds.length > 0)
        f.customerGroupIds = customerGroupIds.map(Number);
      if (paymentMethod) f.paymentMethod = paymentMethod;
      if (paymentMethod === "transfer" && selectedBankAccountIds.length > 0)
        f.bankAccountIds = selectedBankAccountIds;
      if (priceWarning) f.priceWarning = true;
      if (hasShippingFee) f.hasShippingFee = true;
      if (hasColdItems) f.hasColdItems = true;

      onFiltersChange(f);
    }, 300);
    return () => clearTimeout(timer);
  }, [
    selectedBranchIds,
    selectedStatuses,
    selectedPaymentStatus,
    orderRange,
    createdRange,
    customerGroupIds,
    creatorIds,
    soldByIds,
    saleChannelId,
    paymentMethod,
    selectedBankAccountIds,
    priceWarning,
    hasShippingFee,
    hasColdItems,
  ]);

  const clearAll = () => {
    setSelectedBranchIds(selectedBranch ? [selectedBranch.id] : []);
    setSelectedStatuses([]);
    setSelectedPaymentStatus("");
    setOrderRange(DEFAULT_TIME_RANGE);
    setCreatedRange(DEFAULT_TIME_RANGE);
    setCustomerGroupIds([]);
    setCreatorIds([]);
    setSoldByIds([]);
    setSaleChannelId("");
    onFiltersChange({});
    setPaymentMethod("");
    setSelectedBankAccountIds([]);
    setPriceWarning(false);
    setHasShippingFee(false);
    setHasColdItems(false);
    localStorage.removeItem(STORAGE_KEY);
  };

  // Sync với chi nhánh đang chọn ở DashboardHeader: khi đổi chi nhánh, tick lại chi nhánh đó.
  // - Skip lần mount đầu tiên (hydrate) để không ghi đè localStorage đã restore.
  // - Chỉ ghi đè khi sidebar đang ở chế độ "bám theo header" (đúng 1 chi nhánh).
  //   Nếu user đang lọc nhiều chi nhánh (>=2) hoặc "Tất cả chi nhánh" (rỗng) thì
  //   giữ nguyên, không ghi đè bằng chi nhánh mới chọn trên header.
  const isFirstRenderRef = useRef(true);
  const lastSyncedBranchIdRef = useRef<number | null>(
    selectedBranch?.id ?? null
  );
  useEffect(() => {
    const currentBranchId = selectedBranch?.id ?? null;
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      lastSyncedBranchIdRef.current = currentBranchId;
      return;
    }
    if (currentBranchId !== lastSyncedBranchIdRef.current) {
      lastSyncedBranchIdRef.current = currentBranchId;
      setSelectedBranchIds((prev) =>
        prev.length === 1 ? (currentBranchId ? [currentBranchId] : []) : prev
      );
    }
  }, [selectedBranch?.id]);

  return (
    <aside className="w-64 border m-4 rounded-xl custom-sidebar-scroll bg-white shadow-xl flex flex-col">
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 py-2 border-b sticky top-0 bg-white z-10 rounded-t-xl">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-gray-800">Bộ lọc</h2>
        </div>
        {activeFilterCount > 0 && (
          <button
            onClick={clearAll}
            className="text-sm text-brand hover:text-brand-dark font-medium">
            Xóa tất cả
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        {/* ── Nhóm cảnh báo đơn hàng ── */}
        <div
          ref={warningFiltersRef}
          className="rounded-lg border border-gray-200 overflow-hidden">
          <button
            type="button"
            aria-expanded={showWarningFilters}
            onClick={() => setShowWarningFilters((current) => !current)}
            className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-2.5 text-sm transition-colors ${
              showWarningFilters || warningFilterCount > 0
                ? "bg-red-50/60"
                : "bg-white hover:bg-gray-50"
            }`}>
            <span className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle
                className={`w-4 h-4 flex-shrink-0 ${
                  warningFilterCount > 0 ? "text-red-500" : "text-gray-400"
                }`}
              />
              <span className="font-medium text-gray-700 whitespace-nowrap">
                Cảnh báo đơn hàng
              </span>
              {warningFilterCount > 0 && (
                <span className="shrink-0 rounded-full bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">
                  {warningFilterCount}
                </span>
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-gray-400 transition-transform ${
                showWarningFilters ? "rotate-180" : ""
              }`}
            />
          </button>

          {showWarningFilters && (
            <div className="border-t border-gray-100 bg-white p-2">
                  <label className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={priceWarning}
                      onChange={(event) =>
                        setPriceWarning(event.target.checked)
                      }
                      className="h-4 w-4 rounded border-gray-300 accent-brand"
                    />
                    <AlertTriangle className="h-4 w-4 shrink-0 text-yellow-500" />
                    <span className="text-xs font-medium text-gray-700">
                      Chỉ ĐH lệch giá bán với bảng giá
                    </span>
                  </label>
                  <label className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasShippingFee}
                      onChange={(event) =>
                        setHasShippingFee(event.target.checked)
                      }
                      className="h-4 w-4 rounded border-gray-300 accent-brand"
                    />
                    <Truck className="h-4 w-4 shrink-0 text-red-500" />
                    <span className="text-xs font-medium text-gray-700">
                      Chỉ ĐH có phí ship
                    </span>
                  </label>
                  <label className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasColdItems}
                      onChange={(event) =>
                        setHasColdItems(event.target.checked)
                      }
                      className="h-4 w-4 rounded border-gray-300 accent-brand"
                    />
                    <Snowflake className="h-4 w-4 shrink-0 text-red-500" />
                    <span className="text-xs font-medium text-gray-700">
                      Chỉ ĐH hàng lạnh
                    </span>
                  </label>
            </div>
          )}
        </div>
        <div className="border-t border-gray-100" />

        {/* ── Thời gian ── */}
        <TimeRangeFilter
          label="Thời gian mua hàng"
          value={orderRange}
          onChange={setOrderRange}
        />
        <div className="border-t border-gray-100" />
        <TimeRangeFilter
          label="Thời gian tạo"
          value={createdRange}
          onChange={setCreatedRange}
        />

        <div className="border-t border-gray-100" />

        {/* ── Chi nhánh ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Chi nhánh
          </label>
          <FilterMultiSelect
            options={branchOptions}
            values={selectedBranchIds.map(String)}
            onChange={(vals) => setSelectedBranchIds(vals.map(Number))}
            placeholder="Tất cả chi nhánh"
            searchPlaceholder="Tìm chi nhánh..."
            multiLabel={(n) => `${n} chi nhánh`}
          />
        </div>

        <div className="border-t border-gray-100" />

        {/* ── Trạng thái đơn hàng ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Trạng thái đơn hàng
          </label>
          <MultiStatusDropdown
            options={STATUS_OPTIONS}
            values={selectedStatuses}
            placeholder="Chọn trạng thái"
            onChange={setSelectedStatuses}
          />
        </div>

        {/* ── Trạng thái thanh toán ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Trạng thái thanh toán
          </label>
          <StatusDropdown
            options={PAYMENT_STATUS_OPTIONS}
            value={selectedPaymentStatus}
            placeholder="Chọn trạng thái TT"
            onChange={setSelectedPaymentStatus}
          />
        </div>

        <div className="border-t border-gray-100" />

        {/* ── Phương thức thanh toán ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Phương thức thanh toán
          </label>

          <SimpleDropdown
            options={[
              { value: "cash", label: "Tiền mặt" },
              { value: "transfer", label: "Ngân hàng" },
            ]}
            value={paymentMethod}
            placeholder="Tất cả"
            onChange={(v) => {
              setPaymentMethod(v as "" | "cash" | "transfer");
              setSelectedBankAccountIds([]);
            }}
          />

          {/* Bank account multi-select — chỉ hiện khi chọn Ngân hàng */}
          {paymentMethod === "transfer" && (
            <div className="mt-2 border border-gray-200 rounded-lg overflow-hidden">
              {/* Chọn tất cả */}
              <label className="flex items-center gap-2.5 px-3 py-2 bg-gray-50 border-b border-gray-100 cursor-pointer hover:bg-gray-100 transition-colors select-none">
                <input
                  type="checkbox"
                  checked={
                    Array.isArray(bankAccounts) &&
                    bankAccounts.length > 0 &&
                    selectedBankAccountIds.length === bankAccounts.length
                  }
                  onChange={(e) => {
                    if (!Array.isArray(bankAccounts)) return;
                    setSelectedBankAccountIds(
                      e.target.checked ? bankAccounts.map((a: any) => a.id) : []
                    );
                  }}
                        className="w-3.5 h-3.5 rounded accent-brand cursor-pointer flex-shrink-0"
                />
                <span className="text-xs font-medium text-gray-600">
                  Tất cả tài khoản
                </span>
              </label>

              {/* Danh sách tài khoản */}
              <div className="max-h-40 overflow-y-auto">
                {!Array.isArray(bankAccounts) || bankAccounts.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-gray-400 text-center">
                    Không có tài khoản
                  </div>
                ) : (
                  bankAccounts.map((acc: any) => (
                    <label
                      key={acc.id}
                      className="flex items-center gap-2.5 px-3 py-2 border-t border-gray-50 cursor-pointer hover:bg-brand-soft transition-colors select-none">
                      <input
                        type="checkbox"
                        checked={selectedBankAccountIds.includes(acc.id)}
                        onChange={(e) =>
                          setSelectedBankAccountIds((prev) =>
                            e.target.checked
                              ? [...prev, acc.id]
                              : prev.filter((id) => id !== acc.id)
                          )
                        }
                  className="w-3.5 h-3.5 rounded accent-brand cursor-pointer flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-gray-700 truncate">
                          {acc.bankCode} · {acc.accountNumber}
                        </div>
                        <div className="text-[10px] text-gray-400 truncate">
                          {acc.accountHolder}
                        </div>
                      </div>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-gray-100" />

        {/* ── Nhóm khách hàng ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Nhóm khách hàng
          </label>
          <FilterMultiSelect
            options={
              customerGroups?.data?.map((g) => ({
                value: String(g.id),
                label: g.name,
              })) ?? []
            }
            values={customerGroupIds}
            placeholder="Tất cả"
            searchPlaceholder="Tìm theo tên nhóm..."
            onChange={setCustomerGroupIds}
          />
        </div>

        <div className="border-t border-gray-100" />

        {/* ── Người tạo ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Người tạo
          </label>
          <FilterMultiSelect
            options={
              users?.map((u: any) => ({
                value: String(u.id),
                label: u.name,
              })) ?? []
            }
            values={creatorIds}
            placeholder="Tất cả"
            searchPlaceholder="Tìm theo tên người tạo..."
            onChange={setCreatorIds}
          />
        </div>

        {/* ── Người bán ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Người bán
          </label>
          <FilterMultiSelect
            options={
              users?.map((u: any) => ({
                value: String(u.id),
                label: u.name,
              })) ?? []
            }
            values={soldByIds}
            placeholder="Tất cả"
            searchPlaceholder="Tìm theo tên người bán..."
            onChange={setSoldByIds}
          />
        </div>

        {/* ── Kênh bán ── */}
        {/* <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Kênh bán hàng
          </label>
          <SimpleDropdown
            options={
              saleChannels?.map((sc) => ({
                value: String(sc.id),
                label: sc.name,
              })) ?? []
            }
            value={saleChannelId}
            placeholder="Tất cả kênh"
            onChange={setSaleChannelId}
          />
        </div> */}
      </div>
    </aside>
  );
}
