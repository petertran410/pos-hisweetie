import type { GiftSwap } from "@/lib/types/promotion";

/** Các SP được đổi suất qua lại (cùng nhóm giá có suất ghép). */
export const swappableIds = (swap: GiftSwap) =>
  new Set(swap.groups.flatMap((g) => g.productIds));

/**
 * Cùng quy tắc với backend (promotion-engine.ts › isValidSwap): suất khóa giữ
 * nguyên, tổng suất ghép của mỗi nhóm giá không đổi, SP ngoài nhóm giữ mặc định.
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
  return swap.groups.every((g) => {
    let extra = 0;
    for (const id of g.productIds) {
      const n = (times[id] || 0) - (swap.lockedTimes[id] || 0);
      if (n < 0) return false;
      extra += n;
    }
    return extra === g.times;
  });
}

export const isDefaultGiftSwap = (
  swap: GiftSwap,
  times: Record<number, number>
) =>
  [...Object.keys(swap.defaultTimes), ...Object.keys(times)].every(
    (id) => (times[Number(id)] || 0) === (swap.defaultTimes[Number(id)] || 0)
  );
