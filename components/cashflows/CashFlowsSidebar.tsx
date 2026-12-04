"use client";

import { useState, useEffect, useMemo } from "react";
import { useBranches } from "@/lib/hooks/useBranches";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import { useBankAccountsForPayment } from "@/lib/hooks/useBankAccounts";
import { useBranchStore } from "@/lib/store/branch";
import {
  FilterMultiSelect,
  FilterNumberRange,
  FilterSearchableSelect,
} from "@/components/ui/filters";
import {
  TimeRangeFilter,
  rangeToIso,
  type TimeRangeState,
} from "@/components/shared/TimeRangeFilter";
import type { CashFlowQueryParams } from "@/lib/types/cashflow";

// Bố cục và class theo InvoicesSidebar. Tìm người nộp/nhận nằm ở ô tìm của bảng.
interface CashFlowsSidebarProps {
  filters?: CashFlowQueryParams;
  onFiltersChange: (filters: CashFlowQueryParams) => void;
}

type PaymentBankAccount = {
  id: number;
  bankCode?: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
};

const TYPE_OPTIONS = [
  { value: "receipt", label: "Phiếu thu" },
  { value: "payment", label: "Phiếu chi" },
];

const STATUS_OPTIONS = [
  { value: "0", label: "Đã thanh toán" },
  { value: "2", label: "Đã hủy" },
];

// Theo ô "Thông tin xuất hóa đơn" của người nộp/nhận (cột cùng tên trên bảng).
const INVOICE_INFO_OPTIONS = [
  { value: "has", label: "Có thông tin" },
  { value: "none", label: "Không có thông tin" },
];

const METHOD_OPTIONS = [
  { value: "cash", label: "Tiền mặt" },
  { value: "transfer", label: "Chuyển khoản" },
];

const DEFAULT_TIME_RANGE: TimeRangeState = {
  dateMode: "preset",
  selectedPreset: "all_time",
  fromDate: "",
  toDate: "",
};

