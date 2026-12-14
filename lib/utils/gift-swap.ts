import type { GiftSwap } from "@/lib/types/promotion";

/** Các SP nhận được suất ghép. */
export const swappableIds = (swap: GiftSwap) =>
  new Set(swap.groups.flatMap((g) => g.productIds));

/**
 * Suất ghép chỉ được đặt ở mức giá bằng hoặc thấp hơn mức mặc định của nó:
 * cộng dồn từ nhóm đắt nhất, số đã đặt không vượt số suất mặc định.
 * `used` = số suất ghép đang đặt; null nếu phá suất khóa hoặc đặt lên SP đắt hơn.
 */
function placedExtra(
  swap: GiftSwap,
  times: Record<number, number>
): { used: number; total: number } | null {
  let used = 0;
  let total = 0;
  for (const g of swap.groups) {
    for (const id of g.productIds) {
      const n = (times[id] || 0) - (swap.lockedTimes[id] || 0);
      if (n < 0) return null;
      used += n;
    }
    total += g.times;
    if (used > total) return null;
  }
  return { used, total };
}

/** Thêm được 1 suất cho SP này không (dùng cho nút "+"). */
export const canAddGift = (
  swap: GiftSwap,
  times: Record<number, number>,
  productId: number
) =>
  swappableIds(swap).has(productId) &&
  placedExtra(swap, { ...times, [productId]: (times[productId] || 0) + 1 }) !==
    null;

/**
 * Cùng quy tắc với backend (promotion-engine.ts › isValidSwap): suất khóa giữ
 * nguyên, suất ghép không chuyển lên SP đắt hơn, SP ngoài nhóm giữ mặc định.
 */
export function isValidGiftSwap(
  swap: GiftSwap,
  times: Record<number, number>
): boolean {
  const swappable = swappableIds(swap);
  const ids = new Set(
    [...Object.keys(swap.defaultTimes), ...Object.keys(times)].map(Number)
  );
  for (const id of ids) {
    if (swappable.has(id)) continue;
    if ((times[id] || 0) !== (swap.defaultTimes[id] || 0)) return false;
  }
  const placed = placedExtra(swap, times);
  return !!placed && placed.used === placed.total;
}

export const isDefaultGiftSwap = (
  swap: GiftSwap,
  times: Record<number, number>
) =>
  [...Object.keys(swap.defaultTimes), ...Object.keys(times)].every(
    (id) => (times[Number(id)] || 0) === (swap.defaultTimes[Number(id)] || 0)
  );
