"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  khoVanApi,
  type IssueType,
  type KhoVanCompliance,
  type KhoVanDelivery,
  type KhoVanLoading,
  type KhoVanOverview,
  type KhoVanPacking,
  type KhoVanQuery,
  type SlipKind,
} from "@/lib/api/khoVan";

export type KhoVanViewData = {
  overview: KhoVanOverview;
  packing: KhoVanPacking;
  loading: KhoVanLoading;
  delivery: KhoVanDelivery;
  compliance: KhoVanCompliance;
};
export type KhoVanView = keyof KhoVanViewData;

/** Chi nhánh người xem có quyền xem báo cáo Kho vận. */
export function useKhoVanBranches() {
  return useQuery({ queryKey: ["kho-van", "branches"], queryFn: khoVanApi.branches, staleTime: 10 * 60_000 });
}

/** Số liệu một trang của báo cáo Kho vận (Tổng quan / Đóng hàng / Loading / Giao hàng / Tuân thủ). */
export function useKhoVanData<V extends KhoVanView>(view: V, q: KhoVanQuery) {
  return useQuery<KhoVanViewData[V]>({
    queryKey: ["kho-van", view, q],
    queryFn: () => khoVanApi[view](q) as Promise<KhoVanViewData[V]>,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    // Báo cáo nặng: lỗi thì không tự gọi lại (mặc định gọi lại 2 lần khi lỗi 5xx → DB quá tải bị nhân tải lên 3 lần).
    retry: false,
  });
}

export function useKhoVanIssues(
  q: KhoVanQuery & { type: IssueType; slipKind?: SlipKind; page: number; pageSize: number },
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["kho-van", "issues", q],
    queryFn: () => khoVanApi.issues(q),
    enabled,
    placeholderData: keepPreviousData,
    retry: false,
  });
}
