"use client";

import { ClipboardCheck, Info, LayoutDashboard, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { CustomTooltip } from "@/components/ui/CustomTooltip";
import DatePickerInput from "@/components/ui/DatePickerInput";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { useKhoVanBranches, type KhoVanView } from "@/lib/hooks/useKhoVan";
import type { DeliveryModeFilter } from "@/lib/api/khoVan";

/** "all" = không lọc (chỉ dùng cho thời gian tạo phiếu). */
export type RangePreset = "all" | "today" | "7d" | "30d" | "month" | "last-month" | "custom";

const VIEWS: { value: KhoVanView; label: string; Icon: typeof Truck }[] = [
  { value: "overview", label: "Tổng quan", Icon: LayoutDashboard },
  { value: "packing", label: "Đóng hàng", Icon: ClipboardCheck },
  { value: "loading", label: "Loading", Icon: PackageCheck },
  { value: "delivery", label: "Giao hàng", Icon: Truck },
  { value: "compliance", label: "Tuân thủ quy trình", Icon: ShieldCheck },
];

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: "today", label: "Hôm nay" },
  { value: "7d", label: "7 ngày qua" },
  { value: "30d", label: "30 ngày qua" },
  { value: "month", label: "Tháng này" },
  { value: "last-month", label: "Tháng trước" },
  { value: "custom", label: "Tuỳ chọn…" },
];

const SLIP_PRESETS: { value: RangePreset; label: string }[] = [{ value: "all", label: "Không giới hạn" }, ...PRESETS];

/** Trang có lọc thời gian tạo phiếu → tên loại phiếu. */
const SLIP_LABEL: Partial<Record<KhoVanView, string>> = {
  packing: "phiếu đóng hàng",
  loading: "phiếu loading",
  delivery: "phiếu giao hàng",
};

const MODES: { value: DeliveryModeFilter; label: string }[] = [
  { value: "direct", label: "Giao tận nơi" },
  { value: "carrier", label: "Gửi chành" },
  { value: "none", label: "Chưa ghi kênh" },
];

/** Ngày hôm nay lùi `n` ngày theo giờ VN, YYYY-MM-DD. */
export const vnToday = (back = 0) =>
  new Date(Date.now() + 7 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);

