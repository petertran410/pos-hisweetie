import { FullMoney, Money } from "@/components/reports/Money";
import { money } from "@/lib/dashboard/format";

// Tiền ở trang chủ: số rút gọn kiểu "1,23 tỷ" + dòng dưới là số đầy đủ "1.234.567.890 đ".

export function DashMoney({ v, card }: { v: number; card?: boolean }) {
  return <Money v={v} fmt={money} card={card} locale="vi-VN" />;
}

/** Chỉ dòng số đầy đủ, đặt dưới câu đã có số rút gọn. */
export function DashFullMoney({ of }: { of: number | number[] }) {
  return <FullMoney of={of} fmt={money} locale="vi-VN" />;
}
