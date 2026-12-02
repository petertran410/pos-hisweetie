"use client";

import { AlertTriangle } from "lucide-react";
import { FilterMultiSelect } from "@/components/ui/filters";

/**
 * Ô chọn nhiều nhân viên nhận tin Lark (Cấu hình duyệt của Thay đổi giá, Bảng giá SP mới),
 * kèm cảnh báo người đã lưu mà chưa liên kết Lark.
 */
export function LarkUserPicker({
  label,
  hint,
  options,
  values,
  onChange,
  members,
}: {
  label: string;
  hint: string;
  options: { value: string; label: string }[];
  values: string[];
  onChange: (values: string[]) => void;
  /** Người đã lưu trong cấu hình (biết ai chưa liên kết Lark). */
  members: { id: number; name: string; hasLark: boolean }[];
}) {
  const missingLark = members.filter(
    (m) => !m.hasLark && values.includes(String(m.id)),
  );
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      <FilterMultiSelect
        options={options}
        values={values}
        onChange={onChange}
        placeholder="Chưa chọn"
        searchPlaceholder="Tìm nhân viên..."
        multiLabel={(n) => `${n} người`}
        panelWidth={320}
      />
      <p className="mt-1 text-xs text-gray-500">{hint}</p>
      {missingLark.length > 0 && (
        <p className="mt-1 flex items-center gap-1 text-xs text-amber-700">
          <AlertTriangle className="h-3.5 w-3.5" />
          Chưa liên kết Lark (không nhận được tin):{" "}
          {missingLark.map((m) => m.name).join(", ")}
        </p>
      )}
    </div>
  );
}
