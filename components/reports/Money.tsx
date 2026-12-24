import { formatNumber } from "@/lib/utils";

// Số tiền trong báo cáo: giữ số rút gọn, thêm 1 dòng dưới là số đầy đủ.

type NumberLocale = "en-US" | "vi-VN";

/** Chữ đang viết tắt: "1.23 tỷ", "12.3 tr", "1.50 Triệu", "45k", "12,3 tr đ". */
const SHORTENED = /(tỷ|triệu|tr|k)( đ)?$/i;

/**
 * Số đầy đủ "1,234,567,890 đ" của số tiền đang viết tắt thành shortText;
 * null khi shortText đã là số đầy đủ (dưới 1 triệu, số lượng, %, "—").
 */
export function fullMoney(
  v: number,
  shortText: string,
  locale: NumberLocale = "en-US",
): string | null {
  if (!Number.isFinite(v) || !SHORTENED.test(shortText)) return null;
  return `${formatNumber(Math.round(v), locale)} đ`;
}

/**
 * Dòng số đầy đủ đặt dưới một câu có sẵn số rút gọn (vd "Thu 1.2 Tỷ · chi 3.4 Tỷ").
 * of = các số trong câu, đúng thứ tự; không số nào bị viết tắt thì không hiện gì.
 */
export function FullMoney({
  of,
  fmt,
  card = false,
  locale = "en-US",
}: {
  of: number | number[];
  /** Hàm rút gọn đang dùng trong câu — để biết số nào bị viết tắt. */
  fmt: (v: number) => string;
  /** Nằm dưới số lớn của thẻ: cỡ chữ cố định thay vì theo chữ bên trên. */
  card?: boolean;
  locale?: NumberLocale;
}) {
  const values = Array.isArray(of) ? of : [of];
  if (!values.some((v) => fullMoney(v, fmt(v), locale))) return null;
  return (
    <span
      data-full-money
      className={`block font-medium leading-snug tracking-normal tabular-nums opacity-75 ${card ? "text-[12.5px] mt-0.5" : "text-[0.9em]"}`}
      style={{ fontFamily: "var(--font-sans)" }}>
      {values.map((v, i) => (
        <span key={i} className="whitespace-nowrap">
          {i > 0 && " · "}
          {formatNumber(Math.round(v), locale)} đ
        </span>
      ))}
    </span>
  );
}

/** Số rút gọn như cũ (fmt) + dòng dưới là số đầy đủ. Màu theo chữ xung quanh. */
export function Money<T extends number | null | undefined>({
  v,
  fmt,
  card,
  locale,
}: {
  v: T;
  fmt: (v: T) => string;
  card?: boolean;
  locale?: NumberLocale;
}) {
  const text = fmt(v);
  return (
    <>
      {text}
      {typeof v === "number" && (
        <FullMoney of={v} fmt={() => text} card={card} locale={locale} />
      )}
    </>
  );
}
