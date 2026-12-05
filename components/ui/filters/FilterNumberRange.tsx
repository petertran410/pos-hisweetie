"use client";

import { useEffect, useState } from "react";
import { formatNumberInput } from "@/lib/utils";

interface Props {
  from?: number;
  to?: number;
  onChange: (from: number | undefined, to: number | undefined) => void;
  placeholderFrom?: string;
  placeholderTo?: string;
  /** Đơn vị hiển thị bên phải ô nhập (vd: "ngày", "đ") */
  suffix?: string;
  min?: number;
  step?: number;
  /** Thời gian chờ trước khi báo thay đổi ra ngoài (ms) */
  debounceMs?: number;
  /**
   * Số nguyên có dấu phẩy ngăn cách hàng nghìn khi gõ (1,000,000) — dùng cho
   * số tiền VND. Ô nhập là text nên bỏ qua `min`/`step`.
   */
  thousandSeparator?: boolean;
  /** Xếp 2 ô thành 2 dòng: "Từ" ở trên, "Đến" ở dưới (sidebar hẹp). */
  stacked?: boolean;
}

/**
 * Bộ lọc khoảng số (min–max) dùng chung.
 * Tự debounce để không gọi API mỗi lần gõ phím.
 */
export function FilterNumberRange({
  from,
  to,
  onChange,
  placeholderFrom = "Từ",
  placeholderTo = "Đến",
  suffix,
  min,
  step,
  debounceMs = 400,
  thousandSeparator = false,
  stacked = false,
}: Props) {
  const [localFrom, setLocalFrom] = useState<string>(from?.toString() ?? "");
  const [localTo, setLocalTo] = useState<string>(to?.toString() ?? "");

  // Đồng bộ khi giá trị bên ngoài thay đổi (vd: bấm "Đặt lại")
  useEffect(() => {
    setLocalFrom(from?.toString() ?? "");
  }, [from]);

  useEffect(() => {
    setLocalTo(to?.toString() ?? "");
  }, [to]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const parsedFrom = localFrom.trim() === "" ? undefined : Number(localFrom);
      const parsedTo = localTo.trim() === "" ? undefined : Number(localTo);

      const nextFrom = Number.isNaN(parsedFrom) ? undefined : parsedFrom;
      const nextTo = Number.isNaN(parsedTo) ? undefined : parsedTo;

      if (nextFrom !== from || nextTo !== to) {
        onChange(nextFrom, nextTo);
      }
    }, debounceMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localFrom, localTo]);

  const inputClass =
    "w-full rounded border px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-blue-400";

  // localFrom/localTo luôn là chuỗi số thô; dấu phẩy chỉ để hiển thị.
  const inputProps = (
    value: string,
    setValue: (v: string) => void,
    placeholder: string
  ) =>
    thousandSeparator
      ? {
          type: "text",
          value: formatNumberInput(value),
          onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
            setValue(e.target.value.replace(/\D/g, "")),
          placeholder,
        }
      : {
          type: "number",
          value,
          min,
          step,
          onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
            setValue(e.target.value),
          placeholder,
        };

  return (
    <div
      className={
        stacked ? "flex flex-col gap-1.5" : "flex items-center gap-1.5"
      }>
      <input
        inputMode="numeric"
        {...inputProps(localFrom, setLocalFrom, placeholderFrom)}
        className={inputClass}
        style={{ borderColor: "var(--dt-border)" }}
      />
      {!stacked && <span className="shrink-0 text-xs text-gray-400">–</span>}
      <input
        inputMode="numeric"
        {...inputProps(localTo, setLocalTo, placeholderTo)}
        className={inputClass}
        style={{ borderColor: "var(--dt-border)" }}
      />
      {suffix && (
        <span className="shrink-0 text-xs whitespace-nowrap text-gray-500">
          {suffix}
        </span>
      )}
    </div>
  );
}
