"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { saloLinksApi, type SaloLinksQuery } from "@/lib/api/salo-links";

/** Lịch sử liên kết Salo ↔ POS của mọi tài khoản (tab trên trang Ứng dụng Salo). */
export function useSaloLinks(q: SaloLinksQuery, enabled = true) {
  return useQuery({
    queryKey: ["saloLinks", q],
    queryFn: () => saloLinksApi.list(q),
    placeholderData: keepPreviousData,
    enabled,
  });
}
