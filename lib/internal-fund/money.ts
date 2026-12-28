import { formatCurrency } from "@/lib/utils";

/** Làm tròn tới đồng (0.5 làm tròn ra xa 0, như backend so khớp chốt sổ). */
export const roundDong = (value: number | string) => {
  const num = Number(value);
  // `|| 0`: tránh hiện "-0".
  return Math.sign(num) * Math.round(Math.abs(num)) || 0;
};

/** Tiền trên trang Quỹ nội bộ: hiện tròn đồng, dữ liệu giữ nguyên số lẻ. */
export const formatDong = (value: number | string) =>
  formatCurrency(roundDong(value));