/** Khoảng ngày của một lựa chọn nhanh. */
export function presetRange(p: RangePreset): { from: string; to: string } {
  const today = vnToday();
  if (p === "today") return { from: today, to: today };
  if (p === "7d") return { from: vnToday(6), to: today };
  if (p === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  if (p === "last-month") {
    const first = new Date(`${today.slice(0, 8)}01T00:00:00Z`);
    const lastPrev = new Date(first.getTime() - 86_400_000).toISOString().slice(0, 10);
    return { from: `${lastPrev.slice(0, 8)}01`, to: lastPrev };
  }
  return { from: vnToday(29), to: today };
}

const dateCls =
  "flex w-full items-center justify-between gap-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-left text-sm focus:border-brand focus:outline-none";

export function KhoVanSidebar({
  view,
  onViewChange,
  preset,
  onPresetChange,
  from,
  to,
  onRangeChange,
  branchId,
  onBranchChange,
  mode,
  onModeChange,
  slipPreset,
  onSlipPresetChange,
  slipFrom,
  slipTo,
  onSlipRangeChange,
}: {
  view: KhoVanView;
  onViewChange: (v: KhoVanView) => void;
  preset: RangePreset;
  onPresetChange: (p: RangePreset) => void;
  from: string;
  to: string;
  onRangeChange: (from: string, to: string) => void;
  branchId: number | undefined;
  onBranchChange: (id: number | undefined) => void;
  mode: DeliveryModeFilter | undefined;
  onModeChange: (m: DeliveryModeFilter | undefined) => void;
  slipPreset: RangePreset;
  onSlipPresetChange: (p: RangePreset) => void;
  slipFrom: string;
  slipTo: string;
  onSlipRangeChange: (from: string, to: string) => void;
}) {
  const { data: branches } = useKhoVanBranches();

  return (
    <aside className="w-64 border m-4 rounded-xl custom-sidebar-scroll bg-white shadow-xl flex flex-col shrink-0">
      <div className="px-4 py-2 border-b sticky top-0 bg-white z-10 rounded-t-xl">
        <h2 className="text-base font-semibold text-gray-800">Kho vận</h2>
      </div>

      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        <nav aria-label="Trang báo cáo Kho vận">
          <p className="text-sm font-medium text-gray-700 mb-1.5">Hiển thị</p>
          <div className="space-y-1">
            {VIEWS.map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => onViewChange(value)}
                aria-pressed={view === value}
                className={`flex w-full items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-sm transition-colors ${
                  view === value
                    ? "border-brand bg-brand-soft font-medium text-brand-dark"
                    : "border-gray-200 text-gray-600 hover:border-gray-300"
                }`}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden /> {label}
              </button>
            ))}
          </div>
        </nav>

        <RangeFilter
          label="Thời gian tạo hoá đơn"
          options={PRESETS}
          preset={preset}
          onPresetChange={onPresetChange}
          from={from}
          to={to}
          onRangeChange={onRangeChange}
          hint="Chọn hoá đơn theo lúc tạo (hoá đơn sửa: lúc tạo hoá đơn gốc). Tối đa 92 ngày."
        />

        {SLIP_LABEL[view] && (
          <RangeFilter
            label={`Thời gian tạo ${SLIP_LABEL[view]}`}
            options={SLIP_PRESETS}
            preset={slipPreset}
            onPresetChange={onSlipPresetChange}
            from={slipFrom}
            to={slipTo}
            onRangeChange={onSlipRangeChange}
            hint={`Chỉ tính ${SLIP_LABEL[view]} lập trong khoảng này, của các hoá đơn đã chọn ở trên.`}
          />
        )}

        <div>
          <p className="text-sm font-medium text-gray-700 mb-1.5">Chi nhánh</p>
          <FilterSearchableSelect
            options={(branches ?? []).map((b) => ({ value: String(b.id), label: b.name }))}
            value={branchId === undefined ? "" : String(branchId)}
            onChange={(v) => onBranchChange(v === "" ? undefined : Number(v))}
            placeholder="Tất cả chi nhánh được xem"
            searchable={false}
          />
        </div>

        <div>
          <p className="text-sm font-medium text-gray-700 mb-1.5">Kênh giao</p>
          <FilterSearchableSelect
            options={MODES.map((m) => ({ value: m.value, label: m.label }))}
            value={mode ?? ""}
            onChange={(v) => onModeChange(v === "" ? undefined : (v as DeliveryModeFilter))}
            placeholder="Tất cả"
            searchable={false}
          />
        </div>

        <p className="text-xs leading-relaxed text-gray-500">
          Hoá đơn → Phiếu đóng hàng (phụ kho kiểm) → Phiếu loading (1 phiếu = 1 chuyến) → Phiếu giao hàng (giao thành
          công). Thời gian tính từ lúc tạo hoá đơn; hoá đơn sửa (HDxxx.01) tính từ hoá đơn gốc đã huỷ.
        </p>
      </div>
    </aside>
  );
}

/** Chọn khoảng ngày: lựa chọn nhanh + Tuỳ chọn (2 ô ngày). */
function RangeFilter({
  label,
  options,
  preset,
  onPresetChange,
  from,
  to,
  onRangeChange,
  hint,
}: {
  label: string;
  options: { value: RangePreset; label: string }[];
  preset: RangePreset;
  onPresetChange: (p: RangePreset) => void;
  from: string;
  to: string;
  onRangeChange: (from: string, to: string) => void;
  hint: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1">
        <p className="text-sm font-medium text-gray-700">{label}</p>
        <CustomTooltip content={<span className="block max-w-60 whitespace-normal leading-snug">{hint}</span>}>
          <button
            type="button"
            aria-label={`Giải thích: ${hint}`}
            className="grid h-6 w-6 place-items-center rounded-full text-gray-400 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            <Info className="h-3.5 w-3.5" aria-hidden />
          </button>
        </CustomTooltip>
      </div>
      <FilterSearchableSelect
        options={options}
        value={preset}
        onChange={(v) => onPresetChange((v || options[0].value) as RangePreset)}
        searchable={false}
        allowDeselect={false}
        showClearOption={false}
      />
      {preset === "custom" && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          {/* Lịch của POS (không dùng ô ngày mặc định của trình duyệt — có nơi mở ra không đóng được) */}
          <div className="text-xs text-gray-600">
            Từ
            <DatePickerInput
              value={from}
              maxDate={to}
              onChange={(v) => v && onRangeChange(v, to)}
              placeholder="Từ ngày"
              className={`${dateCls} mt-0.5`}
            />
          </div>
          <div className="text-xs text-gray-600">
            Đến
            <DatePickerInput
              value={to}
              minDate={from}
              maxDate={vnToday()}
              onChange={(v) => v && onRangeChange(from, v)}
              placeholder="Đến ngày"
              className={`${dateCls} mt-0.5`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
