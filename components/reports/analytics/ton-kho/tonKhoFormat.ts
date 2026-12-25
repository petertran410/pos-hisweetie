import { formatNumber } from "@/lib/utils";

/** Số so với Misa: tối đa 4 số lẻ như file Excel; 0 vẫn hiện, để trống = không có. */
export const misaQty = (v: unknown) =>
  typeof v === "number" ? formatNumber(v, "en-US", { max: 4 }) : "";
