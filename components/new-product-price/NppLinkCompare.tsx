"use client";

import { AlertTriangle } from "lucide-react";
import { fmtMoney } from "@/lib/new-product-price/constants";
import { formatNumber } from "@/lib/utils";
import type { NppLinkField } from "@/lib/types/new-product-price";

const GROUP_LABEL: Record<NppLinkField["group"], string> = {
  info: "Thông tin hàng hóa",
  cost: "Giá vốn",
  price: "Giá bán",
};
const GROUPS = Object.keys(GROUP_LABEL) as NppLinkField["group"][];

export function fmtLinkValue(
  v: NppLinkField["current"],
  format: NppLinkField["format"],
): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Có" : "Không";
  if (typeof v === "string") return v;
  return format === "money" ? fmtMoney(v) : formatNumber(v);
}

/** Bảng so sánh sản phẩm đang có → theo phiếu; tick mục nào thì ghi đè mục đó. */
export function NppLinkCompare({
  fields,
  isOn,
  onToggle,
  onToggleAll,
}: {
  fields: NppLinkField[];
  isOn: (f: NppLinkField) => boolean;
  onToggle: (key: string, on: boolean) => void;
  onToggleAll: (on: boolean) => void;
}) {
  if (!fields.length) {
    return (
      <p className="text-gray-500">
        Sản phẩm đã giống hết phiếu, không có mục nào cần cập nhật.
      </p>
    );
  }
  const allOn = fields.every(isOn);
  const th =
    "px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wide";
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="w-10 px-3 py-2">
              <input
                type="checkbox"
                aria-label="Chọn tất cả"
                checked={allOn}
                onChange={(e) => onToggleAll(e.target.checked)}
                className="accent-brand"
              />
            </th>
            <th className={th}>Mục</th>
            <th className={th}>Đang có</th>
            <th className={th}>Theo phiếu</th>
          </tr>
        </thead>
        {GROUPS.map((g) => {
          const list = fields.filter((f) => f.group === g);
          if (!list.length) return null;
          return (
            <tbody key={g}>
              <tr className="border-t bg-gray-50">
                <td
                  colSpan={4}
                  className="px-3 py-1.5 text-xs font-semibold text-gray-600">
                  {GROUP_LABEL[g]}
                </td>
              </tr>
              {list.map((f) => {
                const on = isOn(f);
                return (
                  <tr
                    key={f.key}
                    onClick={() => onToggle(f.key, !on)}
                    className="cursor-pointer border-t align-top hover:bg-gray-50">
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Ghi đè ${f.label}`}
                        checked={on}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onToggle(f.key, e.target.checked)}
                        className="accent-brand"
                      />
                    </td>
                    <td className="px-3 py-2 text-gray-700">
                      {f.label}
                      {f.warning && (
                        <p className="mt-0.5 flex items-start gap-1 text-xs text-amber-700">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                          {f.warning}
                        </p>
                      )}
                    </td>
                    <td
                      className={`px-3 py-2 whitespace-pre-wrap ${on ? "text-gray-400 line-through" : "font-medium text-gray-800"}`}>
                      {fmtLinkValue(f.current, f.format)}
                    </td>
                    <td
                      className={`px-3 py-2 whitespace-pre-wrap ${on ? "font-medium text-gray-800" : "text-gray-400"}`}>
                      {fmtLinkValue(f.next, f.format)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
