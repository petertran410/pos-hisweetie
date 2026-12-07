"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { customerReorderApi, type ReorderListQuery } from "@/lib/api/customerReorder";

/** Danh sách nhắc khách đặt hàng (ảnh chụp sáng nay; Sale chỉ thấy khách mình phụ trách). */
export function useReorderList(q: ReorderListQuery) {
  return useQuery({
    queryKey: ["reorder-list", q],
    queryFn: () => customerReorderApi.list(q),
    placeholderData: keepPreviousData,
  });
}

/** Sale có khách cần nhắc (bộ lọc của người xem tất cả). */
export function useReorderSales(enabled: boolean) {
  return useQuery({
    queryKey: ["reorder-sales"],
    queryFn: () => customerReorderApi.sales(),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useReorderMetrics(q: { from: string; to: string; salePicId?: number }, enabled: boolean) {
  return useQuery({
    queryKey: ["reorder-metrics", q],
    queryFn: () => customerReorderApi.metrics(q),
    enabled,
  });
}
