"use client";

import { DatePickerInput } from "@/components/ui/DatePickerInput";
import { endOfLastMonth, shiftDay, todayVn } from "./tonKhoDate";

/** Chọn ngày xem tồn kho: ô ngày + các mốc hay dùng. */
export function StockDateFilter({
  value,
  onChange,
  minDate,
}: {
  /** Bỏ trống = hôm nay. */
  value?: string;
  onChange: (date?: string) => void;
  minDate?: string;
}) {
  const today = todayVn();
  const date = value ?? today;
  // Hôm nay = không gửi ngày, để mở trang qua nửa đêm vẫn là ngày hiện tại.
  const setDate = (d: string) => onChange(d && d < today ? d : undefined);
  const presets = [
    { label: "Hôm nay", date: today },
    { label: "Hôm qua", date: shiftDay(today, -1) },
    { label: "Cuối tháng trước", date: endOfLastMonth(today) },
  ];
  return (
    <>
      <span
        className="text-[13px] font-medium"
        style={{ color: "var(--dt-text-secondary)" }}>
        Tồn đến hết ngày
      </span>
      <div className="w-36">
        <DatePickerInput
          value={date}
          onChange={setDate}
          minDate={minDate}
          maxDate={today}
        />
      </div>
      <div className="dt-seg dt-seg-sm">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            data-on={date === p.date}
            onClick={() => setDate(p.date)}>
            {p.label}
          </button>
        ))}
      </div>
    </>
  );
}
