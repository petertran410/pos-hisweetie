"use client";

import { ListChecks, TrendingUp } from "lucide-react";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { useBranches } from "@/lib/hooks/useBranches";
import { useReorderSales } from "@/lib/hooks/useCustomerReorder";
import type { ReorderFilter } from "@/lib/api/customerReorder";

export type ReorderView = "list" | "metrics";

const STATUS_OPTIONS: { value: ReorderFilter; label: string; hint: string; allOnly?: boolean }[] = [
  { value: "due", label: "Cần nhắc", hint: "Có món còn ≤ 2 ngày là hết hàng, chưa nhắc, không có đơn mở" },
  { value: "reminded", label: "Đã nhắc", hint: "Đã nhắc trong lượt này, chưa đặt lại" },
  { value: "open_order", label: "Có đơn mở", hint: "Sắp hết hàng nhưng đang có đơn chưa xong — không nhắc" },
  { value: "all", label: "Tất cả", hint: "Cả 3 nhóm trên" },
  {
    value: "control",
    label: "Nhóm đối chứng",
    hint: "~20% khách cố định không nhắc để đo hiệu quả — Sale không thấy",
    allOnly: true,
  },
];

export function ReorderSidebar({
  all,
  view,
  onViewChange,
  status,
  onStatusChange,
  salePicId,
  onSalePicChange,
  branchId,
  onBranchChange,
}: {
  all: boolean;
  view: ReorderView;
  onViewChange: (v: ReorderView) => void;
  status: ReorderFilter;
  onStatusChange: (s: ReorderFilter) => void;
  salePicId: number | undefined;
  onSalePicChange: (id: number | undefined) => void;
  branchId: number | undefined;
  onBranchChange: (id: number | undefined) => void;
}) {
  const { data: branches } = useBranches();
  const { data: sales } = useReorderSales(all);

  return (
    <aside className="w-64 border m-4 rounded-xl custom-sidebar-scroll bg-white shadow-xl flex flex-col shrink-0">
      <div className="px-4 py-2 border-b sticky top-0 bg-white z-10 rounded-t-xl">
        <h2 className="text-base font-semibold text-gray-800">CSKH</h2>
      </div>

      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        <div>
          <label className="text-sm font-medium text-gray-700 mb-1.5 block">Loại báo cáo</label>
          <button
            type="button"
            className="w-full text-left px-3 py-1.5 rounded-lg text-sm bg-brand text-white font-medium shadow-sm">
            Nhắc khách đặt hàng
          </button>
        </div>

        {all && (
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">Hiển thị</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { v: "list", label: "Danh sách", Icon: ListChecks },
                  { v: "metrics", label: "Hiệu quả", Icon: TrendingUp },
                ] as const
              ).map(({ v, label, Icon }) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => onViewChange(v)}
                  aria-pressed={view === v}
                  className={`flex items-center justify-center gap-1 whitespace-nowrap px-1.5 py-1.5 rounded-lg text-sm border transition-colors ${
                    view === v
                      ? "border-brand bg-brand-soft text-brand-dark font-medium"
                      : "border-gray-200 text-gray-600 hover:border-gray-300"
                  }`}>
                  <Icon className="w-4 h-4" aria-hidden /> {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {view === "list" && (
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">Trạng thái</label>
            <div className="space-y-1">
              {STATUS_OPTIONS.filter((o) => all || !o.allOnly).map((o) => (
                <label
                  key={o.value}
                  className="flex items-center gap-2 px-1 py-1 text-sm text-gray-700 cursor-pointer">
                  <input
                    type="radio"
                    name="reorder-status"
                    checked={status === o.value}
                    onChange={() => onStatusChange(o.value)}
                    className="accent-brand"
                  />
                  {o.label}
                </label>
              ))}
            </div>
            <p className="mt-1 px-1 text-xs text-gray-500">
              {STATUS_OPTIONS.find((o) => o.value === status)?.hint}
            </p>
          </div>
        )}

        {/* Danh sách: lọc Sale ngay trên đầu bảng (cạnh nhóm khách hàng) */}
        {all && view === "metrics" && (
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">Sale phụ trách</label>
            <FilterSearchableSelect
              options={(sales ?? []).map((s) => ({
                value: String(s.id),
                label: `${s.name} (${s.customers})`,
              }))}
              value={salePicId === undefined ? "" : String(salePicId)}
              onChange={(v) => onSalePicChange(v === "" ? undefined : Number(v))}
              placeholder="Tất cả"
              searchPlaceholder="Tìm Sale..."
            />
          </div>
        )}

        {view === "list" && (
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">Chi nhánh của khách</label>
            <FilterSearchableSelect
              options={(branches || [])
                .filter((b: { isActive: boolean }) => b.isActive)
                .map((b: { id: number; name: string }) => ({ value: String(b.id), label: b.name }))}
              value={branchId === undefined ? "" : String(branchId)}
              onChange={(v) => onBranchChange(v === "" ? undefined : Number(v))}
              placeholder="Tất cả"
              searchPlaceholder="Tìm chi nhánh..."
            />
          </div>
        )}

        <p className="text-xs leading-relaxed text-gray-500">
          Danh sách lập mỗi sáng 06:30 từ hoá đơn 12 tháng. Tính riêng từng sản phẩm khách mua ít nhất 3 ngày khác nhau:
          tốc độ dùng = số lượng đã mua (trừ lần cuối) chia số ngày từ lần mua đầu tới lần cuối; lần mua cuối đủ dùng
          bao lâu thì ra ngày dự kiến hết hàng. Khách vào danh sách khi có món còn ≤ 2 ngày là hết (hoặc đã hết). Mỗi
          khách nhắc tối đa 1 lần mỗi lượt.
        </p>
      </div>
    </aside>
  );
}
