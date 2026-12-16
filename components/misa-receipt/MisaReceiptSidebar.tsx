"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Calendar,
  ChevronDown,
  ChevronRight,
  Copy,
  Landmark,
  PenLine,
  UserX,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { MiniCalendar } from "@/components/ui/MiniCalendar";
import {
  MultiStatusDropdown,
  SimpleDropdown,
  type DropdownOption,
} from "@/components/invoices/InvoicesSidebar";
import {
  PRESET_GROUPS,
  PresetPanel,
  getDateRangeFromPreset,
} from "@/components/shared/TimeRangeFilter";
import { useBankAccountMaps } from "@/lib/hooks/useMisaReceipt";
import { BankLogo } from "./BankLogo";
import type {
  ReceiptIssue,
  ReceiptSourceType,
  ReceiptSyncStatus,
} from "@/lib/api/misa-receipt";

/** Mốc bắt đầu đẩy chứng từ thu tiền sang Misa. */
export const RECEIPT_MILESTONE = "2026-12-13";

export interface ReceiptFilters {
  /** "milestone" | "custom" | giá trị preset của TimeRangeFilter (today, this_week…). */
  datePreset: string;
  from: string;
  to: string;
  source: "" | ReceiptSourceType;
  accountNumbers: string[];
  status: ReceiptSyncStatus[];
  issue: "" | ReceiptIssue;
}

export const DEFAULT_RECEIPT_FILTERS: ReceiptFilters = {
  datePreset: "milestone",
  from: RECEIPT_MILESTONE,
  to: "",
  source: "",
  accountNumbers: [],
  status: [],
  issue: "",
};

const STATUS_OPTIONS: DropdownOption[] = [
  { value: "NOT_PUSHED", label: "Chưa đẩy", color: "bg-gray-100 text-gray-600", dot: "bg-gray-400" },
  { value: "PENDING", label: "Chờ xử lý", color: "bg-yellow-100 text-yellow-700", dot: "bg-yellow-500" },
  { value: "SYNCED", label: "Đã đồng bộ", color: "bg-green-100 text-green-700", dot: "bg-green-500" },
  { value: "FAILED", label: "Thất bại", color: "bg-red-100 text-red-700", dot: "bg-red-500" },
  { value: "SKIP", label: "Đã nhập tay", color: "bg-gray-100 text-gray-600", dot: "bg-gray-300" },
];

const ISSUE_OPTIONS: {
  value: ReceiptIssue;
  label: string;
  Icon: LucideIcon;
  iconClass: string;
}[] = [
  { value: "unmatched", label: "Chưa ghép khách MISA", Icon: UserX, iconClass: "text-orange-500" },
  { value: "duplicate", label: "Có thể trùng SePay", Icon: Copy, iconClass: "text-orange-500" },
  { value: "unconfigured", label: "Tài khoản chưa cấu hình", Icon: Landmark, iconClass: "text-red-500" },
  { value: "changed", label: "Đã thay đổi sau khi đẩy", Icon: PenLine, iconClass: "text-amber-600" },
  { value: "invalid", label: "Không còn hợp lệ, còn trên MISA", Icon: XCircle, iconClass: "text-red-500" },
  { value: "blocked", label: "Bị chặn", Icon: Ban, iconClass: "text-red-500" },
];

const SOURCE_OPTIONS = [
  { value: "SEPAY", label: "Giao dịch SePay (Hoàn thành)" },
  { value: "CASH_FLOW", label: "Phiếu thu chuyển khoản nhập tay" },
];

/** Bảng chọn nhanh: thêm nhóm "Mốc đẩy"; bỏ "Toàn thời gian", quý, năm (đều trước mốc). */
const TIME_GROUPS = [
  {
    label: "Mốc đẩy",
    options: [{ label: "Từ 13/12/2026", value: "milestone" }],
  },
  ...PRESET_GROUPS.filter((g) =>
    ["Theo ngày", "Theo tuần", "Theo tháng"].includes(g.label)
  ),
];
const TIME_LABELS: Record<string, string> = Object.fromEntries(
  TIME_GROUPS.flatMap((g) => g.options.map((o) => [o.value, o.label]))
);

const toYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

