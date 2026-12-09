"use client";

import type { ReactNode } from "react";
import { NumericInput } from "@/components/ui/NumericInput";
import { formatMonthYear } from "@/components/ui/DatePickerInput";
import { formatNumber } from "@/lib/utils";

const fmt = (value: number) => formatNumber(value, "en-US", { max: 2 });

/**
 * Ô số lượng của MỘT loại hàng (bục rách / hàng KM / cận date) trên dòng
 * phiếu chuyển kho / xuất hủy. Phần theo loại nằm trong SL của dòng, phần còn
 * lại là hàng thường.
 * - `limit`: tồn loại này ở kho (bên chuyển, `limitLabel="còn"`) hoặc SL đã
 *   chuyển (bên nhận, `limitLabel="chuyển"`). Kho không có loại này và ô đang
 *   0 → chỉ hiện "—", không cho nhập.
 * - `warnOverLimit`: nhập vượt tồn → viền đỏ + "chỉ còn N" (backend vẫn chặn).
 * - `children` (lô NSX) hiện bên phải ô nhập.
 */
export function ConditionQtyCell({
  value,
  editable,
  onChange,
  limit,
  limitLabel,
  warnOverLimit = false,
  children,
}: {
  value: number;
  editable: boolean;
  onChange: (value: number) => void;
  limit: number;
  limitLabel: string;
  warnOverLimit?: boolean;
  children?: ReactNode;
}) {
  const canInput = editable && (limit > 0 || value > 0);
  const over = warnOverLimit && value > limit;

  // Ô nhập phải thẳng hàng với ô "Hàng thường" cùng dòng: dòng "còn N" treo
  // tuyệt đối dưới ô (không làm cao ô — td cần py-5 để có chỗ), lô NSX
  // (children) nằm BÊN PHẢI ô nhập.
  return (
    <div className="flex items-center justify-center gap-1.5">
      {canInput ? (
        <div className="relative">
          <NumericInput
            value={value}
            onValueChange={(next) => onChange(Math.max(0, next))}
            formatWhileTyping
            maxFractionDigits={2}
            className={`w-16 border rounded-lg px-2 py-1 text-center text-sm ${
              over ? "border-red-400 text-red-600" : ""
            }`}
          />
          <span
            className={`absolute left-1/2 -translate-x-1/2 top-full mt-0.5 text-[11px] leading-4 whitespace-nowrap ${
              over ? "text-red-500" : "text-gray-400"
            }`}>
            {over ? `chỉ còn ${fmt(limit)}` : `${limitLabel} ${fmt(limit)}`}
          </span>
        </div>
      ) : (
        <span
          className={
            value > 0 ? "text-sm font-medium text-gray-900" : "text-gray-300"
          }>
          {value > 0 ? fmt(value) : "—"}
        </span>
      )}
      {children}
    </div>
  );
}

/** Lô NSX của phần cận date khi chỉ xem (không đổi lô được). */
export function NearExpiryLotLabel({ value }: { value?: string | null }) {
  if (value === undefined) return null;
  return (
    <span className="text-[11px] text-amber-700 whitespace-nowrap">
      {value ? `NSX ${formatMonthYear(value)}` : "Chưa xác định NSX"}
    </span>
  );
}
