"use client";

import { createContext, useContext } from "react";

/**
 * Ô tìm khách của Báo cáo › Khách hàng. Trang giữ giá trị (dùng chung khi đổi loại
 * báo cáo / Biểu đồ ↔ Dữ liệu), các bảng và biểu đồ đặt ô ở thanh tiêu đề.
 * Backend tìm theo quy tắc tìm khách dùng chung (customer-search.util) như trang Hóa đơn.
 */
export const CustomerSearchContext = createContext<{
  value: string;
  onChange: (value: string) => void;
} | null>(null);

export function CustomerSearchInput() {
  const ctx = useContext(CustomerSearchContext);
  if (!ctx) return null;
  return (
    <input
      type="text"
      placeholder="Tìm khách theo mã, tên, SĐT..."
      value={ctx.value}
      onChange={(e) => ctx.onChange(e.target.value)}
      className="w-64 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
    />
  );
}