const formatYmd = (d: string) => {
  const [y, m, day] = d.split("-");
  return y && m && day ? `${day}/${m}/${y}` : "dd/mm/yyyy";
};

function DateField({
  label,
  value,
  onChange,
  minDate,
}: {
  label: string;
  value: string;
  onChange: (d: string) => void;
  minDate?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <span className="block text-xs text-gray-500 mb-1">{label}</span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between px-3 py-1.5 border rounded-lg text-sm ${
          value
            ? "border-brand bg-brand-soft text-[var(--dt-text)]"
            : "border-gray-300 text-gray-400"
        }`}>
        <span>{formatYmd(value)}</span>
        <Calendar className="w-4 h-4 text-gray-400" />
      </button>
      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 w-72">
          <MiniCalendar
            value={value}
            onChange={onChange}
            onClose={() => setOpen(false)}
            minDate={minDate}
          />
        </div>
      )}
    </div>
  );
}

/** Một dòng chọn kiểu radio, giống TimeRangeFilter. */
function RadioRow({
  active,
  onClick,
  children,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`w-full flex items-center gap-2.5 px-2 py-1 rounded-lg border text-left transition-all ${
        active
          ? "border-brand bg-brand-soft"
          : "border-gray-200 hover:border-gray-300"
      }`}>
      <span
        className={`w-3 h-3 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
          active ? "border-brand" : "border-gray-300"
        }`}>
        {active && <span className="w-1 h-1 rounded-full bg-brand" />}
      </span>
      <span
        className={`text-sm text-gray-700 flex-1 ${active ? "font-medium" : ""}`}>
        {children}
      </span>
      {icon}
    </button>
  );
}

export function MisaReceiptSidebar({
  filters,
  onChange,
  className = "",
}: {
  filters: ReceiptFilters;
  onChange: (next: ReceiptFilters) => void;
  className?: string;
}) {
  const { data: bankMaps } = useBankAccountMaps();
  const accountOptions: DropdownOption[] = (bankMaps?.maps ?? [])
    .filter((m) => !m.isVpsg)
    .map((m) => ({
      value: m.accountNumber,
      label: m.accountNumber,
      title: m.bankName ?? undefined,
      icon: <BankLogo bankName={m.bankName} />,
      color: "bg-gray-100 text-gray-800 tabular-nums",
      dot: "",
    }));

  const [showIssues, setShowIssues] = useState(true);
  const [showPresets, setShowPresets] = useState(false);
  const [presetRect, setPresetRect] = useState<DOMRect | null>(null);
  const presetRowRef = useRef<HTMLDivElement>(null);

  const set = (patch: Partial<ReceiptFilters>) =>
    onChange({ ...filters, ...patch });

  const pickPreset = (preset: string) => {
    if (preset === "milestone") {
      set({ datePreset: preset, from: RECEIPT_MILESTONE, to: "" });
      return;
    }
    const range = getDateRangeFromPreset(preset);
    set({ datePreset: preset, from: toYmd(range.from), to: toYmd(range.to) });
  };

  const isCustom = filters.datePreset === "custom";
  const isDefault =
    JSON.stringify(filters) === JSON.stringify(DEFAULT_RECEIPT_FILTERS);

  return (
    <aside
      className={`md:w-64 shrink-0 border m-4 rounded-xl custom-sidebar-scroll bg-white shadow-xl flex-col ${className}`}>
      <div className="flex items-center justify-between px-4 py-2 border-b sticky top-0 bg-white z-10 rounded-t-xl">
        <h2 className="text-base font-semibold text-gray-800">Bộ lọc</h2>
        {!isDefault && (
          <button
            onClick={() => onChange(DEFAULT_RECEIPT_FILTERS)}
            className="text-sm text-brand hover:text-brand-dark font-medium">
            Mặc định
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        {/* ── Cần xử lý (giống "Cảnh báo hóa đơn") ── */}
        <div className="rounded-lg border border-gray-200 overflow-hidden">
          <button
            type="button"
            aria-expanded={showIssues}
            onClick={() => setShowIssues((v) => !v)}
            className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-2.5 text-sm transition-colors ${
              showIssues || filters.issue
                ? "bg-red-50/60"
                : "bg-white hover:bg-gray-50"
            }`}>
            <span className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle
                className={`w-4 h-4 flex-shrink-0 ${
                  filters.issue ? "text-red-500" : "text-gray-400"
                }`}
              />
              <span className="font-medium text-gray-700 whitespace-nowrap">
                Cần xử lý
              </span>
              {filters.issue && (
                <span className="shrink-0 rounded-full bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">
                  1
                </span>
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-gray-400 transition-transform ${
                showIssues ? "rotate-180" : ""
              }`}
            />
          </button>
          {showIssues && (
            <div className="border-t border-gray-100 bg-white p-2">
              {ISSUE_OPTIONS.map(({ value, label, Icon, iconClass }) => (
                <label
                  key={value}
                  className={`flex items-center gap-2 rounded-md px-2 py-2 cursor-pointer ${
                    filters.issue === value ? "bg-brand-soft" : "hover:bg-gray-50"
                  }`}>
                  <input
                    type="radio"
                    name="misa-receipt-issue"
                    checked={filters.issue === value}
                    onChange={() => set({ issue: value })}
                    onClick={() =>
                      filters.issue === value && set({ issue: "" })
                    }
                    className="h-4 w-4 accent-brand"
                  />
                  <Icon className={`h-4 w-4 shrink-0 ${iconClass}`} />
                  <span className="text-xs font-medium text-gray-700">
                    {label}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-gray-100" />

        {/* ── Thời gian (giống TimeRangeFilter) ── */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Thời gian
          </label>
          <div className="space-y-1.5">
            <div ref={presetRowRef}>
              <RadioRow
                active={!isCustom}
                onClick={() => {
                  setPresetRect(
                    presetRowRef.current?.getBoundingClientRect() ?? null
                  );
                  setShowPresets((v) => !v);
                }}
                icon={
                  <ChevronRight
                    className={`w-4 h-4 flex-shrink-0 ${
                      showPresets ? "text-brand" : "text-gray-400"
                    }`}
                  />
                }>
                {isCustom
                  ? "Chọn thời gian"
                  : (TIME_LABELS[filters.datePreset] ?? "Chọn thời gian")}
              </RadioRow>
            </div>
            <RadioRow
              active={isCustom}
              onClick={() => {
                setShowPresets(false);
                set({ datePreset: "custom" });
              }}
              icon={<Calendar className="w-4 h-4 text-gray-400 flex-shrink-0" />}>
              Tùy chỉnh
            </RadioRow>
            {isCustom && (
              <div className="space-y-2 pt-1">
                <DateField
                  label="Từ ngày"
                  value={filters.from}
                  onChange={(from) => set({ from })}
                  minDate={RECEIPT_MILESTONE}
                />
                <DateField
                  label="Đến ngày"
                  value={filters.to}
                  onChange={(to) => set({ to })}
                  minDate={filters.from || RECEIPT_MILESTONE}
                />
              </div>
            )}
          </div>
          {showPresets && (
            <PresetPanel
              groups={TIME_GROUPS}
              selected={isCustom ? "" : filters.datePreset}
              onSelect={pickPreset}
              onClose={() => setShowPresets(false)}
              anchorRect={presetRect}
              triggerRef={presetRowRef}
            />
          )}
        </div>

        <div className="border-t border-gray-100" />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Trạng thái Misa
          </label>
          <MultiStatusDropdown
            options={STATUS_OPTIONS}
            values={filters.status}
            placeholder="Tất cả"
            onChange={(v) => set({ status: v as ReceiptSyncStatus[] })}
          />
        </div>

        <div className="border-t border-gray-100" />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Nguồn
          </label>
          <SimpleDropdown
            options={SOURCE_OPTIONS}
            value={filters.source}
            placeholder="Tất cả"
            onChange={(v) => set({ source: v as "" | ReceiptSourceType })}
          />
        </div>

        <div className="border-t border-gray-100" />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Tài khoản ngân hàng
          </label>
          <MultiStatusDropdown
            options={accountOptions}
            values={filters.accountNumbers}
            placeholder="Tất cả tài khoản"
            onChange={(v) => set({ accountNumbers: v })}
          />
        </div>
      </div>
    </aside>
  );
}
