"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar } from "lucide-react";
import { MiniCalendar } from "@/components/ui/MiniCalendar";
import { useBankAccountMaps } from "@/lib/hooks/useMisaReceipt";
import type {
  ReceiptIssue,
  ReceiptSourceType,
  ReceiptSyncStatus,
} from "@/lib/api/misa-receipt";

/** Mốc bắt đầu đẩy chứng từ thu tiền sang Misa. */
export const RECEIPT_MILESTONE = "2026-12-13";

export interface ReceiptFilters {
  datePreset: "milestone" | "today" | "custom";
  from: string;
  to: string;
  source: "" | ReceiptSourceType;
  accountNumber: string;
  status: ReceiptSyncStatus[];
  issue: "" | ReceiptIssue;
}

export const DEFAULT_RECEIPT_FILTERS: ReceiptFilters = {
  datePreset: "milestone",
  from: RECEIPT_MILESTONE,
  to: "",
  source: "",
  accountNumber: "",
  status: [],
  issue: "",
};

const STATUS_OPTIONS: { value: ReceiptSyncStatus; label: string }[] = [
  { value: "NOT_PUSHED", label: "Chưa đẩy" },
  { value: "PENDING", label: "Chờ xử lý" },
  { value: "SYNCED", label: "Đã đồng bộ" },
  { value: "FAILED", label: "Thất bại" },
  { value: "SKIP", label: "Đã nhập tay" },
];

const ISSUE_OPTIONS: { value: "" | ReceiptIssue; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "unmatched", label: "Chưa ghép khách MISA" },
  { value: "duplicate", label: "Có thể trùng SePay" },
  { value: "unconfigured", label: "Tài khoản chưa cấu hình" },
  { value: "changed", label: "Đã thay đổi sau khi đẩy" },
  { value: "invalid", label: "Không còn hợp lệ, còn trên MISA" },
  { value: "blocked", label: "Bị chặn" },
];

const SOURCE_OPTIONS: { value: "" | ReceiptSourceType; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "SEPAY", label: "Giao dịch SePay (Hoàn thành)" },
  { value: "CASH_FLOW", label: "Phiếu thu chuyển khoản nhập tay" },
];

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

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-sm font-medium text-gray-700 mb-2">{title}</div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Choice({
  type,
  name,
  checked,
  onChange,
  children,
}: {
  type: "radio" | "checkbox";
  /** Nhóm radio (để phím mũi tên chạy trong nhóm). */
  name?: string;
  checked: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        className="mt-0.5 accent-brand cursor-pointer"
      />
      <span className="min-w-0 break-words">{children}</span>
    </label>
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
  const accounts = (bankMaps?.maps ?? []).filter((m) => !m.isVpsg);

  const set = (patch: Partial<ReceiptFilters>) =>
    onChange({ ...filters, ...patch });

  const setPreset = (preset: ReceiptFilters["datePreset"]) => {
    if (preset === "milestone") set({ datePreset: preset, from: RECEIPT_MILESTONE, to: "" });
    else if (preset === "today") {
      const today = toYmd(new Date());
      set({ datePreset: preset, from: today, to: today });
    } else set({ datePreset: preset });
  };

  const toggleStatus = (value: ReceiptSyncStatus) =>
    set({
      status: filters.status.includes(value)
        ? filters.status.filter((s) => s !== value)
        : [...filters.status, value],
    });

  const isDefault =
    JSON.stringify(filters) === JSON.stringify(DEFAULT_RECEIPT_FILTERS);

  return (
    <aside
      className={`md:w-64 shrink-0 border m-4 md:mr-0 rounded-xl custom-sidebar-scroll bg-white shadow-xl flex-col ${className}`}>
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

      <div className="p-4 space-y-4">
        <Section title="Thời gian">
          <Choice
            type="radio"
            name="misa-receipt-time"
            checked={filters.datePreset === "milestone"}
            onChange={() => setPreset("milestone")}>
            Từ {formatYmd(RECEIPT_MILESTONE)} (mốc đẩy)
          </Choice>
          <Choice
            type="radio"
            name="misa-receipt-time"
            checked={filters.datePreset === "today"}
            onChange={() => setPreset("today")}>
            Hôm nay
          </Choice>
          <Choice
            type="radio"
            name="misa-receipt-time"
            checked={filters.datePreset === "custom"}
            onChange={() => setPreset("custom")}>
            Tuỳ chọn…
          </Choice>
          {filters.datePreset === "custom" && (
            <div className="grid grid-cols-1 gap-2 pt-1">
              <DateField
                label="Từ ngày"
                value={filters.from}
                onChange={(from) => set({ from })}
              />
              <DateField
                label="Đến ngày"
                value={filters.to}
                onChange={(to) => set({ to })}
                minDate={filters.from || undefined}
              />
            </div>
          )}
        </Section>

        <div className="border-t border-gray-100" />

        <Section title="Nguồn">
          {SOURCE_OPTIONS.map((opt) => (
            <Choice
              key={opt.value || "all"}
              type="radio"
              name="misa-receipt-source"
              checked={filters.source === opt.value}
              onChange={() => set({ source: opt.value })}>
              {opt.label}
            </Choice>
          ))}
        </Section>

        <div className="border-t border-gray-100" />

        <Section title="Tài khoản">
          <Choice
            type="radio"
            name="misa-receipt-account"
            checked={filters.accountNumber === ""}
            onChange={() => set({ accountNumber: "" })}>
            Tất cả
          </Choice>
          {accounts.map((m) => (
            <Choice
              key={m.id}
              type="radio"
              name="misa-receipt-account"
              checked={filters.accountNumber === m.accountNumber}
              onChange={() => set({ accountNumber: m.accountNumber })}>
              {m.bankName ? `${m.bankName} · ` : ""}
              {m.accountNumber}
            </Choice>
          ))}
        </Section>

        <div className="border-t border-gray-100" />

        <Section title="Trạng thái Misa">
          {STATUS_OPTIONS.map((opt) => (
            <Choice
              key={opt.value}
              type="checkbox"
              checked={filters.status.includes(opt.value)}
              onChange={() => toggleStatus(opt.value)}>
              {opt.label}
            </Choice>
          ))}
        </Section>

        <div className="border-t border-gray-100" />

        <Section title="Cần xử lý">
          {ISSUE_OPTIONS.map((opt) => (
            <Choice
              key={opt.value || "all"}
              type="radio"
              name="misa-receipt-issue"
              checked={filters.issue === opt.value}
              onChange={() => set({ issue: opt.value })}>
              {opt.label}
            </Choice>
          ))}
        </Section>
      </div>
    </aside>
  );
}