export function CashFlowsSidebar({ onFiltersChange }: CashFlowsSidebarProps) {
  const { data: branches } = useBranches();
  const { data: users } = useUsersForFilter();
  const { data: bankAccountsData } = useBankAccountsForPayment();
  const { selectedBranch } = useBranchStore();

  const branchOptions = useMemo(
    () =>
      (branches ?? [])
        .filter((b) => b.isActive)
        .map((b) => ({ value: String(b.id), label: b.name })),
    [branches]
  );
  const userOptions = useMemo(
    () => (users ?? []).map((u) => ({ value: String(u.id), label: u.name })),
    [users]
  );
  const bankAccounts: PaymentBankAccount[] = Array.isArray(bankAccountsData)
    ? bankAccountsData
    : [];

  const [selectedBranchIds, setSelectedBranchIds] = useState<number[]>(
    selectedBranch ? [selectedBranch.id] : []
  );
  const [timeRange, setTimeRange] =
    useState<TimeRangeState>(DEFAULT_TIME_RANGE);
  const [selectedType, setSelectedType] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedInvoiceInfo, setSelectedInvoiceInfo] = useState("");
  const [selectedMethod, setSelectedMethod] = useState("");
  const [selectedBankAccountIds, setSelectedBankAccountIds] = useState<
    number[]
  >([]);
  const [creatorIds, setCreatorIds] = useState<string[]>([]);
  // Khoảng số tiền; undefined = chưa nhập (bỏ trống mốc đó).
  const [minAmount, setMinAmount] = useState<number | undefined>();
  const [maxAmount, setMaxAmount] = useState<number | undefined>();
  const amountRangeInvalid =
    minAmount != null && maxAmount != null && minAmount > maxAmount;

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (selectedBranchIds.length > 0) n++;
    if (
      timeRange.selectedPreset !== "all_time" ||
      timeRange.dateMode === "custom"
    )
      n++;
    if (selectedType) n++;
    if (selectedStatus) n++;
    if (selectedInvoiceInfo) n++;
    if (selectedMethod) n++;
    if (selectedBankAccountIds.length > 0) n++;
    if (creatorIds.length > 0) n++;
    if (minAmount != null || maxAmount != null) n++;
    return n;
  }, [
    selectedBranchIds,
    timeRange,
    selectedType,
    selectedStatus,
    selectedInvoiceInfo,
    selectedMethod,
    selectedBankAccountIds,
    creatorIds,
    minAmount,
    maxAmount,
  ]);

  // Sync với chi nhánh đang chọn ở DashboardHeader: khi đổi chi nhánh, tick lại
  // chi nhánh đó (lần đầu đã init theo selectedBranch). Chỉ ghi đè khi đang ở
  // chế độ "bám theo header" (đúng 1 chi nhánh); nếu user đang lọc nhiều chi
  // nhánh (>=2) hoặc "Tất cả chi nhánh" (rỗng) thì giữ nguyên. Cập nhật ngay
  // lúc render khi chi nhánh header đổi (thay cho setState trong effect).
  const headerBranchId = selectedBranch?.id ?? null;
  const [syncedBranchId, setSyncedBranchId] = useState(headerBranchId);
  if (headerBranchId !== syncedBranchId) {
    setSyncedBranchId(headerBranchId);
    setSelectedBranchIds((prev) =>
      prev.length === 1 ? (headerBranchId ? [headerBranchId] : []) : prev
    );
  }

  // Debounce 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      const f: CashFlowQueryParams = {
        // Luôn gửi, kể cả rỗng: [] nghĩa là "Tất cả chi nhánh", khác với chưa
        // có (sidebar chưa báo bộ lọc) thì bảng tạm lọc theo chi nhánh ở header.
        branchIds: selectedBranchIds,
      };
      if (selectedType === "receipt") f.isReceipt = true;
      else if (selectedType === "payment") f.isReceipt = false;
      if (selectedStatus) f.status = parseInt(selectedStatus);
      if (selectedInvoiceInfo) f.hasInvoiceInfo = selectedInvoiceInfo === "has";
      if (selectedMethod) f.method = [selectedMethod];
      if (selectedMethod === "transfer" && selectedBankAccountIds.length > 0)
        f.accountIds = selectedBankAccountIds;
      if (creatorIds.length > 0) f.userIds = creatorIds.map(Number);
      if (minAmount != null) f.minAmount = minAmount;
      if (maxAmount != null) f.maxAmount = maxAmount;
      const timeIso = rangeToIso(timeRange);
      if (timeIso) {
        f.startDate = timeIso.from;
        f.endDate = timeIso.to;
      }
      onFiltersChange(f);
    }, 300);
    return () => clearTimeout(timer);
  }, [
    onFiltersChange,
    selectedBranchIds,
    timeRange,
    selectedType,
    selectedStatus,
    selectedInvoiceInfo,
    selectedMethod,
    selectedBankAccountIds,
    creatorIds,
    minAmount,
    maxAmount,
  ]);

  const clearAll = () => {
    setSelectedBranchIds(selectedBranch ? [selectedBranch.id] : []);
    setTimeRange(DEFAULT_TIME_RANGE);
    setSelectedType("");
    setSelectedStatus("");
    setSelectedInvoiceInfo("");
    setSelectedMethod("");
    setSelectedBankAccountIds([]);
    setCreatorIds([]);
    setMinAmount(undefined);
    setMaxAmount(undefined);
    onFiltersChange({});
  };

  return (
    <aside className="w-64 border m-4 rounded-xl custom-sidebar-scroll bg-white shadow-xl flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b sticky top-0 bg-white z-10 rounded-t-xl">
        <h2 className="text-base font-semibold text-gray-800">Bộ lọc</h2>
        {activeFilterCount > 0 && (
          <button
            onClick={clearAll}
            className="text-sm text-brand hover:text-brand-dark font-medium">
            Xóa tất cả
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        {/* ── Thời gian ── */}
        <TimeRangeFilter
          label="Thời gian"
          value={timeRange}
          onChange={setTimeRange}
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

        {/* ── Loại phiếu ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Loại phiếu
          </label>
          <FilterSearchableSelect
            options={TYPE_OPTIONS}
            value={selectedType}
            onChange={setSelectedType}
            placeholder="Tất cả"
            searchable={false}
          />
        </div>

        {/* ── Trạng thái ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Trạng thái
          </label>
          <FilterSearchableSelect
            options={STATUS_OPTIONS}
            value={selectedStatus}
            onChange={setSelectedStatus}
            placeholder="Tất cả"
            searchable={false}
          />
        </div>

        {/* ── Thông tin xuất hóa đơn của người nộp/nhận ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Thông tin xuất hóa đơn
          </label>
          <FilterSearchableSelect
            options={INVOICE_INFO_OPTIONS}
            value={selectedInvoiceInfo}
            onChange={setSelectedInvoiceInfo}
            placeholder="Tất cả"
            searchable={false}
          />
        </div>

        <div className="border-t border-gray-100" />

        {/* ── Số tiền: từ – đến (bỏ trống 1 ô = không giới hạn phía đó) ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Số tiền
          </label>
          {/* debounceMs 0: sidebar đã debounce 300ms cho mọi bộ lọc. */}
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
        </div>

        <div className="border-t border-gray-100" />

        {/* ── Phương thức ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Phương thức
          </label>
          <FilterSearchableSelect
            options={METHOD_OPTIONS}
            value={selectedMethod}
            onChange={(v) => {
              setSelectedMethod(v);
              setSelectedBankAccountIds([]);
            }}
            placeholder="Tất cả"
            searchable={false}
          />

          {/* Tài khoản ngân hàng — chỉ hiện khi chọn Chuyển khoản */}
          {selectedMethod === "transfer" && (
            <div className="mt-2 border border-gray-200 rounded-lg overflow-hidden">
              <label className="flex items-center gap-2.5 px-3 py-2 bg-gray-50 border-b border-gray-100 cursor-pointer hover:bg-gray-100 transition-colors select-none">
                <input
                  type="checkbox"
                  checked={
                    bankAccounts.length > 0 &&
                    selectedBankAccountIds.length === bankAccounts.length
                  }
                  onChange={(e) =>
                    setSelectedBankAccountIds(
                      e.target.checked ? bankAccounts.map((a) => a.id) : []
                    )
                  }
                  className="w-3.5 h-3.5 rounded accent-brand cursor-pointer flex-shrink-0"
                />
                <span className="text-xs font-medium text-gray-600">
                  Tất cả tài khoản
                </span>
              </label>
              <div className="max-h-40 overflow-y-auto">
                {bankAccounts.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-gray-400">
                    Không có tài khoản
                  </div>
                ) : (
                  bankAccounts.map((acc, idx) => (
                    <label
                      key={acc.id}
                      className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-gray-50 transition-colors select-none ${
                        idx > 0 ? "border-t border-gray-50" : ""
                      }`}>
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
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-gray-800 truncate">
                          {acc.bankCode || acc.bankName}
                        </div>
                        <div className="text-[11px] text-gray-400 truncate">
                          {acc.accountNumber}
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

        {/* ── Người tạo ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Người tạo
          </label>
          <FilterMultiSelect
            options={userOptions}
            values={creatorIds}
            placeholder="Tất cả"
            searchPlaceholder="Tìm theo tên người tạo..."
            onChange={setCreatorIds}
          />
        </div>
      </div>
    </aside>
  );
}
