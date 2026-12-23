import { formatNumber } from "@/lib/utils";

/** Số tồn: tối đa 4 chữ số lẻ như file Excel. */
const full = (v: number) => formatNumber(v, "en-US", { max: 4 });

/** Tồn POS: 0 / không có → để trống. */
export const qty = (v: unknown) =>
  typeof v === "number" && v !== 0 ? full(v) : "";

/** Số so với Misa: 0 vẫn hiện (0 = khớp), để trống = không có gì để so. */
export const misaQty = (v: unknown) => (typeof v === "number" ? full(v) : "");
